# CLAUDE.md

**Idioma: contesta siempre en castellano, y al autor se le habla de tú, no de
usted.** El euskera solo para los textos de la web (otro repositorio).

## Qué hay y qué NO hay (decidido por el autor el 7 de diciembre de 2026)

**Solo existe Trabakutik GPS, en dos versiones:**
- **1.0.49** (y las que vengan): la **pública, para todos**. La compila el flujo de GitHub y se descarga de
  `instalar.html`. Es la que hay que mantener y la que cubre la batería.
- **1.0.49-aprendizaje**: **solo para el autor, para hacer pruebas**. Lleva el aprendizaje local de cruces
  (`08b-aprendizaje.js`, `ObservacionesCruces.java`), oculto en la pública. **Se compila en la rama
  `motor-aprendizaje-seguro`, no en `main`**: allí está `.github/workflows/aprendizaje-apk.yml` (cada push a esa rama,
  o «Run workflow»), que ejecuta `gradle :app:assembleDebug -PaprendizajePrueba=true` y deja el artefacto
  **«TrabakutikGPS-Aprendizaje»** en la pestaña Actions (30 días, no se publica en la web). Es otra app aparte
  (`com.trabakutik.gps.aprendizaje`, «Trabakutik GPS Pruebas») que lleva `nuevo.html` y `data/*.json` **dentro del
  APK**. *(Corregido el 7 dic 2026: una nota anterior decía que no salía de ningún flujo; era falso.)*

**Las dos NO deben avisar igual, y no se fusionan** (el autor, 7 dic 2026: «la de aprendizaje es diferente, en
teorías mejorada; se está mejorando»). La rama `motor-aprendizaje-seguro` (la que compila la `-aprendizaje`, con
Zori Alber) es una línea propia con otras teorías de avisos y otro servicio nativo. **No se fusiona `main` en ella ni
se copian sus cambios a `main` sin que el autor lo pida.** Lo único que se hizo ahí: su flujo
(`aprendizaje-apk.yml`) coge los `data/*.json` de `main` antes de compilar, porque el APK los lleva dentro y estaban
congelados (le faltaban rutas nuevas). Y al revés: **los arreglos de `main` (cruces, correcciones por ruta, cambio de
ruta con el trazado fino) no están en la de aprendizaje, ni tienen por qué estarlo**; una prueba de esos arreglos se
hace en la pública.

**MallabiGPS (el «navegador Mallabitik») se borra**: `trabaku/MallabiGPS`, navegador independiente basado en
Trabakutik, candidata 1.0.6, sin compilar. Lo borra el autor en GitHub (hay que ser dueño). **No hay que tocar
nada aquí por eso**: el motor de rutas a pie (`src/js/11-motor-senderismo.js`, y `trazado-motor.js` en la web)
salió de MallabiGPS 1.0.15 pero ya es código de Trabakutik; los comentarios que lo mencionan son solo el origen.
Ojo: **«Mallabitik» en los textos en euskera es «desde Mallabia»** (`Mallabitik datorren…`), no el producto.
Quedan, sin decisión de borrado, `eltzubi/trabakutik-monte` y `eltzubi/trabakutik-navegacion` (experimentos del 3
de diciembre; el primero usa el segundo como submódulo). `trabaku/trabakutik-gps` no es accesible desde aquí.

## El contrato del motor (27 dic 2026)

Antes de cambiar rutas, GPS o indicaciones, lee y aplica el
[protocolo común de navegación](docs/NAVIGATION_RULES.md). Se comparte con
Codex y los demás asistentes. En Osma se verifica **cada paso** de cada ruta,
también al recorrerla al revés. Consulta la [revisión de Osma](docs/fichas/T10-osma.md).

Todo cambio del motor sigue `docs/plan-motor.md` (T00–T11) y `docs/plan-maestro.md` (U01–U50): primero la Pro, con
interruptor si es experimental, ficha en `docs/fichas/`, y **a la pública solo con la aprobación definitiva**, campo incluido.

## Qué es esto

El navegador GPS de Trabakutik, en dos piezas que se publican juntas:

