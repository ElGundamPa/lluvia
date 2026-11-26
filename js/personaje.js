// El personaje: un sol o una nube con cara que cambia según el clima.
// Dibujado en SVG para que se vea nítido en cualquier pantalla.

const CARA = {
  feliz: '<circle cx="50" cy="64" r="3.5"/><circle cx="70" cy="64" r="3.5"/><path d="M50 74 q10 8 20 0" style="fill:none" stroke-width="3.5" stroke-linecap="round"/>',
  tranqui: '<circle cx="50" cy="66" r="3.5"/><circle cx="70" cy="66" r="3.5"/><path d="M53 76 q7 4 14 0" style="fill:none" stroke-width="3.5" stroke-linecap="round"/>',
  serio: '<circle cx="50" cy="66" r="3.5"/><circle cx="70" cy="66" r="3.5"/><path d="M53 78 h14" style="fill:none" stroke-width="3.5" stroke-linecap="round"/>',
  asustado: '<circle cx="50" cy="64" r="4.5"/><circle cx="70" cy="64" r="4.5"/><ellipse cx="60" cy="78" rx="5" ry="6"/>',
  duda: '<circle cx="50" cy="66" r="3.5"/><path d="M66 62 q4 -5 8 0" style="fill:none" stroke-width="3" stroke-linecap="round"/><path d="M52 78 q4 -3 8 0 t8 0" style="fill:none" stroke-width="3" stroke-linecap="round"/>',
  dormido: '<path d="M46 66 q4 3 8 0 M66 66 q4 3 8 0" style="fill:none" stroke-width="3" stroke-linecap="round"/><circle cx="60" cy="77" r="2.5"/>',
};

const NUBE = (relleno) => `<path class="cuerpo" style="fill:${relleno}" d="M30 92 a18 18 0 0 1 2 -36 a24 24 0 0 1 44 -10 a20 20 0 0 1 16 46 z"/>`;
const GOTA = (x, y, d) => `<path class="gota" style="animation-delay:${d}s" d="M${x} ${y} q-4 7 0 10 q4 -3 0 -10 z"/>`;

const FIGURAS = {
  seco: `
    <g class="rayos">${Array.from({ length: 8 }, (_, i) => `<rect x="57" y="4" width="6" height="16" rx="3" transform="rotate(${i * 45} 60 60)"/>`).join('')}</g>
    <circle class="cuerpo" cx="60" cy="60" r="30"/>
    <g class="cara">${CARA.feliz}</g>`,
  gotitas: `${NUBE('var(--nube-clara)')}<g class="cara">${CARA.tranqui}</g>${GOTA(44, 98, 0)}${GOTA(76, 98, .7)}`,
  lluvia: `${NUBE('var(--nube)')}<g class="cara">${CARA.serio}</g>${GOTA(38, 96, 0)}${GOTA(54, 100, .35)}${GOTA(70, 96, .7)}${GOTA(86, 100, 1.05)}`,
  aguacero: `${NUBE('var(--nube-oscura)')}<g class="cara">${CARA.asustado}</g>
    <path class="rayo" d="M66 86 l-10 16 h9 l-6 14 l16 -20 h-9 l6 -10 z"/>
    ${GOTA(34, 96, 0)}${GOTA(46, 102, .2)}${GOTA(84, 96, .4)}${GOTA(94, 102, .6)}${GOTA(40, 108, .8)}${GOTA(88, 108, 1)}`,
  nose: `${NUBE('var(--nube-clara)')}<g class="cara">${CARA.duda}</g><text x="92" y="38" class="signo">?</text>`,
  cargando: `${NUBE('var(--nube-clara)')}<g class="cara">${CARA.dormido}</g>`,
};
FIGURAS.donde = FIGURAS.nose;

export function personaje(estado) {
  return `<svg viewBox="0 0 120 120" class="pj pj-${estado}" aria-hidden="true">${FIGURAS[estado] || FIGURAS.nose}</svg>`;
}
