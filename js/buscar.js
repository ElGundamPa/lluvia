// Buscar direcciones y lugares del Valle de Aburrá.
// - Lugares y barrios ("Mayorca", "Parque de Bello"): Photon (OpenStreetMap).
// - Direcciones colombianas ("Calle 51 Sur # 48-57"): OpenStreetMap no tiene números de casa,
//   así que se busca el cruce de las dos calles (Calle 51 Sur con Carrera 48) con Nominatim.
import { FUENTES, CAJA_VALLE } from './config.js';
import { distKm, pedir } from './datos.js';

const TIPOS = {
  calle: 'Calle', cl: 'Calle', cll: 'Calle', clle: 'Calle',
  carrera: 'Carrera', cra: 'Carrera', cr: 'Carrera', kr: 'Carrera', kra: 'Carrera', carrrera: 'Carrera',
  avenida: 'Avenida', av: 'Avenida', diagonal: 'Diagonal', dg: 'Diagonal', diag: 'Diagonal',
  transversal: 'Transversal', tv: 'Transversal', tr: 'Transversal', circular: 'Circular', cq: 'Circular', cir: 'Circular',
};
const CRUCE = { Calle: 'Carrera', Carrera: 'Calle', Diagonal: 'Transversal', Transversal: 'Diagonal', Avenida: 'Calle', Circular: 'Carrera' };
const MUNICIPIOS = ['medellín', 'medellin', 'envigado', 'sabaneta', 'itagüí', 'itagui', 'bello', 'la estrella', 'caldas', 'copacabana', 'girardota', 'barbosa'];

const quitarTildes = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Reconoce "Calle 51 Sur # 48-57, Sabaneta" y devuelve sus partes, o null. */
export function leerDireccion(texto) {
  const t = texto.trim();
  const m = t.match(/^\s*([a-záéíóú]+)\.?\s*(\d+\s*[a-z]?)\s*(bis)?\s*(sur)?\s*(?:#|no\.?|n°|nº|numero|número)?\s*(\d+\s*[a-z]?)\s*(?:bis)?\s*(sur)?\s*-\s*\d+/i);
  if (!m) return null;
  const tipo = TIPOS[quitarTildes(m[1])];
  if (!tipo) return null;
  const limpio = s => s.replace(/\s+/g, '').toUpperCase();
  const muni = MUNICIPIOS.find(x => quitarTildes(t).includes(quitarTildes(x)));
  return {
    via: `${tipo} ${limpio(m[2])}${m[4] ? ' Sur' : ''}`,
    cruce: `${CRUCE[tipo]} ${limpio(m[5])}${m[6] ? ' Sur' : ''}`,
    municipio: muni ? muni[0].toUpperCase() + muni.slice(1) : null,
  };
}

const espera = ms => new Promise(r => setTimeout(r, ms));

async function lineasDeCalle(nombre, municipio) {
  const [o, n, e, s] = CAJA_VALLE;
  const q = municipio ? `${nombre}, ${municipio}` : nombre;
  const u = `${FUENTES.nominatim}?q=${encodeURIComponent(q)}&format=jsonv2&polygon_geojson=1&limit=12&countrycodes=co&viewbox=${o},${n},${e},${s}&bounded=1`;
  const j = await (await pedir(u)).json();
  const buscado = quitarTildes(nombre);
  const vias = j.filter(f => f.category === 'highway' || f.class === 'highway');
  // Preferimos la calle con el nombre exacto (Nominatim a veces trae la vecina).
  // Si no aparece, usamos las vías que encontró: muchas calles tienen otro nombre en el mapa
  // (la Carrera 43A es "Avenida El Poblado"); el cruce con la otra calle confirma si sirve.
  const exactas = vias.filter(f => quitarTildes(f.name || '') === buscado);
  const lineas = [];
  for (const f of exactas.length ? exactas : vias) {
    const g = f.geojson;
    const partes = g?.type === 'LineString' ? [g.coordinates] : g?.type === 'MultiLineString' ? g.coordinates : [];
    for (const p of partes) lineas.push({ pts: p, sitio: f.display_name, exacta: !!exactas.length });
  }
  return lineas;
}

/** Punto aproximado de una dirección colombiana: el cruce de sus dos calles. */
async function buscarDireccion(dir) {
  const A = await lineasDeCalle(dir.via, dir.municipio);
  await espera(1100); // Nominatim pide máximo una consulta por segundo
  const B = await lineasDeCalle(dir.cruce, dir.municipio);
  let mejor = null;
  for (const a of A) for (const b of B) for (const p of a.pts) for (const q of b.pts) {
    const d = distKm([p[1], p[0]], [q[1], q[0]]);
    if (!mejor || d < mejor.d) mejor = { d, p, q, sitio: a.sitio };
  }
  if (!mejor || mejor.d > 0.3) return null;
  const partes = mejor.sitio.split(',').map(s => s.trim());
  return {
    nombre: `${dir.via} con ${dir.cruce}`,
    detalle: partes.slice(1, 3).join(', '),
    punto: [(mejor.p[1] + mejor.q[1]) / 2, (mejor.p[0] + mejor.q[0]) / 2],
    aproximado: true,
  };
}

/** Sugerencias para lo que la persona va escribiendo (lugares, barrios, calles). */
export async function sugerir(texto) {
  const [o, n, e, s] = CAJA_VALLE;
  const u = `${FUENTES.photon}?q=${encodeURIComponent(texto)}&bbox=${o},${s},${e},${n}&limit=6&lat=6.24&lon=-75.58`;
  const j = await (await pedir(u)).json();
  const vistos = new Set();
  return (j.features || []).map(f => {
    const p = f.properties;
    const nombre = p.name || [p.street, p.housenumber].filter(Boolean).join(' ');
    const detalle = [p.district || p.locality, p.city].filter(Boolean).join(', ');
    return { nombre, detalle, punto: [f.geometry.coordinates[1], f.geometry.coordinates[0]] };
  }).filter(r => {
    const k = `${r.nombre}|${r.detalle}`;
    if (!r.nombre || vistos.has(k)) return false;
    vistos.add(k); return true;
  });
}

/** Búsqueda completa al presionar Buscar. Devuelve una lista de resultados (puede ser vacía). */
export async function buscar(texto) {
  const dir = leerDireccion(texto);
  if (dir) {
    const r = await buscarDireccion(dir);
    // Si no se encontró el cruce, es mejor no adivinar: un resultado equivocado engaña.
    return r ? [r] : [];
  }
  return sugerir(texto);
}