- **`nuevo.html`**, la página, servida por GitHub Pages en
  `eltzubi.github.io/trabakutik-gps-pruebas/nuevo.html`. Un cambio aquí llega
  al móvil **sin reinstalar nada**.
- **`android/`**, la aplicación: un WebView que carga esa página más un
  servicio nativo que hace el GPS, la voz, los avisos de giro y el GPX. Un
  cambio aquí **compila un APK nuevo** (el flujo sube solo el número de
  versión: no lo toques a mano) y el autor tiene que reinstalar.

`TrabakutikGPS.apk` en la raíz es deliberado: es lo que se descarga desde
`instalar.html`.

## Un solo navegador: el aspecto nuevo (18 dic 2026)

La pantalla de siempre se quitó: lo pidió el autor («¿para qué queremos tantos navegadores?»). **`src/` es el
aspecto nuevo** (el de la rama `trabakutik-pro`: menú de abajo, Explorar, Mis rutas, galerías…) y es la única
copia. `node scripts/construye.cjs` monta **dos ficheros iguales**: `nuevo.html` y `nuevo-pro.html` (el nombre
que tuvo unas horas; lo siguen pidiendo las APK 1.0.55–1.0.58 y las copias sin conexión). No hay interruptor ni
«Volver al de siempre».
- Al juntarlo se pasó al aspecto nuevo lo que solo tenía la pública: la ruta recién publicada (`rutaNuevaSinCopia`),
  el SOS de las APK antiguas (`#sosAnterior`), la memoria de aprendizaje cerrada sin puente de la APK de
  aprendizaje, y «Desvíate ligeramente» / «Mantente a la…» (`matizRamal`) y `recorridoRotonda` en el motor.
  Se quitó el botón «solo carretera» del creador viejo: el nuevo hace la bici de carretera a su manera.
- **Mapa de cruces**: la página pide primero `data/cruces-zona-btb.json` (el de la web más los caminos 1:5000 de
  la Diputación) y, si no está, el de la web. Los jueces (`avisos-referencia`, `marcas-campo`, `auditoria`) usan
  el de la web: con el de la Diputación salen 17 avisos distintos de 9.638, los 54 cruces revisados bien y las
  mismas 20 marcas resueltas (medido el 18 dic 2026).
- **Pruebas del navegador** (`scripts/test-browser.cjs`, la de la rama Pro): las que miran los mandos de debajo
  van sin menú con `TrabakutikAndroid.pruebasSinMenu()` (ninguna APK lo tiene; ver `14-menu.js`); las del menú
  lo encienden con `setup(ctx,true)` o `window.__conMenu`.

## La Pro sale de main, del mismo código (18 y 19 dic 2026)

El autor: «quiero mi aplicación Pro, para mí por lo menos, y una pública para todos, del aspecto nuevo», y el 19 dic,
«junta». **La APK Pro (`com.trabakutik.gps.pro`) es la misma app compilada con `-Ppro=true`**: no hay rama ni carpeta
aparte. La compila `.github/workflows/pro-apk.yml` desde `main` y la deja como artefacto **«Trabakutik-Pro»** en
Actions (30 días; no se publica en la web). La rama `trabakutik-pro` está guardada en `archivo`.
- **`android/app/build.gradle.kts`**: sin la propiedad, la pública de siempre (`com.trabakutik.gps`, «Trabakutik
  GPS», `BuildConfig.PRO=false`). Con `-Ppro=true`: paquete `.pro`, «Trabakutik», icono del sendero
  (`@mipmap/sendero_launcher`), `BuildConfig.PRO=true`, y dentro del APK `nuevo.html`, `data/*.json`, Leaflet y las
  fotos de `android/app/src/pro/assets/img/` (la pública no las lleva). Número: `-PproVersionCode`/`-PproVersionName`,
  que pone el flujo (`1.2.<ejecución>`, versionCode `22 + ejecución`). La línea `versionCode = …; versionName = …` de
  la pública no se toca: el flujo público la busca con una expresión.
