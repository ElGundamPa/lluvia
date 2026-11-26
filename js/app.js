// Interfaz: mapa, "¿Llueve aquí?", "¿Me llueve en el camino?", lugares guardados y capas.
import { CENTRO, RADAR_BOUNDS, RADAR_VIEJO_MIN, MIN_MM, REFRESCO_MS, FUENTES, MEDIOS } from './config.js';
import { cargarPluvios, cargarRadar, cargarPronostico, lluviaEn, medirCerca, nombrarPunto, distKm } from './datos.js';
import { imagenCalor, rgbMm } from './calor.js';
import { estadoDe, AQUI, CORTO, consejoCamino, horaCO, enCuanto, duracion } from './textos.js';
import { personaje, stormcitoMini, precargarStormcito } from './personaje.js';
import { sugerir, buscar, leerDireccion } from './buscar.js';
import { obtenerRuta, prepararCamino, evaluarCamino } from './ruta.js';

const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
const DEMO = params.has('demo');
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const css = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
const ICONO = { seco: '☀️', gotitas: '🌦️', lluvia: '🌧️', aguacero: '⛈️', nose: '❔' };

// ---------- Estado ----------
const st = {
  estaciones: [], actualizado: null,
  frames: [], frameIdx: 0, animando: null,
  lugares: leer('lugares', []),
  sel: null,                                   // lugar elegido en "¿Llueve aquí?"
  camino: { desde: null, hasta: null, resultado: null },
};
if (!st.lugares.length) { // la primera versión guardaba una sola "casa"
  const casa = leer('casa', null);
  if (Array.isArray(casa)) { st.lugares.push({ id: 'casa', nombre: 'Casa', punto: casa }); guardarLugares(); }
}
function leer(k, def) { try { return JSON.parse(localStorage.getItem(k)) ?? def; } catch { return def; } }
function guardarLugares() { try { localStorage.setItem('lugares', JSON.stringify(st.lugares)); } catch {} }

// ---------- Mapa ----------
const oscuro = matchMedia('(prefers-color-scheme: dark)').matches;
const mapa = L.map('mapa', { zoomControl: false }).setView(CENTRO, 11);
L.control.zoom({ position: 'topright' }).addTo(mapa);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 18, className: 'base-gris',
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
}).addTo(mapa);
mapa.createPane('satelite').style.zIndex = 250;
mapa.createPane('lluvia').style.zIndex = 400;
mapa.createPane('camino').style.zIndex = 430;
const capaEstaciones = L.layerGroup().addTo(mapa);
const capaLugares = L.layerGroup().addTo(mapa);
const capaCamino = L.layerGroup().addTo(mapa);
let capaCalor = null, capaRadar = null, capaSat = null, marcaSel = null;
const icono = (cls, t = 22) => L.divIcon({ className: '', html: `<div class="${cls}"></div>`, iconSize: [t, t] });

// ---------- Pestañas ----------
let modo = 'aqui';
function cambiarModo(m) {
  modo = m;
  $('tabAqui').setAttribute('aria-selected', m === 'aqui');
  $('tabCamino').setAttribute('aria-selected', m === 'camino');
  $('vistaAqui').hidden = m !== 'aqui';
  $('vistaCamino').hidden = m !== 'camino';
  capaCamino.clearLayers();
  if (m === 'camino') {
    if (marcaSel) mapa.removeLayer(marcaSel);
    if (st.camino.resultado) dibujarCamino();
    if (!st.camino.desde) ponerDesdePorDefecto();
  } else if (st.sel) {
    marcarSeleccion();
  }
}
$('tabAqui').onclick = () => cambiarModo('aqui');
$('tabCamino').onclick = () => cambiarModo('camino');

// ---------- Héroe (personaje + veredicto) ----------
function pintarHeroe(cual, estado, titulo, donde, consejo) {
  const cap = cual === 'aqui' ? 'Aqui' : 'Camino';
  const caja = $(`pj${cap}`);
  if (caja.dataset.estado !== estado) { caja.innerHTML = personaje(estado); caja.dataset.estado = estado; }
  $(`hero${cap}`).dataset.estado = estado;
  $(`titulo${cap}`).textContent = titulo;
  $(`donde${cap}`).textContent = donde ?? '';
  $(`consejo${cap}`).textContent = consejo ?? '';
}

