// Todo lo que la app le dice a la persona, en palabras sencillas.
import { MIN_MM } from './config.js';

/** Convierte milímetros en uno de los estados que entiende cualquiera. */
export function estadoDe(mm) {
  if (mm == null || mm < 0) return 'nose';
  if (mm < MIN_MM) return 'seco';
  if (mm < 1) return 'gotitas';
  if (mm <= 5) return 'lluvia';
  return 'aguacero';
}
export const ORDEN = { nose: -1, seco: 0, gotitas: 1, lluvia: 2, aguacero: 3 };
export const peor = (a, b) => (ORDEN[b] > ORDEN[a] ? b : a);

export const AQUI = {
  // Los consejos los dice Stormcito, con su tono paisa.
  seco: { titulo: 'No está lloviendo', consejo: 'Tranqui, hoy no te mojás. Dejá la sombrilla en la casa.' },
  gotitas: { titulo: 'Caen unas gotitas', consejo: 'Van dos goticas, nada grave. Una chaqueta no sobra.' },
  lluvia: { titulo: 'Está lloviendo', consejo: 'Sí está lloviendo, ¡sacá la sombrilla!' },
  aguacero: { titulo: '¡Se vino el aguacero!', consejo: '¡Pilas! Si podés, esperá bajo techo un ratico.' },
  nose: { titulo: 'Aquí no hay cómo medir', consejo: 'Por aquí no tengo medidores, así que te cuento lo que dice el pronóstico.' },
  cargando: { titulo: 'Mirando el cielo…', consejo: 'Stormcito está chismoseando las nubes.' },
  donde: { titulo: '¿Dónde quieres saber?', consejo: 'Escribí una dirección, tocá el mapa o usá tu ubicación, y Stormcito te cuenta.' },
};

// Palabra corta para chips y listas.
export const CORTO = { seco: 'Seco', gotitas: 'Gotitas', lluvia: 'Lloviendo', aguacero: 'Aguacero', nose: 'Sin dato' };

// Consejo para el camino según cómo se mueve la persona.
const CONSEJO_CAMINO = {
  moto: {
    gotitas: 'Lleva el impermeable a la mano.',
    lluvia: 'Ponte el impermeable antes de arrancar.',
    aguacero: 'En moto, mejor espera: el piso queda resbaloso y se forman charcos hondos.',
  },
  bici: {
    gotitas: 'Una chaqueta y listo.',
    lluvia: 'Vas a llegar mojado. ¿Y si esperas un rato?',
    aguacero: 'Mejor no salgas en bici todavía.',
  },
  pie: {
    gotitas: 'Una chaqueta y listo.',
    lluvia: 'Lleva sombrilla.',
    aguacero: 'Lleva sombrilla y busca dónde escamparte.',
  },
  carro: {
    gotitas: 'Nada que cambiar.',
    lluvia: 'Maneja con calma, el piso está mojado.',
    aguacero: 'Ojo con los deprimidos y las vías que se inundan.',
  },
  bus: {
    gotitas: 'Nada grave para la caminada a la estación.',
    lluvia: 'Lleva sombrilla para llegar a la estación.',
    aguacero: 'Lleva sombrilla; el bus puede tardar más por el trancón.',
  },
};
export function consejoCamino(medio, estado) {
  if (estado === 'seco') return 'Vete tranquilo.';
  if (estado === 'nose') return 'No tenemos datos suficientes para este camino.';
  return CONSEJO_CAMINO[medio]?.[estado] ?? '';
}

export const horaCO = (d, extra = {}) =>
  d.toLocaleTimeString('es-CO', { timeZone: 'America/Bogota', hour: 'numeric', minute: '2-digit', ...extra });

/** "en 20 minutos", "en 1 hora y 5 minutos" */
export function enCuanto(min) {
  min = Math.max(0, Math.round(min));
  if (min < 2) return 'ya mismo';
  if (min < 60) return `en ${min} minutos`;
  const h = Math.floor(min / 60), m = min % 60;
  return `en ${h === 1 ? '1 hora' : `${h} horas`}${m ? ` y ${m} minutos` : ''}`;
}

export function duracion(min) {
  min = Math.max(1, Math.round(min));
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60), m = min % 60;
  return `${h} h${m ? ` ${m} min` : ''}`;
}