- **En Java, todo lo que solo hace la Pro va detrás de `pro`** (`final boolean pro=BuildConfig.PRO` en
  `TrackingService` y `MainActivity`; `ObservacionesCruces.PERMITIDO`). Con `pro=false` la pública hace exactamente lo
  de antes. Lo de la Pro: sin barra arriba y botón flotante «← Navegador» (`abrirPortada`, `mostrarLista`), la página
  desde los assets (`shouldInterceptRequest`), el aprendizaje y el desvío con vuelta (`DesvioConVuelta`), la
  tolerancia en rotondas (`ToleranciaRotonda`, `anillosDeGiro`), el reintento de una subida cortada
  (`finishNotice`), «y enseguida, en la rotonda, toma la X salida» (`giroSeguidoPro`), la ventana de frase antes de
  una rotonda, las curvas solas solo si hay que frenar (`checkCurvas`, `CurvaBici`; `docs/especificacion-avisos.md`
  §3b), dejar de vigilar tras la llegada, y en la página `esAprendizajePrueba`, `readRecording`,
  `verInformeCierres` y `comparteDiagnostico` (en **`BridgePro`**, una subclase del puente: la pública no ve ni un
  método nuevo).
- **Las pruebas nativas prueban las dos**: los arneses llevan `boolean pro=false` y las partes de la Pro se ponen
  `pro=true` (`test-native-turns.py`, `frase_info_giro.py`, `giros_limite.py`); `tolerancia_rotonda.py` y
  `diagnostico_grabacion.py` están en la batería.
- **Pasar algo de la Pro a la pública** es quitarle el `pro` a esa condición, como cualquier cambio: se mide, batería y
  push. Y lo que se arregle fuera de esas condiciones les llega a las dos.
- La Pro lleva la página dentro del APK: para que le llegue un cambio de la página, hay que instalar la Pro nueva.
- **Comprobar que el Java compila sin el SDK**: `javac` contra `android-all` de Robolectric (Maven Central) con un
  `BuildConfig` y un `FileProvider` de mentira compila las dos (`PRO=false` y `true`) sin un solo error. Así se miró
  el 19 dic 2026, antes de subir.

## nuevo.html NO SE EDITA A MANO

Se monta con las doce piezas de `src/js/` (más `src/nuevo.plantilla.html`):

```
node scripts/construye.cjs              # monta nuevo.html
node scripts/construye.cjs --comprueba  # falla si no cuadran
```

**El orden de las piezas es el de sus nombres (01, 02, 03…) y no se cambia**:
las 73 variables compartidas se declaran en una pieza y se usan en otra, así
que reordenar cambia cuándo existe cada cosa.

**Al tocar una pieza, se cierra**, y eso quiere decir tres cosas:
1. lo que pueda dejar de ser global sin cambiar el comportamiento, deja de
   serlo;
2. sus pruebas dejan de recortar el fichero por marcadores de texto y piden
   la pieza con `require()`;
3. se queda con su nombre y su número.

No hay proyecto de reforma: cada pieza se cierra cuando haya que tocarla por
un trabajo de verdad. Lo decidió el autor el 12 de noviembre de 2026.

**Cerradas: 01, 02, 03, 04, 05, 06, 07, 08, 09 y 10** (de la 04 a la 10, el 15 de
noviembre de 2026; la 01, la 02 y la 03, el 1 de diciembre de 2026; de la 02 y la
03 quedan recortes de texto en las pruebas de integración y en una que cambia
`setTimeout` en lo global, que `pieza()` no restaura hasta la siguiente carga).
**Sin cerrar: 11 y 12.** Las dos nuevas del 27 de
noviembre de 2026 -**11-motor-senderismo** y **12-alternativas**, el motor de
rutas a pie y las alternativas del creador- no siguen el molde: la 11 se
encierra entera en `const MotorSenderismo=(()=>{…})()` y no exporta nada para
`require()`, y la 12 declara su estado (`alt*`) en el ámbito compartido. Al
tocarlas, se cierran como las demás. Cómo es una pieza cerrada:

- **Se puede leer sola**: las doce lo hacen desde que la apertura y el cierre
  del bloque de la página (`(()=>{'use strict';` … `})();`) están en la
  plantilla y no en la 01 y la 10. Si una frontera entre piezas cae en mitad
  de una función, se mueve la frontera: `nuevo.html` tiene que salir
  idéntico byte a byte (se comprueba con `cmp`).
