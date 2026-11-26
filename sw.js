// Service worker: permite instalar la app y abrirla aunque no haya internet.
// - La app (HTML, CSS, JS, librerías) se guarda y se sirve rápido.
// - Los datos del clima siempre se piden a la red; si no hay red, la app usa
//   lo último que guardó en el navegador (ver js/datos.js).
const VERSION = 'llueve-v4';
const APP = [
  './', 'index.html', 'css/estilos.css', 'manifest.webmanifest', 'favicon.png', 'icono-192.png',
  'js/app.js', 'js/config.js', 'js/datos.js', 'js/calor.js', 'js/textos.js',
  'js/personaje.js', 'js/buscar.js', 'js/ruta.js',
  'img/stormcito/seco.webp', 'img/stormcito/gotitas.webp', 'img/stormcito/lluvia.webp',
  'img/stormcito/aguacero.webp', 'img/stormcito/no-se.webp', 'img/stormcito/buscando.webp',
  'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css',
];

self.addEventListener('install', ev => {
  ev.waitUntil(caches.open(VERSION).then(c => c.addAll(APP)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', ev => {
  ev.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', ev => {
  const req = ev.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const esApp = url.origin === location.origin || url.hostname === 'cdnjs.cloudflare.com' || url.hostname.endsWith('gstatic.com') || url.hostname === 'fonts.googleapis.com';
  if (!esApp) return; // datos del clima, mapas y búsquedas: siempre a la red

  // Primero la red (para recibir actualizaciones), si falla, lo guardado.
  ev.respondWith(
    fetch(req)
      .then(res => {
        if (res.ok) { const copia = res.clone(); caches.open(VERSION).then(c => c.put(req, copia)); }
        return res;
      })
      .catch(() => caches.match(req).then(r => r || caches.match('index.html')))
  );
});