// ---------- Medidores de lluvia ----------
async function refrescarPluvios() {
  const r = await cargarPluvios({ demo: DEMO });
  st.estaciones = r.estaciones; st.actualizado = r.actualizado;
  const aviso = $('avisoRed');
  if (r.caido) {
    aviso.hidden = false;
    aviso.textContent = 'No pudimos conectarnos con los medidores de SIATA. Usamos solo el pronóstico; reintentamos en 5 minutos.';
  } else if (r.deCache) {
    aviso.hidden = false;
    aviso.textContent = `Sin conexión con SIATA. Te mostramos lo último que midió, de las ${horaCO(r.actualizado)}.`;
  } else {
    aviso.hidden = true;
  }
  pintarEstaciones();
  pintarCalor();
  pintarLugares();
  if (st.sel) evaluarAqui();
  const min = st.actualizado ? Math.round((Date.now() - st.actualizado) / 60000) : null;
  $('frescura').textContent = min == null ? '' : min > 30
    ? `Ojo: los medidores no se actualizan desde hace ${min} minutos.`
    : `Medidores actualizados a las ${horaCO(st.actualizado)}`;
}

function colorMm(v) {
  if (v == null || v < 0) return css('--sin-dato');
  if (v < MIN_MM) return css('--seco');
  return `rgb(${rgbMm(v).join(',')})`;
}

function pintarEstaciones() {
  capaEstaciones.clearLayers();
  const neutro = oscuro ? '#9BA8B5' : '#5A6775';
  for (const e of st.estaciones) {
    const moja = e.valor >= MIN_MM, sinDato = e.valor < 0;
    const est = estadoDe(e.valor);
    L.circleMarker([e.latitud, e.longitud], moja
      ? { pane: 'lluvia', radius: 7, weight: 1.5, color: oscuro ? '#1A232D' : '#fff', fillColor: colorMm(e.valor), fillOpacity: 1 }
      : { pane: 'lluvia', radius: 3, weight: 1, color: neutro, fillColor: neutro, fillOpacity: sinDato ? 0 : .7 })
      .bindPopup(`<strong>${ICONO[est]} ${sinDato ? 'Este medidor no está enviando datos' : CORTO[est]}</strong><br>${esc([e.barrio, e.ciudad].filter(Boolean).join(', '))}${sinDato ? '' : `<br><small>${e.valor} mm</small>`}`)
      .addTo(capaEstaciones);
  }
}

function pintarCalor() {
  if (capaCalor) { mapa.removeLayer(capaCalor); capaCalor = null; }
  if (!$('verCalor').checked) return;
  const img = imagenCalor(st.estaciones);
  if (img) capaCalor = L.imageOverlay(img.url, img.bounds, { pane: 'lluvia', opacity: .75, interactive: false }).addTo(mapa);
}

// ---------- ¿Llueve aquí? ----------
function seleccionar(sel, { centrar = true } = {}) {
  st.sel = sel;
  marcarSeleccion();
  if (centrar) mapa.setView(sel.punto, Math.max(mapa.getZoom(), 13));
  $('btnGuardar').hidden = !!sel.id;
  $('formGuardar').hidden = true;
  pintarLugares();
  evaluarAqui();
}
function marcarSeleccion() {
  if (marcaSel) mapa.removeLayer(marcaSel);
  marcaSel = L.marker(st.sel.punto, { icon: icono('marca-lugar activo'), keyboard: false }).addTo(mapa);
}

