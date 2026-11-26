// Fuentes de datos y constantes de la app.
// Todas son gratuitas, sin clave y aceptan pedidos desde el navegador (CORS),
// así que la app no necesita servidor propio. Si una falla, las demás siguen.

export const FUENTES = {
  // Medidores de lluvia de SIATA (medición real, Valle de Aburrá).
  pluvios: 'https://siata.gov.co/data/siata_app/Pluviometrica.json',
  // Radar de SIATA: lista de imágenes con su fecha.
  radar: 'https://siata.gov.co/newpage/widget-animacion_radar-getRadarImages1.php',
  radarBase: 'https://siata.gov.co/newpage/',
  // Pronóstico por modelo para cualquier punto (no depende de SIATA).
  modelo: 'https://api.open-meteo.com/v1/forecast',
  // Satélite GOES-East, infrarrojo (nubes altas y frías = tormenta). NASA GIBS.
  satelite: 'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/GOES-East_ABI_Band13_Clean_Infrared/default/{t}/GoogleMapsCompatible_Level6/{z}/{y}/{x}.png',
  // Buscar lugares y direcciones (OpenStreetMap).
  photon: 'https://photon.komoot.io/api/',
  nominatim: 'https://nominatim.openstreetmap.org/search',
  // Rutas (servidor público de demostración de OSRM).
  rutas: 'https://router.project-osrm.org/route/v1/driving/',
};

export const CENTRO = [6.2442, -75.5812];                 // Medellín
export const CAJA_VALLE = [-75.75, 6.5, -75.3, 6.0];       // oeste, norte, este, sur
export const RADAR_BOUNDS = [[5.1, -76.6], [7.3, -74.3]];  // imagen de 1° de elevación
export const RADAR_VIEJO_MIN = 30;
export const RADIO_KM = 2;            // radio para buscar medidores alrededor de un lugar
export const RADIO_RUTA_KM = 1.5;     // radio alrededor de cada punto del camino
export const MIN_MM = 0.05;           // por debajo de esto se considera seco
export const ALCANCE_KM = 3;          // alcance del mapa de calor alrededor de cada medidor
export const REFRESCO_MS = 5 * 60 * 1000;
export const ESPERA_MAX_MS = 12000;   // tiempo máximo de espera por fuente

// Escala de color de lluvia en mm: [mm, r, g, b]
export const ESCALA = [
  [0.1, 143, 196, 240], [1, 36, 87, 197], [3, 22, 140, 120], [5, 217, 154, 30],
  [10, 214, 90, 40], [15, 176, 36, 90], [20, 110, 40, 140],
];

// Cómo se mueve la persona: factor sobre el tiempo en carro, o velocidad fija en km/h.
export const MEDIOS = {
  moto: { nombre: 'Moto', factor: 0.85 },
  carro: { nombre: 'Carro', factor: 1 },
  bus: { nombre: 'Bus o metro', factor: 1.5 },
  bici: { nombre: 'Bici', kmh: 15 },
  pie: { nombre: 'A pie', kmh: 4.5 },
};
