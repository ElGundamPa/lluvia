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
  seco: { titulo: 'No está lloviendo', consejo: 'Deja la sombrilla en la casa.' },
  gotitas: { titulo: 'Caen unas gotitas', consejo: 'Nada grave. Una chaqueta no sobra.' },
  lluvia: { titulo: 'Está lloviendo', consejo: 'Llévate la sombrilla.' },
  aguacero: { titulo: '¡Se vino el aguacero!', consejo: 'Si puedes, espera bajo techo un rato.' },
  nose: { titulo: 'Aquí no hay cómo medir', consejo: 'Te mostramos el pronóstico, que es menos seguro.' },
  cargando: { titulo: 'Mirando el cielo…', consejo: '' },
  donde: { titulo: '¿Dónde quieres saber?', consejo: 'Escribe una dirección, toca el mapa o usa tu ubicación.' },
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