- **Exporta** sus funciones al final (`if(typeof module==='object'…)`, que en
  la página no hace nada) y su estado con accesores, que leen y escriben la
  variable de verdad.
- **Sus pruebas la piden con `pieza()` de `tests/pieza.cjs`**: carga la pieza
  con `require()`, le deja en `globalThis` lo que usa de las demás (en la
  página comparten ámbito) y limpia lo que dejó la prueba anterior. Lo que
  la pieza pone en marcha al arrancar (botones, relojes, la caché del mapa)
  no se toca: se carga con una pantalla de mentira (`arranque09`,
  `arranque10`). `trozo()` saca un trozo del código de una función ya
  cargada, para las pruebas que miran el texto de la ficha o de la voz.
- **Las pruebas de integración que cruzan varias piezas con estado
  compartido siguen recortando** (abrir una ruta guardada, terminar la
  salida, la ficha del giro, cerrar el círculo del creador): con piezas
  sueltas, las variables compartidas no estarían en un solo sitio. Lo mismo
  que ya pasaba con la 04.

## Por qué se rompía lo que se arreglaba, y las tres reglas que lo impiden

El autor, el 3 de diciembre de 2026: «arreglamos y rompemos por otro lado durante semanas».
Lo que se encontró: la navegación son decenas de reglas ajustadas cada una a una marca, y lo
único que comprobaba que un arreglo no rompía otro sitio eran 6 cruces revisados; las marcas ✋
(`marcas-campo.cjs`) no estaban en la batería, y un cruce confirmado y sin resolver dejaba la
batería en rojo y se subía igual. Por eso, tres reglas, **sin excepciones**:

1. **`bash scripts/bateria.sh` en verde antes de CADA push.** Una sola orden, con código de salida;
   si sale 1, no se sube. Ya no se copia la lista de abajo a mano (queda como documentación).
2. **Los candados solo avanzan.** `marcas-campo.cjs --candado` falla si una marca ✋ que estaba
   resuelta vuelve a estar viva; `avisos-referencia.cjs` falla si un cruce revisado se rompe. Un
   cambio que mejora una marca y estropea otra **no se sube**: se busca otra solución. Lo que se
   mejora a propósito se apunta con `marcas-campo.cjs --escribe-estado`.
3. **Un cruce confirmado y sin regla se marca `"pendiente": true`** en `cruces-revisados.json`: sale
   como PENDIENTE, no rompe la batería y no se borra. Cuando se resuelve, se quita la marca.
4. **`docs/especificacion-avisos.md` manda.** Es lo que el código hace, con sus umbrales. Una regla
   nueva empieza cambiando ese documento; `auditoria-avisos.cjs --cruces --candado` impide que
   aumenten los cruces y rotondas sin aviso.
Y una más, de método: antes de cambiar una regla, se mide el efecto en las 77 rutas y se mira,
**dos veces**, un caso a mano con datos (no de memoria); `scripts/auditoria-avisos.cjs` da
indicadores, no veredictos.

## La batería, antes de cada push

En este orden. Si algo falla, no se sube.

```
node scripts/construye.cjs --comprueba   # src/ y nuevo.html cuadran
node scripts/revisa-tipos.cjs            # fallos de nombre en el JavaScript
node --test tests/*.test.cjs             # 331 pruebas
node scripts/test-browser.cjs            # 16 bloques en Chromium de verdad
python3 scripts/test-native-turns.py
python3 tests/regression_tracking.py
python3 tests/sin_senal_gps.py
python3 tests/silencio.py
python3 tests/background_lifecycle.py
python3 tests/giros_limite.py
python3 tests/grabaciones_borrar.py
python3 tests/caida_sos.py
python3 tests/barometro.py
python3 tests/llegada.py
python3 tests/fuera_ruta_igual.py
python3 tests/tiempo_marcha.py
python3 tests/informe_fallo.py
python3 tests/frase_info_giro.py
python3 tests/entrada_gpx.py
python3 tests/voz_activada.py
python3 tests/voz_reintento.py
python3 tests/caida_aviso.py
python3 tests/simulacion_grabar.py
python3 tests/firma_flujo.py
python3 tests/copia_marcas.py
python3 scripts/test-gasto-bateria.py
python3 scripts/test-nombre-descarga.py
node scripts/avisos-referencia.cjs      # cruces revisados y foto de avisos
# (sale con 2 si no encuentra los datos; en una sesion en la nube el clon se
#  llama en minusculas, asi que: RUTAS_MALLABIA=/home/user/rutas-mallabia)
```

