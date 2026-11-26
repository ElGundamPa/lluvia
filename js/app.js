// Interfaz: mapa, veredicto, lugares guardados y capas.
import { CENTRO, RADAR_BOUNDS, RADAR_VIEJO_MIN, RADIO_KM, MIN_MM, REFRESCO_MS, FUENTES } from './config.js';
import { cargarPluvios, cargarRadar, cargarModelo, medirCerca, nombrarPunto } from './datos.js';
import { imagenCalor, rgbMm } from './calor.js';

const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
const DEMO = params.has('demo');
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const horaCO = (d, extra = {}) => d.toLocaleString('es-CO', { timeZone: 'America/Bogota', hour: 'numeric', minute: '2-digit', ...extra });

// ---------- Estado ----------
const st = {
  estaciones: [], actualizado: null,
  frames: [], frameIdx: 0, animando: null,
  lugares: leer('lugares', []),
  sel: null,                 // { punto:[lat,lon], nombre, id? }
  satTocado: false,
};
// Migración: la versión anterior guardaba una sola "casa".
if (!st.lugares.length) {
  const casa = leer('casa', null);
  if (Array.isArray(casa)) { st.lugares.push({ id: 'casa', nombre: 'Casa', punto: casa }); guardarLugares(); }
}

function leer(k, def) { try { return JSON.parse(localStorage.getItem(k)) ?? def; } catch { return def; } }
function guardarLugares() { try { localStorage.setItem('lugares', JSON.stringify(st.lugares)); } catch {} }

// ---------- Mapa ----------
const oscuro = matchMedia('(prefers-color-scheme: dark)').matches;
const mapa = L.map('mapa', { zoomControl: false, attributionControl: true }).setView(CENTRO, 11);
L.control.zoom({ position: 'bottomleft' }).addTo(mapa);
// Mapa base de OpenStreetMap en gris (filtro CSS .base-gris) para que resalten los colores de la lluvia.
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 18, className: 'base-gris',
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
}).addTo(mapa);

mapa.createPane('satelite').style.zIndex = 250;
mapa.createPane('lluvia').style.zIndex = 400;
const capaEstaciones = L.layerGroup().addTo(mapa);
const capaLugares = L.layerGroup().addTo(mapa);
let capaCalor = null, capaRadar = null, capaSat = null, marcaSel = null;

// ---------- Clasificación ----------
function nivel(mm) {
  if (mm == null || mm < 0) return 'desconocido';
  if (mm < MIN_MM) return 'seco';
  if (mm < 1) return 'llovizna';
  if (mm <= 5) return 'lluvia';
  return 'fuerte';
}
const PALABRA = { seco: 'Seco', llovizna: 'Llovizna', lluvia: 'Lloviendo', fuerte: 'Aguacero', desconocido: 'Sin medición' };
function colorMm(v) {
  if (v == null || v < 0) return getComputedStyle(document.body).getPropertyValue('--sin-dato');
  if (v < MIN_MM) return getComputedStyle(document.body).getPropertyValue('--seco');
  return `rgb(${rgbMm(v).join(',')})`;
}

// ---------- Pluviómetros ----------
async function refrescarPluvios() {
  try {
    const { estaciones, actualizado } = await cargarPluvios({ demo: DEMO });
    st.estaciones = estaciones; st.actualizado = actualizado;
  } catch {
    $('frescura').textContent = 'No se pudo conectar con SIATA. Se reintenta en 5 minutos.';
  }
  pintarEstaciones();
  pintarCalor();
  pintarLugares();
  if (st.sel) evaluar();
  mostrarFrescura();
}

function mostrarFrescura() {
  if (!st.actualizado) return;
  const min = Math.round((Date.now() - st.actualizado) / 60000);
  $('frescura').textContent = min > 30
    ? `Ojo: SIATA no actualiza los pluviómetros desde hace ${min} minutos.`
    : `Pluviómetros actualizados a las ${horaCO(st.actualizado)}`;
}

