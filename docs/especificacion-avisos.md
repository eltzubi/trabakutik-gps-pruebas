# Especificación de los avisos de la navegación (cerrada el 3 de diciembre de 2026)

**Lo que es esto.** El autor pidió «una conjetura cerrada que funcione» para giros, rotondas, ramales y
grados, porque «llevamos un mes arreglando y rompiendo». Esto es lo que el código hace HOY, con los
umbrales leídos de `src/js/08-cruces.js` y `NavigationMetrics.java` (no de memoria), y lo que se
comprueba solo sobre las 77 rutas. **Cualquier cambio de regla empieza cambiando este documento**, y no
se sube si `bash scripts/bateria.sh` no sale en verde.

## 1. Qué datos hay, y qué avisa cada uno
| Hay… | Se avisa… |
|---|---|
| Nodo de OSM con **3 o más ramas** y la ruta sale por una que encaja (≤ 45°) | Según las ramas (sección 2) |
| Nodo de OSM pero la salida real **no encaja** con ninguna rama (a 45°) | Por la forma del trazado (sección 3), contado desde el nodo |
| **Sin nodo** (un camino que no está en el mapa) | Solo por la forma: curva cerrada o herradura (sección 3) |
| Rotonda de OSM | Sección 4 |

## 2. Con ramas (`decideCruce`)
- Llegada = rumbo con el que entras; la «rama de atrás» es la más cercana a la llegada invertida; «la tuya»,
  la más cercana a tu salida. Si alguna se aparta más de **45°** (`RAMA_ENCAJA`), esas ramas no explican el
  paso y se pasa a la sección 3.
- Misma vía de llegada y de salida → **silencio** («sigues por el mismo camino»).
- Cambias de vía con un giro de **25° o más** (`CRUCE_RECTO`) → **«gira a la derecha / izquierda»**.
- Cambias de vía con menos de 25° y hay otra rama más recta → **«sigue por la derecha / izquierda»**.
- Las ramas de sentido prohibido no cuentan como alternativa.
- **Horquilla de ramales de autovía** (21 dic 2026, el autor en el enlace de Matiena: «había dos ramales, uno para la
  autopista y otro para la autovía… era muy importante»): solo en cruces marcados `cruces_autovia` (ninguno de los
  caminos de la web pasa por ellos; `make_cruces.py --autovias`, 151 de 26.765), con **exactamente tres ramas**, la de
  atrás de sentido prohibido, las dos salidas legales a **25° o menos** entre ellas y a **30° o menos** de la llegada
  (`horquillaDeAutovia`) → «sigue recto por la derecha / izquierda» (el lado de la tuya respecto a la otra). Si sigues
  por el mismo camino y es el más recto (pasas de largo una salida), se calla.
- **Ni como salida, si el mismo camino sigue** (21 dic 2026, el autor a la salida de Elorrio: «había que bajar de
  frente»): si la rama más parecida a tu salida es de sentido prohibido y la continuación legal de tu mismo camino
  está a **20° o menos** (`PROHIBIDA_HOLGURA`) de la salida, se sigue por el mismo camino y se calla. Solo puede
  callar un aviso, nunca añadirlo.
- En un aviso que ya se daba por un giro suave, «desvíate ligeramente» si la vía de entrada
  sigue de frente (hasta 8°) y la ruta sale por otro camino entre 12° y menos de 25°,
  con al menos 12° entre ambas salidas. En una horquilla de dos ramales legales y próximos,
  «mantente» si se conserva la vía de entrada y el ramal elegido es el más recto.
  Estos matices solo cambian la frase, con la misma maniobra, lado y punto de aviso.
- **Un lado que contradice el giro real** de la ruta en el nodo (≥ 60° en 30 m, y < 130°) no se dice: se
  decide por la forma (3 dic 2026).
- Al reves, se usan los avisos calculados al revés, nunca el lado dado la vuelta.
- **Zigzag** (16 dic 2026, marca del autor en Elorrio): si `decideCruce` calla en un cruce de **3 ramas o
  más** que está a **25 m o menos** (`ZIGZAG_M`) después de un «gira» a un lado, y ahí la ruta tuerce **20°
  o más** (`ZIGZAG_GIRO`) al lado contrario, con otra rama a 45–135° del primer lado, se dice **«gira»** a ese
  lado. El servicio lo encadena: «gira a la izquierda y enseguida a la derecha».
