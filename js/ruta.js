// "¿Me llueve en el camino?": traza la ruta, la parte en puntos y mira la lluvia
// que habrá en cada punto justo cuando la persona vaya pasando por ahí.
import { FUENTES, MEDIOS, RADIO_RUTA_KM } from './config.js';
import { distKm, pedir, cargarPronostico, lluviaEn, medirCerca, nombrarPunto } from './datos.js';
import { estadoDe, peor } from './textos.js';

/** Ruta en carro entre dos puntos. Si el servicio de rutas no responde, usa la línea recta. */
export async function obtenerRuta(a, b) {
  try {
    const u = `${FUENTES.rutas}${a[1]},${a[0]};${b[1]},${b[0]}?overview=full&geometries=geojson`;
    const j = await (await pedir(u, 10000)).json();
    const r = j.routes?.[0];
    if (!r) throw new Error('sin ruta');
    return { coords: r.geometry.coordinates.map(([lon, lat]) => [lat, lon]), km: r.distance / 1000, minCarro: r.duration / 60, recta: false };
  } catch {
    const km = distKm(a, b) * 1.3; // las calles nunca van en línea recta
    return { coords: [a, b], km, minCarro: (km / 25) * 60, recta: true };
  }
}

export function minutosDeViaje(ruta, medio) {
  const m = MEDIOS[medio] || MEDIOS.carro;
  return m.kmh ? (ruta.km / m.kmh) * 60 : ruta.minCarro * m.factor;
}

/** Puntos a lo largo de la ruta cada ~1 km (máximo 24), con la fracción del recorrido. */
function muestrear(coords, cadaKm = 1) {
  const acum = [0];
  for (let i = 1; i < coords.length; i++) acum.push(acum[i - 1] + distKm(coords[i - 1], coords[i]));
  const total = acum.at(-1) || 0.001;
  const n = Math.min(24, Math.max(2, Math.ceil(total / cadaKm) + 1));
  const pts = [];
  for (let k = 0; k < n; k++) {
    const objetivo = (total * k) / (n - 1);
    let i = acum.findIndex(x => x >= objetivo);
    if (i <= 0) i = 1;
    const t = (objetivo - acum[i - 1]) / ((acum[i] - acum[i - 1]) || 1);
    const [a, b] = [coords[i - 1], coords[i] || coords[i - 1]];
    pts.push({ punto: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], frac: objetivo / total });
  }
  return pts;
}

/**
 * Prepara todo lo necesario para evaluar el camino a distintas horas de salida
 * con una sola consulta de pronóstico.
 */
export async function prepararCamino(ruta) {
  const muestras = muestrear(ruta.coords);
  // Agrupa puntos cercanos (~2 km) para no pedir el mismo pronóstico muchas veces.
  const claves = [], idx = new Map();
  for (const m of muestras) {
    const k = `${(m.punto[0] / 0.02).toFixed(0)}|${(m.punto[1] / 0.02).toFixed(0)}`;
    if (!idx.has(k)) { idx.set(k, claves.length); claves.push(m.punto); }
    m.serie = idx.get(k);
  }
  let series = null;
  try { series = await cargarPronostico(claves); } catch { series = null; }
  return { muestras, series };
}

/**
 * Evalúa el camino saliendo dentro de `salidaMin` minutos.
 * Devuelve { estado, tramos:[{punto, estado}], primeraLluvia:{nombre, eta, estado}|null, llegada }.
 */
export function evaluarCamino({ prep, ruta, medio, estaciones, salidaMin = 0, ahora = new Date() }) {
  const viaje = minutosDeViaje(ruta, medio);
  let total = 'seco', primera = null, sinDatos = 0;
  const tramos = prep.muestras.map(m => {
    const minHastaAhi = salidaMin + viaje * m.frac;
    const eta = new Date(ahora.getTime() + minHastaAhi * 60000);
    let mm = null;
    // Lo que miden los medidores solo sirve si pasaremos por ahí pronto.
    if (minHastaAhi <= 20) {
      const med = medirCerca(estaciones, m.punto, RADIO_RUTA_KM);
      if (med.conDato.length) mm = med.max?.valor ?? 0;
    }
    if (prep.series) {
      const pron = lluviaEn(prep.series[m.serie], eta);
      mm = Math.max(mm ?? 0, pron);
    }
    const estado = mm == null ? 'nose' : estadoDe(mm);
    if (estado === 'nose') sinDatos++;
    total = peor(total, estado);
    if (!primera && (estado === 'gotitas' || estado === 'lluvia' || estado === 'aguacero')) {
      primera = { punto: m.punto, eta, minHastaAhi, estado, nombre: nombrarPunto(estaciones, m.punto) };
    }
    return { punto: m.punto, estado };
  });
  if (sinDatos === tramos.length) total = 'nose';
  return { estado: total, tramos, primeraLluvia: primera, viajeMin: viaje, llegada: new Date(ahora.getTime() + (salidaMin + viaje) * 60000) };
}
