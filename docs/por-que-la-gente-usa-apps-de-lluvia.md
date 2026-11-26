# ¿Por qué la gente abre una app de lluvia?

Análisis que guía el diseño de ¿Llueve?

## La idea central

Nadie abre una app de lluvia porque le interesen los milímetros. La abre porque **tiene que decidir algo en los próximos minutos** y el cielo no le da una respuesta clara. La app vale lo que vale esa decisión.

Los estudios y los datos de uso apuntan en la misma dirección:

- **La duda dispara el uso, no el mal tiempo.** RainViewer reporta que las consultas suben cuando el clima está por cambiar, no cuando ya hace calor o ya llueve. Ojo: es un análisis de la misma empresa sobre sus datos, no un estudio independiente.
- **La pregunta que más se hace es "¿va a llover aquí en los próximos minutos, y qué tan fuerte?"**, según The Weather Company, que vende pronósticos minuto a minuto. También es una fuente interesada.
- **La gente lee mal los porcentajes.** Un "30 % de probabilidad" se entiende como "llueve en el 30 % del área" o "va a ser poquito" (Which?, y un estudio publicado en *Meteorological Applications* y alojado por la NOAA). Las apps que muestran números sin explicarlos generan falsas expectativas y desconfianza.
- **Se prefieren apps simples.** Una encuesta de 2017 (Bryant, Wilde y Smart) encontró que a los usuarios les interesan las apps de clima sencillas y fáciles de instalar.
- **Mirar el radar se vuelve parte de la rutina.** El estudio sobre Buienradar (la app de lluvia más usada en Países Bajos) describe cómo la gente integra el mapa de lluvia a sus decisiones diarias.

## Las decisiones reales (lo que la persona quiere resolver)

| Momento | Pregunta en la cabeza | Lo que la app debe responder |
|---|---|---|
| Antes de salir | ¿Salgo ya o espero? | "Si sales en 30 minutos, llegas seco." |
| Antes de salir | ¿Llevo sombrilla, chaqueta o impermeable? | Un consejo concreto, no un número. |
| Antes de salir | ¿Me voy en moto, bici, bus o pido carro? | Un consejo según cómo se mueve. |
| En la calle | ¿Me escampo o sigo? | "Escampa pronto" o "va a seguir lloviendo". |
| Fuera de casa | ¿Está lloviendo en mi casa? (la ropa, las mascotas, la familia) | El estado de "Casa" de un vistazo. |
| Siempre | ¿Es peligroso? | Lenguaje claro para el aguacero y aviso de vías que se inundan. |

## Lo que hace especial al Valle de Aburrá

- **Aguaceros de tarde**, cortos e intensos, que inundan deprimidos y vías en minutos. Así lo reportan medios locales como El Colombiano, Minuto30 y Publimetro.
- **Muchísima gente en moto.** Para ellos un aguacero no es incomodidad sino riesgo: piso resbaloso, charcos hondos, poca visibilidad. Las noticias muestran motociclistas resguardándose debajo de los puentes.
- **Llueve en un barrio y en el de al lado no.** Por eso importa lo que pasa en **mi** punto y en **mi** camino, no el pronóstico de "Medellín".
- **SIATA ya mide todo esto**, pero sus herramientas están pensadas para técnicos: capas, dBZ, pluviómetros, milímetros.

## Qué frustra de las apps actuales

1. **Jerga:** pluviómetro, reflectividad, dBZ, mm/h, probabilidad de precipitación.
2. **Datos sin conclusión:** muestran un mapa y que la persona saque sus cuentas.
3. **Pronósticos de ciudad entera** para un fenómeno que es de barrio.
4. **No hablan del camino:** sales seco y te mojas a mitad de ruta.
5. **No dicen qué tan seguros están**, y la gente deja de confiar en ellas cuando fallan.

## Cómo responde ¿Llueve? a cada cosa

| Hallazgo | Decisión de diseño |
|---|---|
| La gente viene a decidir | Lo primero es un veredicto y un consejo: "Está lloviendo. Llévate la sombrilla." |
| Jerga | Cero tecnicismos en lo principal: "medidores de lluvia", "gotitas", "aguacero". Los milímetros quedan escondidos para quien los quiera ver. |
| Es de barrio | Se mide alrededor de tu punto (2 km), no de la ciudad. |
| El camino importa | "¿Me llueve en el camino?" revisa cada tramo justo a la hora en que vas a pasar por ahí. |
| ¿Salgo ya o espero? | Compara salir ahora, en 15, 30 y 60 minutos, y marca la mejor opción. |
| Moto, bici, a pie | El consejo cambia según cómo te mueves. |
| Confianza | Se dice de dónde sale cada cosa y qué tan segura es: "Esto es un pronóstico, no es seguro". |
| Lugares que importan | "Mis lugares" (Casa, Trabajo, la casa de la mamá) con su estado de un vistazo. |
| Simple y divertida | Un personaje (sol o nube) cambia de cara con el clima. La letra del veredicto se estira con el sol y se aprieta con el aguacero. |

## Fuentes

- [The real trigger for weather app usage isn't heat, it's uncertainty (HackerNoon)](https://hackernoon.com/the-real-trigger-for-weather-app-usage-isnt-heat-its-uncertainty)
- [That's not what my app says: Perceptions of accuracy, consistency, and trust in weather apps (NOAA)](https://repository.library.noaa.gov/view/noaa/61161)
- [What a rain cloud really means on weather apps (Which?)](https://www.which.co.uk/news/article/weather-apps-which-are-most-accurate-aL43y6N3kuUN)
- [Rain radar: engaging weather data visualizations as part of everyday routines (Masson y van Es)](https://www.taylorfrancis.com/chapters/oa-edit/10.5117/9789463722902_CH05/rain-radar-engaging-weather-data-visualizations-part-everyday-routines-eef-masson-karin-van-es)
- [Minute-by-minute forecasting (The Weather Company)](https://www.weathercompany.com/blog/minute-by-minute-forecasting/)
- [Why weather apps are the first thing we check in the morning (RainViewer)](https://rainviewer.com/blog/why-weather-apps-are-the-first-thing-we-check-in-the-morning.html)
- [Granizada en Medellín (Publimetro, 9 de octubre de 2026)](https://www.publimetro.co/medellin/2026/10/09/impresionante-granizada-en-medellin-fuertes-vientos-y-el-aguacero-provocaron-emergencias-este-viernes/)
- [Aguacero en Medellín provocó el cierre de dos deprimidos (El Colombiano)](https://www.elcolombiano.com/medellin/aguacero-en-medellin-provoco-el-cierre-de-dos-deprimidos-DL24851525)