function pintarEstaciones() {
  capaEstaciones.clearLayers();
  for (const e of st.estaciones) {
    const moja = e.valor >= MIN_MM, sinDato = e.valor < 0;
    const neutro = oscuro ? '#9BA8B5' : '#5A6775';
    L.circleMarker([e.latitud, e.longitud], moja
      ? { pane: 'lluvia', radius: 7, weight: 1.5, color: oscuro ? '#1A232D' : '#fff', fillColor: colorMm(e.valor), fillOpacity: 1 }
      : { pane: 'lluvia', radius: 3, weight: 1, color: neutro, fillColor: neutro, fillOpacity: sinDato ? 0 : .7 }).bindPopup(`<strong>${esc(e.nombre)}</strong><br>${esc([e.barrio, e.ciudad].filter(Boolean).join(', '))}<br>${e.valor < 0 ? 'Sin dato' : `${e.valor} mm`}`)
      .addTo(capaEstaciones);
  }
}

function pintarCalor() {
  if (capaCalor) { mapa.removeLayer(capaCalor); capaCalor = null; }
  if (!$('verCalor').checked) return;
  const img = imagenCalor(st.estaciones);
  if (img) capaCalor = L.imageOverlay(img.url, img.bounds, { pane: 'lluvia', opacity: .75, interactive: false }).addTo(mapa);
}

// ---------- Selección y veredicto ----------
function seleccionar(sel, { centrar = false } = {}) {
  st.sel = sel;
  if (marcaSel) mapa.removeLayer(marcaSel);
  marcaSel = L.marker(sel.punto, { icon: L.divIcon({ className: '', html: '<div class="marca-lugar activo"></div>', iconSize: [22, 22] }), keyboard: false }).addTo(mapa);
  if (centrar) mapa.setView(sel.punto, Math.max(mapa.getZoom(), 13));
  $('btnGuardar').hidden = !!sel.id;
  $('formGuardar').hidden = true;
  pintarLugares();
  evaluar();
}

let evalToken = 0;
async function evaluar() {
  const { punto, nombre } = st.sel;
  const caja = $('caja');
  const m = medirCerca(st.estaciones, punto);
  const n = m.conDato.length;
  const estado = n ? nivel(m.max?.valor ?? 0) : 'desconocido';

  caja.dataset.estado = estado;
  $('veredicto').textContent = PALABRA[estado];
  $('lugar').textContent = `en ${nombre}`;
  if (estado === 'desconocido') {
    $('detalle').textContent = `No hay pluviómetros con dato a menos de ${RADIO_KM} km. Abajo está lo que estima el modelo.`;
  } else if (estado === 'seco') {
    $('detalle').textContent = n === 1
      ? `El pluviómetro a menos de ${RADIO_KM} km marca 0 mm.`
      : `Los ${n} pluviómetros a menos de ${RADIO_KM} km marcan 0 mm.`;
  } else {
    $('detalle').textContent = `${m.mojadas.length} de ${n} pluviómetros cercanos marcan lluvia. El más alto: ${m.max.valor.toFixed(1)} mm en ${m.max.nombre}, a ${m.max.d.toFixed(1)} km.`;
  }

  $('tituloEstaciones').textContent = `Pluviómetros cercanos (${m.cerca.length})`;
  $('tabla').innerHTML = m.cerca.length
    ? m.cerca.map(e => `<tr><td>${esc(e.nombre)}</td><td class="num">${e.d.toFixed(1)} km</td><td class="num">${e.valor < 0 ? '—' : e.valor}</td></tr>`).join('')
    : `<tr><td colspan="3">Ninguno a menos de ${RADIO_KM} km.</td></tr>`;

  // Modelo de la próxima hora (no depende de SIATA)
  const token = ++evalToken;
  $('pronoTexto').textContent = 'Consultando el modelo…';
  try {
    const mod = await cargarModelo(punto);
    if (token !== evalToken) return;
    pintarBarras(mod.proxima.slice(0, 4));
    const t = mod.totalProxima;
    $('pronoTexto').textContent = t < 0.1
      ? 'El modelo de Open-Meteo no prevé lluvia en la próxima hora.'
      : `El modelo de Open-Meteo prevé unos ${t.toFixed(1)} mm en la próxima hora.`;
    if (estado === 'desconocido') {
      $('veredicto').textContent = mod.ahora >= 0.1 ? 'Quizá llueve' : 'Quizá seco';
      $('detalle').textContent += ` Ahora el modelo estima ${mod.ahora.toFixed(1)} mm; es una estimación, no una medición.`;
    }
  } catch {
    if (token === evalToken) { $('barras').innerHTML = ''; $('pronoTexto').textContent = 'No se pudo consultar el pronóstico.'; }
  }
}

