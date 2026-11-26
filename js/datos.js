// Lectura de datos: pluviómetros y radar de SIATA, modelo de Open-Meteo.
import { FUENTES, MIN_MM, RADIO_KM } from './config.js';

export function distKm(a, b) {
  const R = 6371, r = Math.PI / 180;
  const dLat = (b[0] - a[0]) * r, dLon = (b[1] - a[1]) * r;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}

/** Pluviómetros. Devuelve { estaciones, actualizado: Date|null }. Lanza si no hay conexión. */
export async function cargarPluvios({ demo = false } = {}) {
  const r = await fetch(`${FUENTES.pluvios}?t=${Date.now()}`);
  if (!r.ok) throw new Error(`SIATA respondió ${r.status}`);
  const j = await r.json();
  const estaciones = (j.estaciones || [])
    .filter(e => e.latitud && e.longitud)
    .map(e => ({ ...e, valor: typeof e.valor === 'number' ? e.valor : -999 }));
  const lm = r.headers.get('last-modified');
  if (demo) simularLluvia(estaciones);
  return { estaciones, actualizado: lm ? new Date(lm) : null };
}

/** Imágenes de radar de las últimas 3 horas hasta `fecha`. Devuelve [{ url, fecha }]. */
export async function cargarRadar(fecha = new Date()) {
  const t = Math.round(fecha.getTime() / 1000);
  const r = await fetch(`${FUENTES.radar}?elevation=10&date=${t}&interval=3&nowcasting=false`);
  const j = await r.json();
  return (j.nameImages || []).map((n, i) => ({
    url: new URL(n, FUENTES.radarBase).href,
    fecha: new Date(j.nameDates[i]),
  }));
}

/** Modelo Open-Meteo: lluvia de los últimos 15 min y de la próxima hora, en bloques de 15 min. */
export async function cargarModelo([lat, lon]) {
  const u = `${FUENTES.modelo}?latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}`
    + '&minutely_15=precipitation&past_minutely_15=1&forecast_minutely_15=5&timezone=America%2FBogota';
  const j = await (await fetch(u)).json();
  const m = j.minutely_15 || { time: [], precipitation: [] };
  const bloques = m.time.map((t, i) => ({ hora: t.slice(11, 16), mm: m.precipitation[i] ?? 0 }));
  return { ahora: bloques[0]?.mm ?? 0, proxima: bloques.slice(1), totalProxima: bloques.slice(1, 5).reduce((s, b) => s + b.mm, 0) };
}

/** Lo que miden los pluviómetros alrededor de un punto. */
export function medirCerca(estaciones, punto, radio = RADIO_KM) {
  const cerca = estaciones
    .map(e => ({ ...e, d: distKm(punto, [e.latitud, e.longitud]) }))
    .filter(e => e.d <= radio)
    .sort((a, b) => a.d - b.d);
  const conDato = cerca.filter(e => e.valor >= 0);
  const mojadas = conDato.filter(e => e.valor >= MIN_MM);
  const max = mojadas.reduce((m, e) => (!m || e.valor > m.valor ? e : m), null);
  return { cerca, conDato, mojadas, max };
}

/** Nombre legible de un punto según la estación más cercana. */
export function nombrarPunto(estaciones, punto) {
  let mejor = null;
  for (const e of estaciones) {
    const d = distKm(punto, [e.latitud, e.longitud]);
    if (!mejor || d < mejor.d) mejor = { e, d };
  }
  if (!mejor || mejor.d > 6) return 'este punto';
  const { barrio, ciudad } = mejor.e;
  return barrio && barrio !== ciudad ? `${barrio}, ${ciudad}` : ciudad;
}

// Modo demo (?demo): dos aguaceros inventados para ver cómo se ve el mapa con lluvia.
function simularLluvia(estaciones) {
  const nucleos = [[6.27, -75.57, 12, 2.5], [6.17, -75.60, 4, 3]];
  for (const e of estaciones) {
    if (e.valor < 0) continue;
    e.valor = +nucleos.reduce((s, [la, lo, mm, r]) => {
      const d = distKm([la, lo], [e.latitud, e.longitud]);
      return s + (d < r * 1.5 ? mm * Math.exp(-(d * d) / (r * r)) : 0);
    }, 0).toFixed(2);
  }
}
