# ¿Llueve?

Mapa para saber si está lloviendo donde estás o a donde vas en el Valle de Aburrá.

App: https://elgundampa.github.io/lluvia/

## Fuentes de datos

| Fuente | Qué da | Depende de SIATA |
|---|---|---|
| Pluviómetros SIATA (`Pluviometrica.json`) | Lluvia medida en unas 228 estaciones | Sí |
| Radar SIATA (`getRadarImages1.php`) | Imágenes de radar cada 5 min, últimas 3 h | Sí |
| Open-Meteo | Pronóstico por modelo de la próxima hora, en bloques de 15 min | No |
| NASA GIBS, GOES-East banda 13 | Satélite infrarrojo cada 10 min (nubes de tormenta) | No |

Ninguno de los endpoints de SIATA es una API oficial documentada; pueden cambiar sin aviso.

## Estructura

- `index.html`: estructura de la página
- `css/estilos.css`: colores, tipografía y layout (mapa a pantalla completa, panel abajo en el celular y a la derecha en escritorio)
- `js/config.js`: URLs de las fuentes y constantes
- `js/datos.js`: lectura de datos y cálculos (distancias, estaciones cercanas)
- `js/calor.js`: mapa de calor interpolado entre pluviómetros
- `js/app.js`: mapa, veredicto, lugares guardados y capas

## Parámetros útiles

- `?demo`: lluvia inventada para ver cómo se ve el mapa con aguaceros
- `?fecha=2026-11-14T06:00`: ver el radar en un momento pasado (hora de Colombia)

## Probar en local

```bash
python -m http.server 8766
```