- **Elorrio, camino de Elgeta** (27 dic 2026, el autor: «izquierda y enseguida a la derecha, o al revés según
  dirección»): en ese sitio, y solo con los rumbos de esa maniobra (`completaElorrioConfirmado`), se dicen los dos
  giros en los dos sentidos aunque el trazado venga simplificado y recorte la curva. Si ya hay un aviso a **15 m**, manda ese.
- **Giros gemelos**: dos «gira» del mismo lado en **dos nodos distintos a menos de 8 m** (`MISMO_LADO_M`)
  son el mismo cruce contado dos veces: se queda el de más grados (como `MISMO_SITIO_M`, 5 m, para todo).

## 3. Por la forma del trazado
- Ventana de 12 m (`VENTANA`): giro de **45° o más** con nodo cerca (`CRUCE_GIRO`) → «gira»; sin nodo,
  **130° o más** (`CURVA_SOLA`) → «curva cerrada».
- Si en 12 m no llega, se mira en 30 m con el mismo umbral de 45° con nodo.
- Con nodo cerca y giro claro de **35°** (`NODO_GIRO`, ventana 12 m) se avisa aunque las ramas no lo expliquen.
- **Herradura**: **160° o más** en 40 m (`HORQUILLA`); si vuelve por encima de lo andado (≤ 6 m),
  «da la vuelta» y no se dice lado.
- Un aviso por sitio: dos a menos de **60 m** con otro nodo se unen; dos nodos a menos de **5 m**, uno.
- **Contracurva** (desde el **22 dic 2026**, marca ✋ del autor en el km 19,43 de su grabación del 21 dic): tras un aviso
  de **75° o más** (no rotonda ni herradura), la curva al lado contrario que gire **90° o más** medida en **60 m** a cada
  lado (`CONTRA_VENTANA`), entre **35 y 120 m** después, se avisa como «curva» aunque no llegue a 130°. Solo si la pareja
  va sola: ningún otro aviso **60 m** antes de la primera ni después de la segunda (tres seguidos se amontonan). Solo
  añade. Efecto medido: 12 avisos nuevos en 10.072 (80 rutas), todos parejas de curvas opuestas miradas a mano.
- **Saltos atrás del GPS** (desde el **21 dic 2026**, marca ✋ en una grabación en coche): `quitaRetrocesos` quita la
  punta cuando hay **dos medias vueltas seguidas (≥ 165° cada una)**, el tramo de vuelta mide **de 10 a 60 m** y **como
  mucho la mitad del de ida**, y los dos puntos
  siguientes caen a **≤ 4 m** de la recta por la que se llegaba, el segundo ya **más allá de la punta** (el GPX va
  hacia delante, vuelve por la misma línea y sigue). Salía «da la vuelta, 173°» en plena carretera. Un zigzag de cuesta no cae: cada tramo va por su lado.
- **Retrocesos de varios puntos** (desde el **25 dic 2026**, marcas ✋ en garaimatiena km 10,4-10,6, «casi es línea
  recta»): `quitaRetrocesosLargos` coge lo que `quitaRetrocesos` deja, el retroceso de varios puntos. Media vuelta en
  seco (**> 170°**), la vuelta va a **< 3 m** de la ida durante **≤ 40 m**, se cose por el **tramo** de la ida más
  cercano, y solo si: **25 m** antes y después el camino es recto (cuerda **≥ 85 %** del recorrido), el rumbo de salida
  es el de llegada (**≤ 35°**), la costura sigue ese rumbo (**≤ 17°**) y no deja quiebro de más de **35°** con el
  tramo anterior. Pasarse de un cruce y volver a él para girar no cae (el rumbo cambia). Efecto medido: 11 avisos
  menos en 10.137 (6 rutas: herraduras y curvas falsas en recta), ninguno nuevo; 54 cruces revisados bien.
