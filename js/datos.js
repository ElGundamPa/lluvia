// Lectura de datos. Cada fuente tiene tiempo máximo de espera y, si falla,
// se usa el último dato bueno guardado en el navegador.
import { FUENTES, MIN_MM, RADIO_KM, ESPERA_MAX_MS } from './config.js';

export function distKm(a, b) {
  const R = 6371, r = Math.PI / 180;
  const dLat = (b[0] - a[0]) * r, dLon = (b[1] - a[1]) * r;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}

export async function pedir(url, ms = ESPERA_MAX_MS) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctl.signal });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return r;
  } finally { clearTimeout(t); }
}

function guardar(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
function leer(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }

/** Medidores de lluvia. Devuelve { estaciones, actualizado, deCache }. */
export async function cargarPluvios({ demo = false } = {}) {
  let estaciones, actualizado, deCache = false;
  try {
    const r = await pedir(`${FUENTES.pluvios}?t=${Date.now()}`);
    const j = await r.json();
    estaciones = (j.estaciones || [])
      .filter(e => e.latitud && e.longitud)
      .map(e => ({ nombre: e.nombre, barrio: e.barrio, ciudad: e.ciudad, latitud: e.latitud, longitud: e.longitud,
        valor: typeof e.valor === 'number' ? e.valor : -999 }));
    const lm = r.headers.get('last-modified');
    actualizado = lm ? new Date(lm) : new Date();
    guardar('cache-pluvios', { estaciones, actualizado });
  } catch {
    const c = leer('cache-pluvios');
    if (!c) return { estaciones: [], actualizado: null, deCache: false, caido: true };
    estaciones = c.estaciones; actualizado = new Date(c.actualizado); deCache = true;
  }
  if (demo) simularLluvia(estaciones);
  return { estaciones, actualizado, deCache };
}

/** Imágenes de radar de las últimas 3 horas hasta `fecha`. Devuelve [{ url, fecha }]. */
export async function cargarRadar(fecha = new Date()) {
  const t = Math.round(fecha.getTime() / 1000);
  const j = await (await pedir(`${FUENTES.radar}?elevation=10&date=${t}&interval=3&nowcasting=false`)).json();
  return (j.nameImages || []).map((n, i) => ({ url: new URL(n, FUENTES.radarBase).href, fecha: new Date(j.nameDates[i]) }));
}

/**
 * Pronóstico por modelo en bloques de 15 minutos para uno o varios puntos.
 * Devuelve, por punto, [{ inicio: Date, mm }] desde el bloque actual hasta ~2 horas adelante.
 */
export async function cargarPronostico(puntos) {
  const lat = puntos.map(p => p[0].toFixed(3)).join(',');
  const lon = puntos.map(p => p[1].toFixed(3)).join(',');
  const u = `${FUENTES.modelo}?latitude=${lat}&longitude=${lon}&minutely_15=precipitation&past_minutely_15=1&forecast_minutely_15=9&timezone=GMT`;
  const j = await (await pedir(u)).json();
  const lista = Array.isArray(j) ? j : [j];
  return lista.map(x => (x.minutely_15?.time || []).map((t, i) => ({ inicio: new Date(`${t}:00Z`), mm: x.minutely_15.precipitation[i] ?? 0 })));
}

/** Lluvia pronosticada para un momento dado dentro de una serie de bloques de 15 min. */
export function lluviaEn(serie, momento) {
  const b = serie.find(x => momento >= x.inicio && momento < new Date(x.inicio.getTime() + 15 * 60000));
  return b ? b.mm : (serie.at(-1)?.mm ?? 0);
}

/** Lo que miden los medidores alrededor de un punto. */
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

/** Nombre legible de un punto según el medidor más cercano. */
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

// Modo demo (?demo): dos aguaceros inventados para ver cómo se ve la app con lluvia.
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