Integración corre todo esto, pero se pasa **antes** de subir, no después.

## Trampas que ya han mordido

- **El código de salida de la batería, no su texto.** El 15 de noviembre de
  2026 se subió con tres pruebas en rojo: la orden acababa en
  `bateria.sh | tail -1 && git push`, y `&&` miraba el resultado de `tail`,
  que siempre sale bien. Lo que decide es el código de salida de la batería
  misma (`if ! bash bateria.sh; then … no se sube; fi`). Si una orden termina
  en `| algo && git push`, está mal.
- **Compilar Java sin el SDK de Android**: `javac` sobre `android/**` da
  cientos de errores porque no existe ninguna clase de Android. Eso es
  normal. Lo que NO vale es contar errores: `javac` se para en 100 por
  defecto y el número sale siempre igual. Se compara **la lista de símbolos
  que faltan** antes y después (`-Xmaxerrs 10000 … | grep "symbol:"`): si
  aparece uno nuevo que no sea de Android, es un fallo de verdad.
- **Nada que se oiga con la pantalla apagada puede depender de la página**:
  ahí se duerme (`pauseTimers`), así que sus `setInterval` no corren. Costó
  los giros al revés de la 4.9.17: el sentido de la marcha lo decidía la
  página. Lo que se oye lo decide el servicio.
- **`const` y `let` dentro de un `vm` no son propiedades del contexto**: se
  leen evaluando su nombre (`vm.runInContext('redOsm', ctx)`).
- **`deepStrictEqual` falla entre realms**: compara `JSON.stringify`.
- **`setup()` de `scripts/test-browser.cjs` inyecta `window.TrabakutikAndroid`**,
  así que la página se cree dentro de la aplicación. Para probar lo que ve
  alguien desde la web, crea el contexto sin `setup()`.
- **Las pruebas que recortan por texto** (51 rodajas) se rompen al mover una
  línea. Es lo que se va quitando pieza a pieza.

## Reglas permanentes del autor

- **Cuando el autor pide un cambio, en cuanto esta resuelto y comprobado se sube sin volver a preguntar.** Lo pidio el 15 de noviembre de 2026: «si te pido cambios, subes; no tienes que estar pidiendo otra vez "sube", siempre que hayas solucionado algo y no te hayas inventado nada, sin avisarme».

- **Y desde el 23 de noviembre de 2026, tampoco hace falta pedirle permiso
  para arreglar un fallo que veas tu.** Sus palabras: «no hace falta que tenga
  que pedir yo nada; si ves errores, los solucionas, siempre que sea para
  mejor. No hace falta que te dé permiso, ya lo tienes. Solo quiero que el
  navegador vaya 100 × 100 seguro y bien. No es que te busques un trabajo que
  sea cómodo. Haz lo que haga falta, pero siempre asegurando que todo funcione
  perfectamente». Lo que eso NO cambia: el orden de siempre -medir antes de
  tocar, un cambio, una bateria entera en verde y un push-, la regla de los
  avisos (la marca ✋ se apunta antes de tocar la regla) y que un cruce
  revisado no se cambia sin que lo diga el. Un fallo se arregla; un capricho
  de diseño, no. Y si una idea cambia lo que el ya decidio, se le pregunta.