- **Ruido del GPS parado** (no son giros): `nudosDe` (30 m de track sin salir de 20 m) y, desde el **8 dic 2026**,
  `garabatosDe` (**8 a 40 m** de track sin salir de **10 m**, **3 o más pasos** de ≤ 6 m y de media ≤ 4 m, con **2 o más
  giros de ≥ 60° hacia los dos lados**, y solo si el rumbo con el que se llega (25 m antes, en línea recta) y con el que se
  sale (25 m después) difieren **menos de 50°**: una herradura de verdad con baile en el vértice se avisa). Callan las
  **curvas**, no los cruces con nodo de OSM (`quitaCurvasDeNudos`). Los cruces con nodo pegados a un garabato que la ruta pasa
  casi recta se quitan con una corrección por ruta (sección 5b). El autor, 8 dic 2026: «son pasos o giros sobre sí mismo en
  parado; no son giros, ni siquiera deberían indicarlos». Efecto medido: 26 avisos en 10 rutas, casi todos pares de curvas
  opuestas pegadas.

### 3b. En la Pro, las curvas solas, solo si hay que frenar (27 dic 2026)
Lo pidió el autor: «me interesa que avise los cruces y ramales sin equivocarse; las curvas, solo las grandes para la bici,
para que podamos cogerla frenando». La página las calcula igual; cambia **cuándo habla la Pro**. La pública, como siempre.
- **Curva sola** (`esCurvaSola`, campo `cs`): curva o herradura sin ningún cruce del mapa a **60 m**. Si hay uno, si es
  ida y vuelta, corrección a mano, o no hay cruces cargados, **se avisa como siempre**.
- Una curva sola se dice (`CurvaBici`, `checkCurvas`) solo si gira **90° o más** y se llega **más rápido** de lo que se
  toma sin apuros (**2 m/s²** de lado, gravilla). Unos 21 km/h en un codo de 90°, 15 en una herradura cerrada.
- Suena con tiempo para la frase (**4,5 s**) y para frenar (**2,5 m/s²**), contado hasta la **entrada**. A menos de
  **1,5 s** de la entrada, se calla. Por debajo de **4 m/s** (14 km/h), nunca: a pie no suenan.
- **El cruce manda**: no se dice mientras suena un giro ni si el siguiente sonaría antes de acabar la frase (3,5 s).

### 3c. En la Pro, los ramales del mapa oficial del IGN (27 dic 2026)
`data/ramales-ign.json`: 606 puntos donde un camino de la IGR-RT sale de una ruta publicada y no está en OSM (a **40 m** por
ese camino, cuatro de cinco muestras a más de **14 m** de cualquier vía de OSM). `completaRamalesOficiales`, con el ramal a
menos de **15 m** de la ruta y **delante** (menos de **120°**): la ruta dobla **45° o más** → «gira» (y sustituye a la «curva»
que hubiera a 40 m); entre **25 y 45°** y el ramal es **15°** más recto que la ruta → «sigue por la…». Un cruce del mapa a
**45 m** manda, y las correcciones a mano también. El lado sale siempre del trazado, no del mapa.

### 3d. El trazado tiene la última palabra sobre el lado (27 dic 2026, las dos apps)
`corrigeLados`: si el giro sumado metro a metro en **±18, ±25 y ±35 m** y el cambio de rumbo en **4, 8, 14 y 20 m** dicen
los siete el lado contrario al del aviso, con **35° o más**, el aviso cambia de lado; si a menos de **30 m** ya hay otro con el
lado bueno, el malo se quita. No toca «sigue por…», lo puesto a mano, rotondas ni idas y vueltas (más de **165°**).

## 4. Rotondas (`ROT_*`)
- Dentro = a menos de radio + **10 m** (`ROT_MARGEN`). Se cuentan las salidas con los datos de OSM
  («toma la 2.ª salida»); recto si el giro es < **35°** (`ROT_RECTO`); vuelta de **150°** o más.
- **Sin salida conocida**: solo se calla por debajo de **25°** (`ROT_SIN_SALIDA`). Pasar recto por una
  rotonda sin salida conocida **no se avisa** (decisión del 2 de diciembre).
- La salida de rotonda tiene su propia locución. Si luego viene una curva o cruce, su aviso
  se encola mientras suena el de la rotonda. El resaltado recorre el anillo hasta la
  salida seleccionada y, como máximo, hasta la maniobra siguiente.

