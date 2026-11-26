// Mapa de calor: interpola la lluvia entre pluviómetros (IDW) y la dibuja en un canvas.
import { ESCALA, MIN_MM, ALCANCE_KM } from './config.js';

export function rgbMm(v) {
  if (v <= ESCALA[0][0]) return ESCALA[0].slice(1);
  for (let i = 1; i < ESCALA.length; i++) {
    if (v <= ESCALA[i][0]) {
      const [a, b] = [ESCALA[i - 1], ESCALA[i]];
      const t = (v - a[0]) / (b[0] - a[0]);
      return [1, 2, 3].map(k => Math.round(a[k] + (b[k] - a[k]) * t));
    }
  }
  return ESCALA[ESCALA.length - 1].slice(1);
}

/** Devuelve { url, bounds } listo para L.imageOverlay, o null si no llueve en ninguna estación. */
export function imagenCalor(estaciones) {
  const pts = estaciones.filter(e => e.valor >= 0);
  if (!pts.some(e => e.valor >= MIN_MM)) return null;

  const pad = 0.03;
  const lats = pts.map(e => e.latitud), lons = pts.map(e => e.longitud);
  const minLat = Math.min(...lats) - pad, maxLat = Math.max(...lats) + pad;
  const minLon = Math.min(...lons) - pad, maxLon = Math.max(...lons) + pad;
  const kmLat = 111.2, kmLon = 111.2 * Math.cos(((minLat + maxLat) / 2) * Math.PI / 180);
  const W = 260, H = Math.round(W * ((maxLat - minLat) * kmLat) / ((maxLon - minLon) * kmLon));

  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  const img = ctx.createImageData(W, H);
  const P = pts.map(e => [e.latitud, e.longitud, e.valor]);

  for (let y = 0; y < H; y++) {
    const lat = maxLat - (y + .5) / H * (maxLat - minLat);
    for (let x = 0; x < W; x++) {
      const lon = minLon + (x + .5) / W * (maxLon - minLon);
      let sw = 0, sv = 0, dmin = Infinity, exacto = null;
      for (const [plat, plon, pv] of P) {
        const dy = (lat - plat) * kmLat, dx = (lon - plon) * kmLon;
        const d2 = dx * dx + dy * dy;
        if (d2 < 0.0025) { exacto = pv; dmin = 0; break; }
        const w = 1 / d2;
        sw += w; sv += w * pv;
        if (d2 < dmin) dmin = d2;
      }
      const v = exacto ?? sv / sw;
      const d = Math.sqrt(dmin);
      if (v < MIN_MM || d > ALCANCE_KM) continue;
      const [r, g, b] = rgbMm(v);
      const borde = Math.min(1, ALCANCE_KM - d);
      const fuerza = Math.min(1, 0.45 + v / 4);
      const i = (y * W + x) * 4;
      img.data[i] = r; img.data[i + 1] = g; img.data[i + 2] = b;
      img.data[i + 3] = Math.round(255 * borde * fuerza);
    }
  }
  ctx.putImageData(img, 0, 0);
  return { url: cv.toDataURL(), bounds: [[minLat, minLon], [maxLat, maxLon]] };
}
