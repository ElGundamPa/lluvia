# ¿Llueve?

¿Está lloviendo en tu casa? ¿Te va a coger el agua en el camino? Respuesta clara para el Valle de Aburrá.

App: https://elgundampa.github.io/lluvia/ (se puede instalar en el celular desde el menú del navegador: "Agregar a pantalla de inicio").

Por qué está hecha así: [docs/por-que-la-gente-usa-apps-de-lluvia.md](docs/por-que-la-gente-usa-apps-de-lluvia.md)

## Se sostiene sola

- **Sin servidor y sin costos:** es una página estática en GitHub Pages. Todas las fuentes son gratuitas, sin clave y aceptan pedidos directos desde el navegador.
- **Sin depender de una sola fuente:** si SIATA se cae, la app sigue con el pronóstico; si no hay internet, muestra lo último que guardó.
- **Instalable y funciona sin conexión** gracias a `sw.js` y `manifest.webmanifest`.
- **Se vigila sola:** `.github/workflows/revisar-fuentes.yml` prueba todas las fuentes cada día a las 7 a. m. Si una indispensable falla, GitHub manda un correo y abre un aviso (issue) en el repositorio.
  - GitHub pausa las tareas programadas de repositorios públicos sin cambios durante 60 días. Antes avisa por correo, y se reactiva con un clic en la pestaña Actions.

## Fuentes de datos

| Fuente | Para qué | Si falla |
|---|---|---|
| Medidores de lluvia SIATA (`Pluviometrica.json`) | Lo que está lloviendo ahora | Se usa lo último guardado y el pronóstico |
| Radar SIATA (`getRadarImages1.php`) | Mapa de nubes con lluvia, últimas 3 h | Se oculta; queda el satélite |
| Open-Meteo | Pronóstico cada 15 min para cualquier punto | Solo se muestra lo que miden los medidores |
| NASA GIBS, GOES-East banda 13 | Nubes de tormenta vistas desde el espacio | Se busca la foto anterior |
| Photon y Nominatim (OpenStreetMap) | Buscar lugares y direcciones | Se puede tocar el mapa |
| OSRM (servidor público) | Trazar el camino | Se revisa la línea recta |

Ninguno de los endpoints de SIATA es una API oficial documentada; pueden cambiar sin aviso (por eso existe la revisión diaria).

Otras fuentes evaluadas y descartadas:
- **Radares del IDEAM en AWS** (`s3-radaresideam`): datos crudos, con un día de retraso y sin radar en Medellín.
- **RainViewer**: no tiene cobertura de radar en Colombia.
- **IDEAM DHIME y datos.gov.co**: sin servicio en tiempo real.

## Direcciones colombianas

OpenStreetMap no tiene los números de las casas. Una dirección como "Calle 51 Sur # 48-57" se ubica en el cruce de la Calle 51 Sur con la Carrera 48, así que puede quedar a una cuadra. Si no se encuentra el cruce, la app lo dice en vez de adivinar.

## Estructura

- `index.html`, `css/estilos.css`: página y estilos
- `js/config.js`: fuentes y constantes
- `js/datos.js`: lectura de datos con tiempo máximo de espera y copia guardada
- `js/buscar.js`: búsqueda de lugares y direcciones
- `js/ruta.js`: "¿Me llueve en el camino?"
- `js/textos.js`: todo lo que dice la app
- `js/personaje.js`: el sol y la nube con cara
- `js/calor.js`: manchas de lluvia entre medidores
- `js/app.js`: une todo
- `sw.js`, `manifest.webmanifest`, `icono*`: app instalable
- `scripts/revisar-fuentes.mjs`: revisión de fuentes (`node scripts/revisar-fuentes.mjs`)

## Parámetros

- `?demo`: lluvia inventada para ver la app con aguaceros
- `?fecha=2026-11-14T06:00`: radar de un momento pasado (hora de Colombia)

## Probar en local

```bash
python -m http.server 8766
```