- **NINGUN AVISO SE MIDE EN METROS FIJOS.** El autor va a cuatro velocidades
  muy distintas y lo dijo el 23 de noviembre de 2026: anda, va en bici («en
  bici puedo alcanzar velocidades de hasta sesenta kilometros por hora cuesta
  abajo, hay que tenerlo en cuenta») y va en coche («tal vez sea porque voy en
  coche, mas de veinte kilometros por hora, treinta y cinco, cuarenta»). De
  4 a 60 km/h hay quince veces mas metros por segundo. Asi que:
  1. Todo aviso se piensa en SEGUNDOS y se convierte a metros con la
     velocidad. Un numero fijo en metros es un fallo esperando a salir.
  2. **Un techo en metros tambien rompe el tiempo**, y eso no se ve leyendo:
     hay que calcular que segundos deja a 60 km/h. Los techos de los cuatro
     avisos estaban puestos andando y a 60 km/h dejaban el «... ahora» en 0,7
     s, encima del cruce. La velocidad ya esta tapada a 20 m/s en
     actualizaVelocidad, asi que el techo de cada aviso es su tiempo a esos
     20 m/s y no hace falta un segundo guardia.
  3. **Se mide desde donde EMPIEZA la maniobra, no desde su punto mas
     marcado.** El punto de una curva es donde mas se dobla el track, y la
     entrada cae unos 12 m antes: avisar a 10 m del punto era avisar dentro
     de la curva. Sus palabras: «en la mitad de la curva ya se yo que tengo
     que girar, ya lo veo».
  4. **No vale solo para la distancia a la que suena un aviso.** Cualquier
     metro que decida CUANDO se habla es lo mismo: el corte de «y enseguida
     a la izquierda» eran 30 m -27 s andando y 1,8 s a 60 km/h- y por eso se
     amontonaban las palabras con dos cruces seguidos, y el de «siguiente
     cruce a X metros» tambien. Los dos pasaron a tiempo el 23 de noviembre
     de 2026. Si un numero en metros decide algo que se oye, es sospechoso.

  **Como se comprueba, y no leyendo el codigo.** `scripts/test-native-turns.py
  --replay <fichero>` corre el checkTurns de produccion sobre un recorrido
  inventado y saca cada frase con su segundo. Un fichero de repeticion es:
  el numero de puntos, los puntos (lat lon), la lista de giros de ida
  (cuantos, y luego «indice lado tipo salida recto» por giro), la de vuelta,
  y despues una linea por posicion con «ms lat lon precision velocidad». Se
  hace el mismo recorrido a 4, 18, 40 y 60 km/h y se MIRA la separacion entre
  frases: dos frases en el mismo segundo, o un aviso con menos de dos
  segundos, es el fallo. Asi salieron los tres de esta noche, que leyendo el
  codigo no se veian.

- **LA PANTALLA DEL CRUCE YA NO EXISTE, Y LA LECCION SI.** La ficha que se
  encendia en cada cruce -el dibujo del giro, el anillo de la rotonda con su
  salida- se quito el 27 de noviembre de 2026, en dos pasos y por decision del
  autor: primero dejo de encender el movil bloqueado («mantener apagada la
  pantalla en los giros con el movil bloqueado») y esa misma tarde se fue
  entera con GiroActivity, conservando los giros por voz y pitidos. No se
  vuelve a poner sin que el lo pida; hay dos pruebas que lo sujetan
  (`scripts/test-native-turns.py` comprueba que no quede ni «GiroActivity» ni
  «abrePantallaGiro», y `scripts/test-browser.cjs` que no haya boton
  `#pantallaCruces` en la pagina).

  Lo que SI se queda, porque costo dos roturas en dos dias con la bateria en
  verde: **una suposicion sobre como lleva el movil NO es base para un
  cambio.** Las dos veces fue eso. La primera, moverla al primer pitido la
  dejaba abierta en zona de cruces seguidos: «no se va de la pantalla de
  cruces y no puedo marcar "falto aqui"». La segunda, al arreglarlo se le
  puso «si la aplicacion esta delante, no se abre», suponiendo que iba con el
  movil dormido; va con la aplicacion delante en el soporte de la bici -lo
  habia dicho el mismo- y se quedo muda: «en la ultima actualizacion me ha
  dejado de salir la pantalla de los cruces». Si un comportamiento depende de
  como lleva el movil, se le pregunta o se hace que no dependa. Y lo que se
  ve en pantalla se mide antes de subir, no se lee en el codigo.