let tokenAqui = 0;
async function evaluarAqui() {
  const { punto, nombre } = st.sel;
  const m = medirCerca(st.estaciones, punto);
  const medido = m.conDato.length ? estadoDe(m.max?.valor ?? 0) : 'nose';
  const donde = `en ${nombre}`;
  if (medido === 'nose') pintarHeroe('aqui', 'cargando', AQUI.cargando.titulo, donde, '');
  else pintarHeroe('aqui', medido, AQUI[medido].titulo, donde, AQUI[medido].consejo);

  $('tituloMedidores').textContent = `Medidores de lluvia cerca (${m.cerca.length})`;
  $('tabla').innerHTML = m.cerca.length
    ? m.cerca.map(e => `<tr><td>${esc(e.barrio || e.nombre)}</td><td class="num">${e.d < 1 ? `${Math.round(e.d * 1000)} m` : `${e.d.toFixed(1)} km`}</td><td class="num">${e.valor < 0 ? 'sin dato' : `${ICONO[estadoDe(e.valor)]} ${CORTO[estadoDe(e.valor)]}`}</td></tr>`).join('')
    : '<tr><td colspan="3">No hay medidores a menos de 2 km.</td></tr>';

  const token = ++tokenAqui;
  $('pronoTexto').textContent = 'Mirando el pronóstico…';
  let serie = null;
  try { [serie] = await cargarPronostico([punto]); } catch { serie = null; }
  if (token !== tokenAqui) return;

  if (!serie) {
    $('barras').innerHTML = '';
    $('pronoTexto').textContent = 'No pudimos traer el pronóstico. Intenta en un rato.';
    if (medido === 'nose') pintarHeroe('aqui', 'nose', AQUI.nose.titulo, donde, 'Tampoco pudimos traer el pronóstico. Intenta en un rato.');
    return;
  }
  const ahora = new Date();
  const bloques = [0, 15, 30, 45].map(min => {
    const t = new Date(ahora.getTime() + min * 60000);
    // En "ahora" manda lo que miden los medidores; el pronóstico solo si no hay medición.
    const est = min === 0 && medido !== 'nose' ? medido : estadoDe(lluviaEn(serie, t));
    return { min, t, est };
  });
  $('barras').innerHTML = bloques.map(b => `<div class="barra"><small>${b.min ? `en ${b.min} min` : 'ahora'}</small>${stormcitoMini(b.est)}<strong>${CORTO[b.est]}</strong></div>`).join('');
  const primera = bloques.find(b => b.min > 0 && b.est !== 'seco');
  const despeja = medido !== 'seco' && medido !== 'nose' && bloques.slice(1).every(b => b.est === 'seco');
  $('pronoTexto').textContent = despeja
    ? 'El pronóstico dice que escampa pronto.'
    : primera ? `Puede empezar a llover ${enCuanto(primera.min)}. Es un pronóstico, no es seguro.`
    : medido === 'seco' || medido === 'nose' ? 'No se ve lluvia en la próxima hora.' : 'Parece que va a seguir lloviendo.';

  if (medido === 'nose') {
    const est = bloques[0].est;
    const titulos = { seco: 'Parece que no llueve', gotitas: 'Parece que caen gotitas', lluvia: 'Parece que llueve', aguacero: 'Parece que hay aguacero' };
    pintarHeroe('aqui', est, titulos[est], donde, `${AQUI[est].consejo} Aquí no hay medidores cerca, así que esto es un pronóstico.`);
  }
}

// ---------- Lugares guardados ----------
function pintarLugares() {
  const ul = $('lugares');
  capaLugares.clearLayers();
  ul.innerHTML = '';
  for (const l of st.lugares) {
    const m = medirCerca(st.estaciones, l.punto);
    const est = m.conDato.length ? estadoDe(m.max?.valor ?? 0) : 'nose';
    const li = document.createElement('li');
    li.innerHTML = `<button class="chip" type="button" aria-pressed="${st.sel?.id === l.id}"><span class="punto ${est}" aria-hidden="true"></span>${esc(l.nombre)}<span class="sr">: ${CORTO[est]}</span></button><button class="chip-x" type="button" aria-label="Quitar ${esc(l.nombre)}">×</button>`;
    li.querySelector('.chip').onclick = () => { cambiarModo('aqui'); seleccionar({ ...l }); };
    li.querySelector('.chip-x').onclick = () => {
      st.lugares = st.lugares.filter(x => x.id !== l.id); guardarLugares();
      if (st.sel?.id === l.id) { delete st.sel.id; $('btnGuardar').hidden = false; }
      pintarLugares();
    };
    ul.appendChild(li);
    if (st.sel?.id !== l.id) {
      L.marker(l.punto, { icon: icono('marca-lugar', 18), title: l.nombre })
        .on('click', () => { cambiarModo('aqui'); seleccionar({ ...l }, { centrar: false }); })
        .addTo(capaLugares);
    }
  }
}
$('btnGuardar').onclick = () => {
  $('formGuardar').hidden = false; $('btnGuardar').hidden = true;
  $('nombreLugar').value = ''; $('nombreLugar').focus();
};
$('formGuardar').onsubmit = ev => {
  ev.preventDefault();
  const nombre = $('nombreLugar').value.trim();
  if (!nombre || !st.sel) return;
  const l = { id: String(Date.now()), nombre, punto: st.sel.punto };
  st.lugares.push(l); guardarLugares();
  seleccionar({ ...l }, { centrar: false });
};

