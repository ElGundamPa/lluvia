// Stormcito: la nube de fieltro con copete de rayo, mascota de ¿Llueve?
// Cada estado de la app tiene su expresión (imágenes en img/stormcito/).

const EXPRESION = {
  seco: 'seco',
  gotitas: 'gotitas',
  lluvia: 'lluvia',
  aguacero: 'aguacero',
  nose: 'no-se',
  donde: 'no-se',
  cargando: 'buscando',
};

const DESCRIPCION = {
  seco: 'Stormcito feliz abrazando un sol',
  gotitas: 'Stormcito tranquilo con dos gotitas',
  lluvia: 'Stormcito resignado bajo la lluvia',
  aguacero: 'Stormcito asustado y empapado por el aguacero',
  nose: 'Stormcito pensativo, con un signo de pregunta',
  donde: 'Stormcito pensativo, con un signo de pregunta',
  cargando: 'Stormcito buscando con una lupa',
};

export const imagenStormcito = estado => `img/stormcito/${EXPRESION[estado] || 'no-se'}.webp`;

/** Imagen grande para el veredicto. Decorativa: el estado ya se dice en texto. */
export function personaje(estado) {
  return `<img class="pj pj-${estado}" src="${imagenStormcito(estado)}" alt="" title="${DESCRIPCION[estado] || ''}" width="400" height="400" decoding="async">`;
}

/** Versión pequeña para listas (próxima hora, cuándo salir). */
export function stormcitoMini(estado) {
  return `<img class="mini" src="${imagenStormcito(estado)}" alt="" width="48" height="48" loading="lazy" decoding="async">`;
}

// Precarga todas las expresiones para que el cambio de estado sea instantáneo.
export function precargarStormcito() {
  for (const e of new Set(Object.values(EXPRESION))) { const i = new Image(); i.src = `img/stormcito/${e}.webp`; }
}