- **El cruce de Berriz, 24 de noviembre de 2026** (un CASO, no una regla; lo
  dijo el autor: «no es una regla, tal vez no valga para todos los lugares,
  no se yo»). En la salida de la autovia de Berriz giro a la derecha y el
  navegador no dijo nada. Habia nodo de OSM a 13 m y un giro de 38 grados,
  pero la regla exigia que alguna RAMA del nodo casara con por donde sales, y
  las que OSM conoce ahi -174, 354 y 258- no incluian la suya, 44. Ese mismo
  dia, bajando de Elgeta, dos revueltas de pista entre caserios SI le
  avisaron por pura forma del trazado: «¿y por que estas si me marca?». La
  forma hablaba y el cruce callaba.
  Lo que se cambio: con un nodo al lado y un giro claro se avisa del giro
  aunque las ramas no lo expliquen. SOLO en ese caso: si alguna rama casa con
  tu salida, manda decideCruce y sus silencios -«sigues por el mismo camino»,
  «sigue la carretera», el fronton- se respetan. Sin esa condicion se rompian
  seis pruebas; con ella, ninguna, y la foto solo AÑADE: 147 cambios, los 147
  «callar» → «gira».
  Lo que el autor conto del sitio, y que no esta en ningun dato: «aunque no
  haya que parar para ir a la derecha, a la izquierda habria que parar».
  Si un dia este cambio molesta en otro sitio, aqui esta de donde salio.

- **El creador tiene que facilitar trazar la ruta.** Lo dijo el 23 de
  noviembre de 2026: «a la hora de crear tiene que facilitar trazar la ruta,
  teniendo en cuenta todas las opciones que puedan ocurrir al guiarnos luego».
  Las dos mitades cuentan: dibujar tiene que ser fácil -nada de obligarle a
  dar puntos cortísimos- y lo que salga tiene que guiar bien después. Cuando
  las dos chocan, se busca la condición que separa los dos casos, no se elige
  una. Ejemplo hecho: dos calzadas juntas en la misma dirección son una sola
  al dibujar, y lo que de verdad influiría en el cruce lo sigue parando
  `calculaCalzada`.

- **Un aviso que falla se apunta ANTES de tocar la regla** (lo pidió el autor
  el 22 de noviembre de 2026: «no podemos estar siempre retocando»). Siempre
  en este orden:
  0. **Las marcas ✋ del autor se pegan tal cual** en
     `tests/referencia/marcas-campo.json`, aunque su ruta no sea de las 75
     publicadas: son la fuente fechada y antes se perdían en la pantalla del
     móvil. Cada marca dice qué pasó: `sobraba` (no tenía que haber aviso),
     `falto` (tenía que haber uno) o `amontonado` (hubo demasiados; `deja`
     dice cuántos bastaban). `node scripts/marcas-campo.cjs` dice cuáles ha
     resuelto ya un dato nuevo y cuáles siguen vivas. El GPX de una ruta no publicada va en
     `tests/referencia/trazados/`, que **no se sube** (son sus recorridos);
     sin él la marca sale como «sin trazado» y no cuenta como fallo.
  1. Se añade el cruce a `tests/referencia/cruces-revisados.json`: qué dijo y
     qué **debía** hacer (la decisión, no la frase; «callar» también vale),
     con su fuente fechada, que tiene que ser una marca ✋ o una captura,
     nunca un kilómetro de memoria. `node scripts/avisos-referencia.cjs
     --ancla <ruta> <ida|vuelta> <km>` da la llegada, la salida y el punto.
  2. Se cambia la regla.
  3. `node scripts/avisos-referencia.cjs`: el cambio vale solo si ese cruce
     sale bien y **ninguno de los ya revisados se rompe**. Los avisos que la
     foto marca como cambiados se miran uno a uno; si son buenos,
     `--escribe-foto`.
  4. Si se rompe un cruce revisado, no se sube: se busca otra solución, o se
     le pregunta al autor cuál de los dos manda.
  Un cruce revisado no se borra ni se cambia su «debía» sin que lo diga el
  autor.

