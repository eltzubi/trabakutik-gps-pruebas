# Cómo resuelven los avisos otros navegadores (estudio, 14 de diciembre de 2026)

**Qué es esto.** El autor preguntó si se podía sacar «información sobre el giro y cómo habría que hacer» de otro
navegador. iGO no vale: es un programa cerrado (NNG), su lógica está compilada y lo que circula en foros como
igomania es en buena parte software y mapas sin licencia. Aquí se estudia **código abierto**, leído en el fichero y
no de memoria, para traer **ideas**, nunca código: OsmAnd es GPLv3, y copiar su código obligaría a que Trabakutik
fuera GPLv3. Cada idea de abajo, si se quiere, entra por el camino de siempre: primero
`docs/especificacion-avisos.md`, se mide en las rutas, cruce revisado si hace falta y batería en verde.

**Fuente:** OsmAnd, github.com/osmandapp/OsmAnd, commit `6c316ad` (14 dic 2026). Ficheros leídos:
`OsmAnd/src/net/osmand/plus/routing/data/AnnounceTimeDistances.java` (cuándo se habla),
`OsmAnd/src/net/osmand/plus/routing/VoiceRouter.java` (qué se dice y cómo se encadena),
`OsmAnd-java/src/main/java/net/osmand/router/RouteResultPreparation.java` y `RouteSegmentResult.java`
(qué es un giro). Pendiente, sin leer todavía: OSRM, Valhalla y GraphHopper.

## 1. Cuándo se habla: OsmAnd también piensa en segundos
Es la misma idea que la regla del autor «ningún aviso en metros fijos», y la confirma.

| Aviso | OsmAnd | Trabakutik (servicio nativo, `TrackingService.java`) |
|---|---|---|
| Lejano | «prepárate» a 115 s (a pie no lo dice) | — |
| Voz principal | «en X m gira» a 22 s, válido hasta 15 s | `avisoVoz`: entrada + 18 s (suelo 20 m, techo 360 m) |
| Pitido / corto | — | `avisoLargo` 9 s, `avisoCorto` 6 s |
| «Ahora» | `min(√(km/h), 8)` s: 6,7 s en coche, 3,2 s en bici; **nunca a menos de 12 m** (`POSITIONING_TOLERANCE`, el error del GPS) | `avisoYa`: entrada + 4 s, suelo 5 m |
| Llegada | 5 s, nunca a menos de 12 m | `AvisoLlegada.FALTA_M`: 25 m fijos |

Dos diferencias que valen la pena:
- **La distancia solo crece con la velocidad, nunca encoge por debajo de la del perfil**:
  `max(dist, velocidad/velocidadPerfil × dist)`. Trabakutik ya hace algo equivalente con sus suelos.
- **El «ahora» de OsmAnd nunca baja de 12 m, por el error del GPS.** El de Trabakutik baja a 5 m.
  *Sin medir*: con 25-35 m de precisión bajo arbolado (medido en este repositorio), un «ahora» a 5 m puede
  sonar pasado el cruce. Se comprobaría con `test-native-turns.py --replay` a 4 km/h con ruido de GPS.

## 2. El giro pegado al final: OsmAnd lo junta con la llegada, no lo borra
`VoiceRouter.java` (líneas 473-487): si después del giro el destino cae dentro de la distancia del aviso de
voz, dice **«gira a la izquierda y llegarás al destino»** en una sola frase.

En Trabakutik, **medido hoy en las 82 rutas: en 20 de ellas el último giro de la ida está a 25 m o menos del
final**, dentro del radio en el que salta «Has llegado al final de la ruta», y en 8 más está entre 25 y 40 m.
O sea, el giro y la llegada suenan a la vez o casi. El 14 de diciembre el autor marcó uno (Asta–Barandiku, km
15,00: «aquí debería marcar fin de la ruta, no gira a la izquierda») y se quitó con una corrección por ruta.
Él eligió corregirlas **una a una** de momento.

Dos salidas posibles si un día se quiere una regla, y ninguna está decidida:
1. La de OsmAnd: **una frase** («gira a la izquierda y llegas al final»). Sirve si el giro es de verdad.
2. Callar el giro dentro del radio de llegada. Sirve si el giro es ruido de los últimos metros (la entrada a
   casa, como en Asta). Se medirían caso a caso los 20, porque las dos cosas pasan.

## 3. Qué es un giro
- **45° para que sea «gira»** (`TURN_DEGREE_MIN`). Trabakutik es más fino: con ramas de OSM, un cambio de
  vía desde **25°** ya es «gira» (`CRUCE_RECTO`) y por debajo, si hay otra rama más recta, «sigue por la
  derecha/izquierda»; los 45° (`CRUCE_GIRO`) solo cuentan con un fichero de cruces antiguo sin ramas.
  OsmAnd los «ligeramente» por debajo de 45° solo los dice con carriles; su propio comentario dice que en
  otro caso «causa muchos falsos positivos». Para caminos de monte sin carriles, eso querría decir callar
  donde Trabakutik dice «sigue por la izquierda»: **no se trae**, porque esos avisos los ha pedido el autor.