## 5. Subidas (`NavigationMetrics`)
- Empieza una subida si en los próximos **200 m** se sube el **10 %** o en el próximo **kilómetro** el **5 %**;
  si solo la ve la regla del kilómetro, el aviso se mueve hasta donde los siguientes **150 m** llegan al **3 %**
  (tope 1.000 m). Acaba al perder **25 m** desde lo más alto. Solo se canta si sube **60 m** o mide **600 m**.
- Al cambiar de ruta **no hay avisos de giro hasta que llega el trazado fino** (3 dic 2026); si no llega,
  se avisa con el general como antes.

## 5b. Correcciones por ruta (`data/avisos-manuales.json`, desde el 3 de diciembre de 2026)
Un aviso que falta o sobra en **un sitio de una ruta** y que ninguna regla global resuelve sin tocar otros (un
camino que no está en OSM, una curva suave con cruce en el campo) se corrige a mano, por kilómetro: `anadir`
(`km`, `lado`, `grados`; con `"mantente": true` dice «Sigue recto por la derecha/izquierda» en vez de «Gira»,
para un cruce al otro lado cuando tu camino sigue; desde el 18 dic 2026, traído de la Pro) y `quitar` (`km`, `margen`, 40 m por defecto). Se aplica **después** de las reglas y de la
limpieza (`aplicaAvisosManuales`, `08-cruces.js`), solo a esa ruta; al revés, el lado de lo añadido se invierte.
Cada corrección lleva su fuente fechada. Android recibe la lista ya corregida: no hace falta APK. Primera:
`axmakurandikoa` km 1,95, «gira a la derecha» (marca del autor; el 1,77 no tiene nada que avisar).

Con `mantente` valen dos matices (27 dic 2026): `noRecto` («sigue por la izquierda», sin «recto») y `soloIda` (no se pone
al revés: el ramal que a la ida se abre delante, al volver queda a la espalda).

## 5b2. Con las «Indicaciones con mapa» encendidas (solo la Pro)

En carretera los cruces los dice el mapa, menos en tres casos (28 dic 2026): lo **puesto a mano** se queda siempre (y el del mapa a
menos de **45 m** no se dice); donde **empieza o acaba la carretera** (**45 m**), si el mapa calla a **60 m**, se queda el de siempre;
y donde el autor **quitó** un aviso, el mapa no lo vuelve a poner.

## 5b3. Apartarse y volver (en pruebas, solo la Pro)

Si el track se va y vuelve al mismo punto (**7 m**, sin alejarse de **50 m** ni andar mas de **250 m**) y se sigue de frente (menos de
**40°**), las **curvas** de esa vuelta no se dicen (`apartesDe`). Los cruces se quedan. En las rutas de la web, ademas, `apartes` en
`data/avisos-manuales.json`: sitios donde **el camino del mapa va recto y es el track el que se sale**; ahi no se dice nada.

## 5b4. Volver a la ruta (T07, en pruebas, solo la Pro, 31 dic 2026)

En PRO el seguimiento del ramal es automático. La proyección de llegada que se describe debajo identifica la visita.
Con el mapa automático, la voz lateral en marcha real depende de los caminos confirmados del apartado siguiente.

- **Fuera de la ruta se sigue tu rumbo** con el GPS (posiciones de hasta **35 m** de precisión de los últimos **15 s**; el rumbo sale
  de la más reciente que esté a más de **8 m** o de su precisión).
- **Solo si te has alejado de verdad**: más de **25 m** o 1,5 veces la precisión. Un baile del GPS que te «saca» unos metros no cuenta.
- **El giro antes de entrar.** Por la línea de tu rumbo (hasta **8 s** de marcha, como mucho 20 m/s, nunca menos de **120 m**) se busca
  dónde CRUZAS la ruta (a 3 m o menos) o, si no la cruzas, el punto más cerca a 10 m o menos (te acercas de lado); y dónde saltaría
  «de nuevo en la ruta». Se dice **6 s** antes de entrar o, si el regreso salta antes (andando, o entrando en diagonal), justo antes
  de él (a 2 s o 3 m), una vez por salida: «Al llegar a la ruta, gira a la izquierda/derecha». El lado se
  calcula con TU rumbo contra el de la ruta en ese punto (hasta 20 m, sin rebasar el siguiente giro) en el sentido que llevabas. Volviendo a un cruce desde el
  otro lado, «derecha» pasa a ser «izquierda». Menos de **35°** (de frente), más de **150°** o un punto dudoso: no se dice nada, y no se gasta el aviso (el camino aún puede torcer).