- **NADA DE MEMORIA: se mira el código o los datos antes de afirmarlo.** Lo
  pidió el autor el 29 de noviembre de 2026, y con motivo. Ese día le expliqué
  que el cálculo de cruces «pregunta una vez por punto del trazado, y habría
  que preguntar una vez por maniobra». Él dudó -«¿estás seguro de esto?»- y al
  mirarlo era falso: ya hay un «una sola vez por cruce» (`crucesDichos` más
  `SALIDA_CRUCE_M`), escrito y comentado. Lo que de verdad falla es más
  pequeño: ese guardián cuenta NODOS y no SITIOS, así que dos nodos de OSM
  pegados pueden avisar dos veces. Medido ese mismo día sobre las 76 rutas y
  sus 8.529 avisos: **7 parejas con nodos distintos a menos de 15 m y 30 a
  menos de 20** (elgetabira km 15,30 a 13,6 m; trabakuaondarroa km 27,41 a
  13,9; galdaraminio km 26,87 a 17,0...). Si cada pareja es una maniobra o
  dos, eso hay que mirarlo una a una; lo que ya no es una suposición es que
  existen.
  Una descripción de memoria suena igual de segura que una comprobada y le
  hace perder el tiempo decidiendo sobre algo que no existe. Antes de afirmar
  cómo funciona algo -un umbral, un orden, una condición-, se abre el fichero.
  Lo mismo vale para los números: si no sale de una medición de hoy, se dice
  que no se sabe.

- **Nunca sus coordenadas** en nada que se suba. Un commit se bloqueó una vez
  por eso.
- **Los avisos hablados no dicen nombres de sitios.** Medido y decidido: ver
  `docs/decisiones.md`.
- **Un cambio, una batería, un push.** Varias roturas salieron de meter dos
  cosas a la vez.
- Lo que ya se midió y se decidió está en **`docs/decisiones.md`**. Léelo
  antes de volver a proponer algo que suene a idea nueva.

## Habilidades instaladas (`.claude/skills/`)

- **`duel`**: una segunda opinión de GPT sobre un cambio (ver su SKILL.md
  para la clave y el `--stream`).
- **`replica-*`** (once, de github.com/Jakeschincariol/replica-skill, MIT;
  licencia en `replica-LICENSE.txt`). Las instaló el autor el 15 de noviembre
  de 2026 «para que nos pueda ayudar con el navegador y la web». Aquí sirven
  para **estudiar cómo resuelven algo otras apps** (AllTrails, Wikiloc,
  Komoot) y traer la idea, no para clonar una app: lo suyo -código, logos,
  textos, fotos- no se copia nunca, y las propias habilidades lo exigen. Las
  más útiles: `replica-recon` (cómo es una app por dentro, de fuentes
  públicas), `replica-entrepreneur` (qué se queja la gente en las reseñas),
  `replica-test` (recorrer los flujos buscando fallos) y el comprobador de
  contraste de `replica-design` (`python3 contrast.py "#9fb3c0" "#0f1a20"`).
- **`find-skills`** (de github.com/vercel-labs/skills, MIT; licencia en su
  carpeta). La instaló el autor el 14 de diciembre de 2026. Busca otras
  habilidades con `npx skills find <tema>` (catálogo en skills.sh). Una que
  encuentre no se instala sin leer antes su SKILL.md entero, y una instalada
  aquí se sube como cualquier cambio: batería en verde y push.

## Indicaciones con mapa (22 dic 2026, en pruebas, solo la Pro)

El autor: «mételo en la Pro con el interruptor». Interruptor **apagado de serie** en «Avisos y aprendizaje». Encendido,
en carreteras y calles (hasta `residential`) los avisos de cruce y rotonda salen de Valhalla (`src/js/08d-mapa.js`); en
pista y sendero, y en las curvas, sigue el motor de siempre. La vuelta también se pega (pedido el mismo día), menos en
autopista y autovía. Marcas ✋ comprobables (52): sin mapa 27, solo ida en carretera 30, con la vuelta 35, con calles 37. El mapa lo
prepara `.github/workflows/mapa-euskadi.yml` (publicación `mapa`) y la app baja (wifi o datos, nunca en itinerancia) 40 km alrededor y la ruta
(`android/app/src/pro/java/…/MapaRutas.java`). Medido con sus marcas ese día: en carretera 16 de 20 (el motor de
siempre, 7); en monte 10 de 27 (el de siempre, 18). No pasarlo a motor principal sin probarlo en su móvil.
