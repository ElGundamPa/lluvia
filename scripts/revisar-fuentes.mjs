// Revisa que cada fuente de datos de la app siga respondiendo.
// Lo ejecuta GitHub Actions todos los días (.github/workflows/revisar-fuentes.yml).
// Sale con código 1 si una fuente indispensable falla, para que GitHub avise por correo.
// Uso local: node scripts/revisar-fuentes.mjs

const ahora = new Date();
const resultados = [];

async function revisar(nombre, indispensable, prueba) {
  try {
    const detalle = await prueba();
    resultados.push({ nombre, ok: true, indispensable, detalle });
  } catch (e) {
    resultados.push({ nombre, ok: false, indispensable, detalle: e.message });
  }
}
async function pedir(url) {
  const r = await fetch(url, { signal: AbortSignal.timeout(20000), headers: { 'User-Agent': 'llueve-app-revision/1.0' } });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r;
}

await revisar('Medidores de lluvia SIATA', true, async () => {
  const r = await pedir('https://siata.gov.co/data/siata_app/Pluviometrica.json');
  const j = await r.json();
  const n = j.estaciones?.length ?? 0;
  if (n < 50) throw new Error(`Solo ${n} estaciones; ¿cambió el formato?`);
  const conDato = j.estaciones.filter(e => typeof e.valor === 'number' && e.valor >= 0).length;
  const lm = r.headers.get('last-modified');
  const min = lm ? Math.round((ahora - new Date(lm)) / 60000) : null;
  if (min != null && min > 120) throw new Error(`Sin actualizar desde hace ${min} minutos`);
  return `${n} estaciones, ${conDato} con dato, actualizado hace ${min ?? '?'} min`;
});

await revisar('Radar SIATA', false, async () => {
  const t = Math.round(ahora.getTime() / 1000);
  const j = await (await pedir(`https://siata.gov.co/newpage/widget-animacion_radar-getRadarImages1.php?elevation=10&date=${t}&interval=3&nowcasting=false`)).json();
  const n = (j.nameImages || []).length;
  if (!n) throw new Error('Sin imágenes en las últimas 3 horas (el radar puede estar apagado)');
  return `${n} imágenes en las últimas 3 horas`;
});

await revisar('Pronóstico Open-Meteo', true, async () => {
  const j = await (await pedir('https://api.open-meteo.com/v1/forecast?latitude=6.25&longitude=-75.57&minutely_15=precipitation&forecast_minutely_15=4')).json();
  if (!j.minutely_15?.precipitation?.length) throw new Error('Respuesta sin datos de 15 minutos');
  return 'responde con bloques de 15 minutos';
});

await revisar('Satélite NASA GIBS', false, async () => {
  const d = new Date(ahora.getTime() - 40 * 60000);
  d.setUTCMinutes(Math.floor(d.getUTCMinutes() / 10) * 10, 0, 0);
  const iso = d.toISOString().slice(0, 19) + 'Z';
  const r = await pedir(`https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/GOES-East_ABI_Band13_Clean_Infrared/default/${iso}/GoogleMapsCompatible_Level6/6/30/18.png`);
  if (!(r.headers.get('content-type') || '').includes('image')) throw new Error('No devolvió una imagen');
  return `imagen de ${iso}`;
});

await revisar('Buscador de lugares (Photon)', true, async () => {
  const j = await (await pedir('https://photon.komoot.io/api/?q=parque%20de%20bello&bbox=-75.75,6.0,-75.3,6.5&limit=1')).json();
  if (!j.features?.length) throw new Error('Sin resultados para "parque de bello"');
  return 'encuentra "parque de bello"';
});

await revisar('Rutas (OSRM)', false, async () => {
  const j = await (await pedir('https://router.project-osrm.org/route/v1/driving/-75.616,6.151;-75.556,6.337?overview=false')).json();
  if (j.code !== 'Ok') throw new Error(`Respuesta ${j.code}`);
  return `Sabaneta → Bello: ${(j.routes[0].distance / 1000).toFixed(1)} km`;
});

const lineas = resultados.map(r => `- ${r.ok ? '✅' : r.indispensable ? '❌' : '⚠️'} **${r.nombre}**: ${r.detalle}`);
const informe = `Revisión del ${ahora.toISOString()}\n\n${lineas.join('\n')}\n`;
console.log(informe);
if (process.env.GITHUB_STEP_SUMMARY) {
  const { appendFileSync } = await import('node:fs');
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, `## Fuentes de ¿Llueve?\n\n${informe}`);
  appendFileSync('informe.md', informe);
}
process.exit(resultados.some(r => !r.ok && r.indispensable) ? 1 : 0);