- **Decide el ramal de entrada de esta pasada.** La posición actual y el historial deben tener precisión válida de hasta **35 m**.
  Se busca un único índice a un máximo de **5 m** sobre el recorrido. Se admite la previsión de los últimos **3 s** si concuerda
  con la posición y el rumbo. Si llegas con una diferencia de **35° o más** respecto a la entrada original, el giro de la lista
  en ese índice queda atendido, incluso cuando sigues recto. Otro cruce o una nueva visita tienen su propio aviso.
  Si el giro siguiente está muy cerca, la voz puede adelantarlo con «y enseguida». El mensaje «De nuevo en la ruta» se pone
  detrás de la indicación de entrada para que puedas oír el lado.
- **Caminos paralelos.** Si al volver aún te separa del camino más que el error del GPS, la proyección puede avanzar al revés.
  Si el rumbo difiere más de **150°** y apunta a un cruce del trazado en los próximos **120 m** con margen lateral de **5 m**,
  se vuelve a evaluar en cada posición. Mientras se cumpla, se aplazan la inversión y la confirmación. Si dos lecturas identifican
  esa otra entrada, al acercarte se puede dar una corrección. La cercanía aún puede adelantar el mensaje «De nuevo en la ruta».
- **Al entrar no se dice ningún giro de la lista ni la llegada** hasta confirmar el sentido. Si entras ya a lo largo de la ruta y en tu
  sentido (menos de **45°**), no hay nada que confirmar. Si no: seguir en tu sentido se confirma con un avance de **10 m** o la
  precisión (el 60 % sobre la ruta). Si ya se identificó el ramal, también se confirma sobre la salida tras avanzar de 5 a 20 m,
  al menos la precisión del GPS, con un rumbo que coincida dentro de 45°. Así se avisa a tiempo del siguiente giro cercano.
  Dar la vuelta lo decide `decideSentido`, con sus 30 m y sus filtros. Como mucho **20 s** andando
  (parado no cuenta: pararse a mirar en el cruce no lo gasta); al vencer se reanudan los avisos pendientes.
- **Si el camino tuerce después del aviso** y vas a entrar por otro sitio (a más de 20 m) con el giro al otro lado, dos posiciones
  seguidas, se corrige una vez. Un hueco de señal de más de 3 s no cuenta como tiempo andando. La posición del regreso ya es la
  primera referencia para confirmar el sentido.
- Al confirmar, y al entrar ya siguiendo la ruta, los giros que te quedan más de **20 m** detrás no se dicen (`callaLosDeDetras`).
- Al finalizar o cambiar de recorrido se descarta la visita anterior.
- Prueba fija: `vueltaALaRuta()` en `scripts/test-native-turns.py`. Ficha: `docs/fichas/T07-volver-a-la-ruta.md`.

### Navegación dinámica fuera de ruta · T07 en pruebas para PRO

Al seguir una ruta en PRO funciona automáticamente, incluso tras actualizar desde Apagada. La simulación interna
sigue aislada de las posiciones reales. Se prepara el mapa de Euskadi sin tener que activar el mapa de carreteras.
El servicio estima el perfil a partir de la marcha sostenida y el avance, con memoria temporal al reducir el ritmo en bici.
Si el ritmo es incierto, solo propone caminos comunes a los dos perfiles. Se mantiene la alerta de salida independiente.
Una orden que coincida con otra locución protegida necesita volver a validarse y seguir a tiempo para poder sonar.
El servicio Android usa las últimas posiciones fiables para identificar la vía y contrasta conexiones por caminos con
varios puntos por delante de la salida en el sentido de marcha. Las sugerencias se dibujan aparte sin modificar el GPX.
Se exige continuidad sobre la ruta al final del enlace. No basta que las líneas se crucen o que se acerquen.

