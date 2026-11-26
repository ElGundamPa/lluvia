// Fuentes de datos y constantes de la app.

export const FUENTES = {
  // Pluviómetros de SIATA (medición real, Valle de Aburrá). Permite CORS.
  pluvios: 'https://siata.gov.co/data/siata_app/Pluviometrica.json',
  // Radar de SIATA: lista de imágenes con su fecha. Permite CORS.
  radar: 'https://siata.gov.co/newpage/widget-animacion_radar-getRadarImages1.php',
  radarBase: 'https://siata.gov.co/newpage/',
  // Pronóstico por modelo para cualquier punto (no depende de SIATA).
  modelo: 'https://api.open-meteo.com/v1/forecast',
  // Satélite GOES-East, infrarrojo (topes fríos = nubes de tormenta). NASA GIBS.
  satelite: 'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/GOES-East_ABI_Band13_Clean_Infrared/default/{t}/GoogleMapsCompatible_Level6/{z}/{y}/{x}.png',
};

export const CENTRO = [6.2442, -75.5812];          // Medellín
export const RADAR_BOUNDS = [[5.1, -76.6], [7.3, -74.3]]; // imagen de 1° de elevación
export const RADAR_VIEJO_MIN = 30;                 // minutos para considerar el radar desactualizado
export const RADIO_KM = 2;                         // radio para buscar pluviómetros alrededor de un lugar
export const MIN_MM = 0.05;                        // por debajo de esto se considera seco
export const ALCANCE_KM = 3;                       // alcance del mapa de calor alrededor de cada estación
export const REFRESCO_MS = 5 * 60 * 1000;

// Escala de color de lluvia en mm: [mm, r, g, b]
export const ESCALA = [
  [0.1, 143, 196, 240], [1, 36, 87, 197], [3, 22, 140, 120], [5, 217, 154, 30],
  [10, 214, 90, 40], [15, 176, 36, 90], [20, 110, 40, 140],
];