// ---------- Ubicación ----------
function obtenerUbicacion() {
  return new Promise((ok, mal) => {
    if (!navigator.geolocation) return mal(new Error('Este navegador no comparte la ubicación.'));
    navigator.geolocation.getCurrentPosition(
      p => ok([+p.coords.latitude.toFixed(5), +p.coords.longitude.toFixed(5)]),
      () => mal(new Error('No pudimos saber dónde estás. Revisa el permiso de ubicación o escribe la dirección.')),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 });
  });
}
$('btnGps').onclick = async () => {
  $('btnGps').disabled = true; $('btnGps').textContent = 'Buscándote…';
  try {
    const punto = await obtenerUbicacion();
    seleccionar({ punto, nombre: nombrarPunto(st.estaciones, punto) });
  } catch (e) {
    pintarHeroe('aqui', 'nose', 'No te encontramos', '', e.message);
  } finally { $('btnGps').disabled = false; $('btnGps').textContent = '📍 Donde estoy'; }
};
mapa.on('click', ev => {
  const punto = [+ev.latlng.lat.toFixed(5), +ev.latlng.lng.toFixed(5)];
  const lugar = { punto, nombre: nombrarPunto(st.estaciones, punto) };
  if (modo === 'camino') {
    // En el camino, tocar el mapa elige el destino.
    st.camino.hasta = lugar; $('hasta').value = lugar.nombre;
    return;
  }
  seleccionar(lugar, { centrar: false });
});

// ---------- Buscador reutilizable ----------
function crearBuscador(input, lista, alElegir, { conUbicacion = false } = {}) {
  let items = [], activo = -1, temporizador = null, ultimo = '';
  const rapidos = () => [
    ...(conUbicacion ? [{ nombre: '📍 Donde estoy', gps: true }] : []),
    ...st.lugares.map(l => ({ nombre: `⭐ ${l.nombre}`, punto: l.punto, lugar: l })),
  ];
  function mostrar(arr, info) {
    items = arr; activo = -1;
    lista.innerHTML = arr.map((r, i) => `<li role="option" data-i="${i}">${esc(r.nombre)}${r.detalle ? `<small>${esc(r.detalle)}</small>` : ''}</li>`).join('')
      + (info ? `<li class="info">${esc(info)}</li>` : '');
    lista.hidden = !arr.length && !info;
  }
  function cerrar() { lista.hidden = true; }
  async function elegir(r) {
    cerrar();
    if (r.gps) {
      input.value = 'Buscándote…';
      try { const punto = await obtenerUbicacion(); input.value = 'Donde estoy'; alElegir({ punto, nombre: nombrarPunto(st.estaciones, punto), gps: true }); }
      catch (e) { input.value = ''; mostrar([], e.message); }
      return;
    }
    if (r.buscarDireccion) {
      mostrar([], 'Buscando la dirección…');
      try {
        const res = await buscar(r.buscarDireccion);
        if (!res.length) return mostrar([], 'No encontramos esa dirección. Prueba con un lugar cercano o toca el mapa.');
        return elegir(res[0]);
      } catch { return mostrar([], 'No pudimos buscar ahora. Intenta de nuevo.'); }
    }
    input.value = r.lugar ? r.lugar.nombre : r.nombre;
    alElegir(r.lugar ? { ...r.lugar } : { punto: r.punto, nombre: r.nombre, detalle: r.detalle, aproximado: r.aproximado });
  }
  input.addEventListener('focus', () => { if (!input.value.trim() || input.value === 'Donde estoy') mostrar(rapidos()); });
  input.addEventListener('input', () => {
    const t = input.value.trim();
    clearTimeout(temporizador);
    if (t.length < 3) return mostrar(rapidos());
    temporizador = setTimeout(async () => {
      ultimo = t;
      const dir = leerDireccion(t) ? [{ nombre: `Buscar la dirección "${t}"`, buscarDireccion: t }] : [];
      let sug = [];
      try { sug = await sugerir(t); } catch {}
      if (ultimo !== t) return;
      mostrar([...dir, ...sug], !dir.length && !sug.length ? 'Sin resultados. Prueba con un barrio, un centro comercial o una dirección como Calle 10 # 43-20.' : '');
    }, 350);
  });
  input.addEventListener('keydown', ev => {
    const lis = [...lista.querySelectorAll('li[role="option"]')];
    if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
      ev.preventDefault();
      if (!lis.length) return;
      activo = (activo + (ev.key === 'ArrowDown' ? 1 : -1) + lis.length) % lis.length;
      lis.forEach((li, i) => li.setAttribute('aria-selected', i === activo));
    } else if (ev.key === 'Enter') {
      ev.preventDefault();
      if (activo >= 0) elegir(items[activo]);
      else if (items.length) elegir(items[0]);
      else if (input.value.trim().length >= 3) elegir({ buscarDireccion: input.value.trim() });
    } else if (ev.key === 'Escape') cerrar();
  });
  lista.addEventListener('mousedown', ev => ev.preventDefault()); // que no se cierre antes del clic
  lista.addEventListener('click', ev => {
    const li = ev.target.closest('li[role="option"]');
    if (li) elegir(items[+li.dataset.i]);
  });
  input.addEventListener('blur', () => setTimeout(cerrar, 150));
}