Si el mapa local no consigue ajustar la huella, se admite un único reintento con los mismos puntos y el mismo
perfil, al menos seis posiciones, avance de 20 m y precisión de 8 m o mejor. Cambia la interpolación interna
de 10 a 15 m. Se mantienen la búsqueda de alternativas y todos los filtros. Una respuesta con vías ambiguas,
mal ajuste o modo incompatible se descarta sin reintentar. Los dos intentos cuentan como una sola observación.
Para hablar hacen falta dos observaciones independientes, con avance hacia el mismo cruce y salida coincidente.
Tras una consulta sin enlace, si reaparece una maniobra clara y esperar el ciclo normal consumiría el margen
de voz, la siguiente posición válida puede adelantar una sola comprobación. Se mantienen los requisitos
de distancia recorrida, antelación, señal, sentido, vigencia de la respuesta y ausencia de alternativas en conflicto.

La orden se refiere a cómo volver. Se calcula por el ramal real de llegada y la salida propuesta tras dos cálculos
coincidentes. Con caminos divergentes se muestran alternativas, sin imponer derecha o izquierda. Si falta mapa o señal,
o la posición es dudosa, se conservan los avisos de estado y se omiten las órdenes laterales de reincorporación.
Al regresar se recupera la guía normal y se retira la propuesta. No se guarda ningún perfil manual.

El sentido y la última posición fiable sobre la ruta delimitan el regreso. Para un atajo largo se comprueba también
una meta después del cruce que queda en la prolongación de la marcha. Solo se indica el giro cuando el mapa reconoce
la conexión y la salida en el sentido de esa visita. Se evita dar por dicho un giro tapado por el aviso de salida.

Sin GPX y con permiso de ubicación en PRO, el mapa abierto sigue la posición sin iniciar una grabación. Se intenta
identificar el camino de marcha tras dos lecturas coincidentes de la misma vía. Se conserva la posición del GPS si
hay duda. Sin destino se omiten las órdenes laterales. El usuario puede apartar el mapa y detener la grabación.

## 5c. El sentido de la marcha (`decideSentido`)

Cambia con **30 m** netos sobre la ruta en contra. En la Pro (T01, en pruebas, con interruptor) cada posición cuenta como mucho
**3 m + 2 × velocidad × tiempo**, para que un salto del GPS no dé la vuelta.

## 6. Lo que se comprueba solo (sin marcas del autor)
`node scripts/auditoria-avisos.cjs --cruces` recorre las 77 rutas y cuenta, sobre los nodos de OSM que las
ramas explican, cuántos pasos cambian de vía con giro ≥ 45° **sin aviso a 70 m**, y qué rotondas se cruzan sin
aviso de rotonda (con el mismo criterio que el código: entrar en el anillo, radio + 8 m, y barrer 45° o más;
pasar por una calle de al lado no es cruzarla). Hoy: **5.902 pasos, 1.022 con cambio de vía, 11 sin aviso**
(casi todos con giros de 47° a 52°, justo por encima del umbral de la comprobación; los dos mayores son
zengotitagarai km 0,04, a 40 m del inicio, y argineta km 27,43-27,44); **32 rotondas cruzadas, las 32 con aviso**.
Esos 11 huecos están apuntados en `tests/referencia/auditoria-cruces.json` y **solo pueden bajar** (`--candado`,
ya en la batería). *(Una primera versión daba 28 cruces y 13 rotondas sin aviso: con una ventana de 40 m y un
criterio de rotonda más laxo que el del código había falsos positivos.)*

## 7. Lo que NO está cubierto (y por qué)
- **Caminos que no están en OSM y curvas suaves con cruce en el campo**: sin nodo, solo avisa el giro de 130° en
  12 m. No hay regla global que lo recoja sin ruido (medido: «giro de 40-50° tras 150 m rectos» mete un aviso
  cada 5-11 km; «curva larga de 100° en 300 m», uno cada 6 km, en las 77 rutas). Se resuelve **por ruta**, con
  las correcciones de la sección 5b.
- Los **11 huecos** de la sección 6, uno a uno.
- El servicio nativo de Android y la lógica de la página se han leído solo en los puntos de arriba.