function pintarBarras(bloques) {
  const max = Math.max(1, ...bloques.map(b => b.mm));
  $('barras').innerHTML = bloques.map(b => {
    const h = b.mm < 0.05 ? 4 : Math.max(10, (b.mm / max) * 100);
    return `<div class="barra"><span class="col${b.mm < 0.05 ? ' seca' : ''}" style="height:${h}%" title="${b.mm} mm"></span><small>${b.hora}</small></div>`;
  }).join('');
}

// ---------- Lugares guardados ----------
function pintarLugares() {
  const ul = $('lugares');
  capaLugares.clearLayers();
  if (!st.lugares.length) {
    ul.innerHTML = '<li><p class="vacio">Guarda tu casa, el trabajo o a dónde vas para revisarlos de un toque.</p></li>';
    return;
  }
  ul.innerHTML = '';
  for (const l of st.lugares) {
    const m = medirCerca(st.estaciones, l.punto);
    const est = m.conDato.length ? nivel(m.max?.valor ?? 0) : 'desconocido';
    const li = document.createElement('li');
    li.innerHTML = `<button class="chip" type="button" aria-pressed="${st.sel?.id === l.id}"><span class="punto ${est}"></span>${esc(l.nombre)}<span class="sr">: ${PALABRA[est]}</span></button><button class="chip-x" type="button" aria-label="Borrar ${esc(l.nombre)}">×</button>`;
    li.querySelector('.chip').onclick = () => seleccionar({ ...l }, { centrar: true });
    li.querySelector('.chip-x').onclick = () => {
      st.lugares = st.lugares.filter(x => x.id !== l.id); guardarLugares();
      if (st.sel?.id === l.id) { st.sel.id = undefined; $('btnGuardar').hidden = false; }
      pintarLugares();
    };
    ul.appendChild(li);
    if (st.sel?.id !== l.id) {
      L.marker(l.punto, { icon: L.divIcon({ className: '', html: '<div class="marca-lugar"></div>', iconSize: [18, 18] }), title: l.nombre })
        .on('click', () => seleccionar({ ...l }))
        .addTo(capaLugares);
    }
  }
}

$('btnGuardar').onclick = () => {
  $('formGuardar').hidden = false;
  $('btnGuardar').hidden = true;
  $('nombreLugar').value = '';
  $('nombreLugar').focus();
};
$('formGuardar').onsubmit = ev => {
  ev.preventDefault();
  const nombre = $('nombreLugar').value.trim();
  if (!nombre || !st.sel) return;
  const l = { id: String(Date.now()), nombre, punto: st.sel.punto };
  st.lugares.push(l); guardarLugares();
  seleccionar({ ...l });
};

// ---------- Ubicación ----------
mapa.on('click', ev => {
  const punto = [+ev.latlng.lat.toFixed(5), +ev.latlng.lng.toFixed(5)];
  seleccionar({ punto, nombre: nombrarPunto(st.estaciones, punto) });
});
$('btnGps').onclick = () => {
  if (!navigator.geolocation) { $('detalle').textContent = 'Este navegador no comparte la ubicación. Toca el mapa para elegir un punto.'; return; }
  $('btnGps').textContent = 'Buscando…';
  navigator.geolocation.getCurrentPosition(p => {
    $('btnGps').textContent = 'Usar mi ubicación';
    const punto = [+p.coords.latitude.toFixed(5), +p.coords.longitude.toFixed(5)];
    seleccionar({ punto, nombre: nombrarPunto(st.estaciones, punto) }, { centrar: true });
  }, () => {
    $('btnGps').textContent = 'Usar mi ubicación';
    $('detalle').textContent = 'No se pudo obtener tu ubicación. Revisa el permiso del navegador o toca el mapa.';
  }, { enableHighAccuracy: true, timeout: 10000 });
};

// ---------- Radar de SIATA ----------
function fechaConsulta() {
  const f = params.get('fecha');
  if (!f) return new Date();
  const d = new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(f) ? f : `${f}-05:00`);
  return isNaN(d) ? new Date() : d;
}

async function refrescarRadar() {
  try { st.frames = await cargarRadar(fechaConsulta()); } catch { st.frames = []; }
  const hay = st.frames.length > 0;
  $('lineaRadar').hidden = !hay || !$('verRadar').checked;
  $('slider').max = Math.max(0, st.frames.length - 1);
  if (!hay) {
    if (capaRadar) { mapa.removeLayer(capaRadar); capaRadar = null; }
    $('estadoRadar').textContent = 'SIATA no ha publicado imágenes en las últimas 3 horas. Prueba la capa de satélite.';
    $('estadoRadar').className = 'aviso';
    return;
  }
  st.frames.forEach(f => { new Image().src = f.url; });
  mostrarFrame(st.frames.length - 1);
}