crearBuscador($('q'), $('sugQ'), lugar => seleccionar(lugar));
crearBuscador($('desde'), $('sugDesde'), lugar => { st.camino.desde = lugar; }, { conUbicacion: true });
crearBuscador($('hasta'), $('sugHasta'), lugar => { st.camino.hasta = lugar; }, { conUbicacion: true });

// ---------- ¿Me llueve en el camino? ----------
function ponerDesdePorDefecto() {
  const casa = st.lugares[0];
  if (casa) { st.camino.desde = { ...casa }; $('desde').value = casa.nombre; }
  else { st.camino.desde = { gps: true }; $('desde').value = 'Donde estoy'; }
}
const medioElegido = () => document.querySelector('input[name="medio"]:checked').value;

$('formCamino').onsubmit = async ev => {
  ev.preventDefault();
  const btn = $('btnRevisar');
  btn.disabled = true; btn.textContent = 'Revisando el camino…';
  pintarHeroe('camino', 'cargando', 'Mirando el cielo…', '', '');
  try {
    let { desde, hasta } = st.camino;
    if (!desde || desde.gps) {
      const punto = await obtenerUbicacion();
      desde = { punto, nombre: nombrarPunto(st.estaciones, punto) };
    }
    if (!hasta && $('hasta').value.trim().length >= 3) {
      const res = await buscar($('hasta').value.trim());
      if (res[0]) { hasta = res[0]; $('hasta').value = hasta.nombre; }
    }
    if (!hasta) throw new Error('Escribe a dónde vas y elige una opción de la lista, o toca el mapa.');
    if (hasta.gps) hasta = { punto: await obtenerUbicacion(), nombre: 'donde estás' };
    if (distKm(desde.punto, hasta.punto) < 0.2) throw new Error('El origen y el destino están en el mismo lugar.');

    const ruta = await obtenerRuta(desde.punto, hasta.punto);
    const prep = await prepararCamino(ruta);
    const medio = medioElegido();
    const ahora = new Date();
    const opciones = [0, 15, 30, 60].map(salidaMin => ({ salidaMin, ...evaluarCamino({ prep, ruta, medio, estaciones: st.estaciones, salidaMin, ahora }) }));
    st.camino.resultado = { desde, hasta, ruta, medio, opciones, elegida: 0, sinPronostico: !prep.series };
    mostrarCamino();
    dibujarCamino({ ajustar: true });
  } catch (e) {
    pintarHeroe('camino', 'nose', 'No pudimos revisar', '', e.message);
    $('cuandoSalir').hidden = true;
  } finally {
    document.activeElement?.blur();
    document.querySelector('.panel').scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    btn.disabled = false; btn.textContent = 'Revisar mi camino';
  }
};