- **El rumbo se mide en 10 m sobre el mapa, y en 50 m donde la ruta va por un tramo que no está en el mapa**
  (`DIST_BEARING_DETECT_UNMATCHED`, para cuando sigue un GPX fuera de OSM). Trabakutik mide en 12 m (`VENTANA`)
  y, en algunos casos, si no llega, en 30 m. Es justo el hueco de la sección 7 de la especificación (caminos que no están en OSM).
  **Idea a medir, no a copiar:** una ventana de 50 m *solo fuera de OSM*. La especificación ya probó dos
  reglas globales para ese caso y metían un aviso cada 5-11 km; habría que ver si esta mete menos.
- **No se dice «mantente» por un camino menor que se une** (`highwaySpeakPriority`): una pista, un sendero o
  un camino de servicio que sale de una carretera no se anuncia. Trabakutik ya lo cubre a su manera con
  «sigues por el mismo camino» y «sigue la carretera» (`decideCruce`, `08-cruces.js`).
- **Zigzags**: si el nodo cae a menos de media ventana del final de un tramo, se toma el rumbo del otro lado.
  Trabakutik tiene sus equivalentes (`nudosDe`, `garabatosDe`).

## 4. Lo que NO se trae
- Ningún fichero ni trozo de código de OsmAnd (GPLv3).
- Los umbrales de coche y autopista (carriles, 120 km/h, avisos a 3 km): el autor anda, va en bici y en coche
  por carreteras pequeñas.

## 5. Tres motores de verdad siguiendo las 86 rutas (27 dic 2026)

El autor: «¿no hay forma de sacar de algún navegador de verdad indicaciones sin errores ni pérdida? Investiga a fondo».
Se hicieron pasar las 86 rutas publicadas, en los dos sentidos (3.821 km), por **BRouter 1.7.11** (`mtb` y
`hiking-mountain`, con un punto de paso cada 200 m), **GraphHopper** (ajuste de trazas, a pie) y **Valhalla 3.9.1**
(`trace_route`, `pedestrian`). En GitHub Actions, en la rama temporal `prueba-motores`; no va en la app.

Juzgados en 91 sitios donde el autor ya dijo qué debía pasar (marcas ✋ y cruces revisados):

| | avisa donde debía | calla donde debía | total |
|---|---|---|---|
| BRouter | 26 de 55 | 17 de 36 | 43 de 91 |
| GraphHopper | 26 de 55 | 20 de 36 | 46 de 91 |
| Valhalla | 17 de 55 | 23 de 36 | 40 de 91 |
| Trabakutik, con las correcciones | 53 de 55 | 32 de 36 | 85 de 91 |

**Ojo con esa tabla: no es neutral.** Los 91 sitios salen de fallos nuestros ya corregidos, así que la última fila sale
favorecida. Lo que sí dice es que ninguno de los tres se puede poner en lugar del nuestro. Y en 26 de los 55 sitios donde
había que avisar no acierta **ninguno**.

**Para lo que sí sirven: segunda opinión.** Donde los tres avisan al mismo lado y nosotros nada en 70 m, y el trazado gira
25° o más a ese lado, salen **92 sitios**: en 39 la ruta sigue su misma vía según el mapa (se calla a propósito), en 38
cambia de vía, en 9 no hay nodo y en 6 las ramas no cuadran. Son candidatos, no fallos: hay que mirarlos.

**El primero ya era un fallo de verdad: Donagarai.** Ver `decisiones.md`.

## 6. Cómo lo hace Garmin, y el mapa oficial (27 dic 2026)

El autor pidió algo «como Garmin». No se ha probado un Garmin de verdad; esto sale de sus manuales y foros.
- **Indicaciones de giro**: el aparato recorre el trazado y lo casa con los caminos de su mapa. Es lo mismo que los tres
  motores del §5, y sus usuarios cuentan el mismo fallo que el km 1,89 de Mendibil: si el principal se va y tu trazado sigue
  recto, no dice nada.
- **Puntos del recorrido** (izquierda, derecha, horquilla…): van puestos en el fichero y no dependen del mapa. Aquí son
  `avisos-manuales.json`.
- **ForkSight**: enseña los ramales de cada cruce al pararte, solo en senderos de Trailforks.

**¿Una regla de «horquilla vista al llegar»?** Probada con los nodos del mapa en 91 sitios juzgados: seis variantes, de 36 a
38 aciertos. Ninguna mejora. Ni avisando en todos los cruces del mapa se pasa de 24 de los 55 donde había que avisar.

**El mapa oficial.** `cruces-zona-btb.json` tiene los mismos 26.957 nodos que el de la web: el de la Diputación añadía ramas
a nodos que ya estaban, ningún cruce nuevo. La IGR-RT 2026 del IGN (34.593 tramos en la zona, CC BY 4.0) trae unos 600
ramales de nuestras rutas que OSM no tiene, y uno es el del km 5,22. Explica **uno** de los 55 sitios: no es la solución de
todo, es una capa más.