function mostrarFrame(i) {
  st.frameIdx = i;
  const f = st.frames[i];
  if (!f) return;
  $('slider').value = i;
  if ($('verRadar').checked) {
    if (!capaRadar) capaRadar = L.imageOverlay(f.url, RADAR_BOUNDS, { pane: 'lluvia', opacity: .7, interactive: false }).addTo(mapa);
    else capaRadar.setUrl(f.url);
  }
  const ultimo = i === st.frames.length - 1;
  const min = Math.round((fechaConsulta() - f.fecha) / 60000);
  $('radarHora').textContent = horaCO(f.fecha, { day: 'numeric', month: 'short' }) + (ultimo ? ` (hace ${min} min)` : '');
  const viejo = ultimo && min > RADAR_VIEJO_MIN;
  $('estadoRadar').textContent = viejo ? `La última imagen tiene ${min} minutos; puede no reflejar lo que pasa ahora.` : 'Reflectividad a 1°, una imagen cada 5 minutos.';
  $('estadoRadar').className = viejo ? 'aviso' : '';
}

$('btnPlay').onclick = () => {
  const b = $('btnPlay');
  if (st.animando) { clearInterval(st.animando); st.animando = null; b.textContent = '▶'; b.setAttribute('aria-label', 'Animar las últimas 3 horas de radar'); return; }
  if (st.frames.length < 2) return;
  b.textContent = '❚❚'; b.setAttribute('aria-label', 'Pausar animación');
  st.animando = setInterval(() => mostrarFrame((st.frameIdx + 1) % st.frames.length), 450);
};
$('slider').oninput = ev => mostrarFrame(+ev.target.value);
$('verRadar').onchange = ev => {
  $('lineaRadar').hidden = !ev.target.checked || !st.frames.length;
  if (ev.target.checked) mostrarFrame(st.frameIdx);
  else if (capaRadar) { mapa.removeLayer(capaRadar); capaRadar = null; }
};

// ---------- Satélite GOES (NASA GIBS) ----------
function horaSatelite(atrasMin) {
  const t = new Date(Date.now() - atrasMin * 60000);
  t.setUTCMinutes(Math.floor(t.getUTCMinutes() / 10) * 10, 0, 0);
  return t;
}
function activarSatelite() {
  if (capaSat) return;
  let atras = 30, errores = 0;
  const url = () => FUENTES.satelite.replace('{t}', horaSatelite(atras).toISOString().slice(0, 19) + 'Z');
  capaSat = L.tileLayer(url(), { pane: 'satelite', opacity: .45, maxNativeZoom: 6, maxZoom: 18, attribution: 'GOES-East: NASA GIBS' })
    .on('tileerror', () => {
      if (++errores < 3 || atras >= 90) return;
      errores = 0; atras += 10; capaSat.setUrl(url()); textoSat();
    })
    .addTo(mapa);
  const textoSat = () => {
    $('estadoSatelite').textContent = `Las zonas de color son nubes altas y frías, donde suele haber tormenta. Imagen de las ${horaCO(horaSatelite(atras))}`;
  };
  textoSat();
}
$('verSatelite').onchange = ev => {
  st.satTocado = true;
  if (ev.target.checked) activarSatelite();
  else if (capaSat) { mapa.removeLayer(capaSat); capaSat = null; }
};
$('verCalor').onchange = pintarCalor;
$('verEstaciones').onchange = ev => ev.target.checked ? capaEstaciones.addTo(mapa) : mapa.removeLayer(capaEstaciones);

// ---------- Arranque ----------
if (DEMO) $('avisoDemo').hidden = false;

(async function iniciar() {
  await refrescarPluvios();
  if (st.lugares.length) seleccionar({ ...st.lugares[0] }, { centrar: true });
  else {
    $('caja').dataset.estado = 'desconocido';
    $('veredicto').textContent = '¿Dónde?';
    $('detalle').textContent = 'Toca el mapa o usa tu ubicación para ver si llueve ahí.';
  }
  refrescarRadar();
  setInterval(() => { refrescarPluvios(); if (!st.animando) refrescarRadar(); }, REFRESCO_MS);
})();