function mostrarCamino() {
  const r = st.camino.resultado;
  const o = r.opciones[r.elegida];
  const medio = MEDIOS[r.medio].nombre.toLowerCase();
  const viaje = `${duracion(o.viajeMin)} en ${medio}, llegas a las ${horaCO(o.llegada)}`;
  const mejor = r.opciones.find(x => x.estado === 'seco');
  let titulo, donde, consejo = consejoCamino(r.medio, o.estado);

  if (o.estado === 'seco') {
    titulo = 'Llegas seco';
    donde = viaje;
  } else if (o.estado === 'nose') {
    titulo = 'No sabemos';
    donde = viaje;
  } else {
    const p = o.primeraLluvia;
    titulo = { gotitas: 'Unas gotitas en el camino', lluvia: 'Te coge la lluvia', aguacero: '¡Te coge el aguacero!' }[o.estado];
    donde = `Por ${p.nombre}, ${p.minHastaAhi < 2 ? 'apenas salgas' : `a los ${Math.round(p.minHastaAhi - o.salidaMin)} min de salir`}`;
    if (mejor && mejor.salidaMin !== o.salidaMin) consejo += ` Si sales ${mejor.salidaMin ? `en ${mejor.salidaMin} minutos` : 'ya'}, llegas seco.`;
  }
  pintarHeroe('camino', o.estado, titulo, donde, consejo);

  $('cuandoSalir').hidden = false;
  $('salidas').innerHTML = r.opciones.map((x, i) => `
    <button type="button" class="salida${mejor && x === mejor && r.opciones[0].estado !== 'seco' ? ' mejor' : ''}" aria-pressed="${i === r.elegida}" data-i="${i}">
      <small>${x.salidaMin ? `En ${x.salidaMin} min` : 'Ahora'}</small>
      ${stormcitoMini(x.estado)}
      <strong>${CORTO[x.estado]}</strong>
      <small>llegas ${horaCO(x.llegada)}</small>
    </button>`).join('');
  $('salidas').querySelectorAll('.salida').forEach(b => b.onclick = () => {
    r.elegida = +b.dataset.i; mostrarCamino(); dibujarCamino();
  });
  const notas = [`${r.ruta.km.toFixed(1)} km desde ${r.desde.nombre} hasta ${r.hasta.nombre}.`];
  if (r.ruta.recta) notas.push('No pudimos trazar las calles exactas, así que revisamos la línea recta.');
  if (r.sinPronostico) notas.push('No pudimos traer el pronóstico: solo vemos lo que está lloviendo ahora.');
  if (r.hasta.aproximado || r.desde.aproximado) notas.push('La dirección quedó ubicada en el cruce de sus calles; puede variar una cuadra.');
  $('resumenRuta').textContent = notas.join(' ');
}

function dibujarCamino({ ajustar = false } = {}) {
  capaCamino.clearLayers();
  const r = st.camino.resultado;
  if (!r || modo !== 'camino') return;
  const o = r.opciones[r.elegida];
  const colores = { seco: css('--seco'), gotitas: css('--gotitas'), lluvia: css('--lluvia'), aguacero: css('--aguacero'), nose: css('--sin-dato') };
  // Asigna a cada punto de la ruta el tramo de muestra más cercano en distancia recorrida.
  const c = r.ruta.coords, acum = [0];
  for (let i = 1; i < c.length; i++) acum.push(acum[i - 1] + distKm(c[i - 1], c[i]));
  const total = acum.at(-1) || 1, n = o.tramos.length;
  let actual = null, linea = [];
  const cerrar = () => { if (linea.length > 1) L.polyline(linea, { pane: 'camino', color: colores[actual], weight: 7, opacity: .95, lineCap: 'round' }).addTo(capaCamino); };
  L.polyline(c, { pane: 'camino', color: oscuro ? '#0E1418' : '#fff', weight: 11, opacity: .9 }).addTo(capaCamino);
  c.forEach((p, i) => {
    const est = o.tramos[Math.min(n - 1, Math.round((acum[i] / total) * (n - 1)))].estado;
    if (est !== actual) { if (linea.length) { linea.push(p); cerrar(); } actual = est; linea = [p]; }
    else linea.push(p);
  });
  cerrar();
  L.marker(c[0], { icon: icono('marca-lugar', 18), title: 'Salida' }).addTo(capaCamino);
  L.marker(c.at(-1), { icon: icono('marca-fin'), title: 'Llegada' }).addTo(capaCamino);
  if (ajustar) {
    const ancho = innerWidth >= 900;
    mapa.fitBounds(L.latLngBounds(c), { paddingTopLeft: [30, 30], paddingBottomRight: ancho ? [30, 30] : [30, innerHeight * 0.6] });
  }
}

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
    $('estadoRadar').textContent = 'El radar de SIATA no ha publicado imágenes en las últimas 3 horas. Prueba las nubes desde el espacio.';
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
  $('radarHora').textContent = horaCO(f.fecha) + (ultimo ? ` (hace ${min} min)` : '');
  const viejo = ultimo && min > RADAR_VIEJO_MIN;
  $('estadoRadar').textContent = viejo ? `La última imagen es de hace ${min} minutos; puede que ya haya cambiado.` : 'Muestra dónde hay nubes con lluvia. Se actualiza cada 5 minutos.';
  $('estadoRadar').className = viejo ? 'aviso' : '';
}
$('btnPlay').onclick = () => {
  const b = $('btnPlay');
  if (st.animando) { clearInterval(st.animando); st.animando = null; b.textContent = '▶'; return; }
  if (st.frames.length < 2) return;
  b.textContent = '❚❚';
  st.animando = setInterval(() => mostrarFrame((st.frameIdx + 1) % st.frames.length), 450);
};
$('slider').oninput = ev => mostrarFrame(+ev.target.value);
$('verRadar').onchange = ev => {
  $('lineaRadar').hidden = !ev.target.checked || !st.frames.length;
  if (ev.target.checked) mostrarFrame(st.frameIdx);
  else if (capaRadar) { mapa.removeLayer(capaRadar); capaRadar = null; }
};

// ---------- Satélite (NASA GIBS) ----------
function horaSatelite(atrasMin) {
  const t = new Date(Date.now() - atrasMin * 60000);
  t.setUTCMinutes(Math.floor(t.getUTCMinutes() / 10) * 10, 0, 0);
  return t;
}
function activarSatelite() {
  if (capaSat) return;
  let atras = 30, errores = 0;
  const url = () => FUENTES.satelite.replace('{t}', horaSatelite(atras).toISOString().slice(0, 19) + 'Z');
  const texto = () => { $('estadoSatelite').textContent = `Las zonas de color son nubes altas y frías, donde suele haber tormenta. Foto de las ${horaCO(horaSatelite(atras))}`; };
  capaSat = L.tileLayer(url(), { pane: 'satelite', opacity: .45, maxNativeZoom: 6, maxZoom: 18, attribution: 'Satélite GOES: NASA GIBS' })
    .on('tileerror', () => {
      if (++errores < 3 || atras >= 90) return;
      errores = 0; atras += 10; capaSat.setUrl(url()); texto();
    })
    .addTo(mapa);
  texto();
}
$('verSatelite').onchange = ev => {
  if (ev.target.checked) activarSatelite();
  else if (capaSat) { mapa.removeLayer(capaSat); capaSat = null; }
};
$('verCalor').onchange = pintarCalor;
$('verEstaciones').onchange = ev => ev.target.checked ? capaEstaciones.addTo(mapa) : mapa.removeLayer(capaEstaciones);

// ---------- Arranque ----------
if (DEMO) $('avisoDemo').hidden = false;
precargarStormcito();
pintarHeroe('aqui', 'cargando', AQUI.cargando.titulo, '', '');
pintarHeroe('camino', 'donde', '¿Para dónde vas?', '', 'Pon de dónde sales y a dónde vas. Te decimos si te coge el agua.');

(async function iniciar() {
  await refrescarPluvios();
  if (st.lugares.length) seleccionar({ ...st.lugares[0] });
  else pintarHeroe('aqui', 'donde', AQUI.donde.titulo, '', AQUI.donde.consejo);
  refrescarRadar();
  setInterval(() => { refrescarPluvios(); if (!st.animando) refrescarRadar(); }, REFRESCO_MS);
})();

// Instalar como app y funcionar sin conexión (ver sw.js).
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
