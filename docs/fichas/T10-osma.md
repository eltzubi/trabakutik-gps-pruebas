# T10 · Cruce de Osma hacia Zengotitagane

## Actualización del 1 de enero de 2027

El autor confirmó la derecha desde Trabakua al dejar la general hacia la pista.
Se mantienen las nueve entradas ya indicadas. Se añaden las cuatro que faltaban
al invertir axmakuriturrizuri, exigente, garaimaguna y zenarruza. Las salidas
a la general en el sentido publicado de estas cuatro siguen pendientes y sin
aviso. Los 62 pasos que continúan por la general en ambos sentidos conservan
el silencio. El siguiente cruce de la pista se trata por separado.

En el arranque inverso se protege la continuidad entre pasadas paralelas en
Java y en la web. La prueba reproduce el salto entre los kilómetros 29 y 1,89.
La referencia vigente es tests/referencia/pasos-osma.json. Se esperan 84
comprobaciones y cuatro pendientes en cada versión. Queda la escucha en móvil.

## Informe histórico anterior a esta confirmación

Revisión de la salida de la general hacia la pista. Código de partida `b26196b`, trazados de Rutas-Mallabia `368ae5b8`. No se ha modificado el motor, la aplicación ni los datos de las rutas.

**86 rutas revisadas, 28 pasan por el cruce y 58 no.** En el sentido publicado hay 44 pasos, repartidos en 9 entradas a la pista, 4 salidas de la pista y 31 continuaciones por la general. De las 28 rutas, 16 pasan dos veces. Ninguna entra y sale por esa pista en el mismo recorrido publicado. Al invertir la ruta las salidas se convierten en entradas, cambia el orden y se conserva la identidad de cada paso.

## Resultado por ruta

Los kilómetros se miden desde el inicio publicado, también al navegar al revés. Se distingue la posición aproximada del paso de la posición asignada al giro. Esta última tampoco es el punto donde empieza a sonar el preaviso. En las tablas, el orden de las columnas de cada ruta sigue el trazado publicado.

- **Entra** significa que deja la general por la derecha. En sentido inverso vuelve a la general por la izquierda. Los nueve pasos tienen ambos avisos.
- **Sale** significa que llega desde la pista y se incorpora a la general hacia Trabakua. En sentido inverso entraría por la derecha. Los cuatro pasos carecen de aviso a 100 m en ambos sentidos y siguen pendientes. Hay un giro manual más arriba en la pista, recogido en la segunda tabla.
- **General** significa que la ruta continúa por la carretera y no hay orden de tomar la pista. La columna del segundo paso describe el regreso dentro de la ruta original, no la navegación inversa.

### Salen de la pista · 4 rutas

| Ruta | Primer paso · km | Segundo paso · km |
|---|---|---|
| Axmakur, Iturzuri y Zengotitagane (`axmakuriturrizuri`) | Sale 13,023 · sin aviso | — |
| Garai, Maguna, Axmakur y Zengotitagane (`garaimaguna`) | General 1,950 | Sale 31,613 · sin aviso |
| Trabakua, Barinaga, Iturreta, Bolibar, Zenarruza, Oiz y Zengotitagane (`exigente`) | Sale 37,530 · sin aviso | — |
| Zenarruza, San Kristobal y Zengotitagane (`zenarruza`) | Sale 29,632 · sin aviso | — |

### Entran en la pista · 9 rutas

| Ruta | Primer paso · km | Segundo paso · km |
|---|---|---|
| Trabakua – Zengotitagane – Askako – Garai – Matiena (`garaimatiena`) | Entra 1,730 · giro 1,722 | General 29,968 |
| Trabakua – Zengotitagane – Hayedo de Iturzuri – Bajada a Gerea y más (e-bike) (`gereaiturzuriebike`) | Entra 1,933 · giro 1,935 | — |
| Trabakua, Zengotita, Osmagain y Arietzu (`zengotitaosmagain`) | Entra 1,931 · giro 1,888 | General 11,243 |
| Trabakua, Zengotitagane y Maguna (`maguna`) | Entra 1,905 · giro 1,889 | General 32,407 |
| Zengotitagane y bajada interesante hacia Garai (`zengotitagarai`) | Entra 1,891 · giro 1,903 | General 29,051 |
| Zengotitagane, Askako y Garai (`sancristobal`) | Entra 1,939 · giro 1,931 | General 26,068 |
| Zengotitagane, Axmakur y Andikoa (`axmakurandikoa`) | Entra 1,752 · giro 1,739 | General 24,357 |
| Zengotitagane, Iturzurigaina y San Kristobal Txiki (`zengotitagane`) | Entra 1,938 · giro 1,938 | General 21,258 |
| Zengotitagane, los dólmenes, Maguna y San Kristobal Txiki (`zengotitamaguna`) | Entra 1,741 · giro 1,747 | General 30,285 |

### Solo por la general · 15 rutas

| Ruta | Primer paso · km | Segundo paso · km |
|---|---|---|
| Muniozguren, Oiz y San Kristobal Txiki por la Potrera (`potrera`) | General 18,679 | — |
| San Kristobal (Oiz), Zenarruza y Muniozguren (`sancristobaloiz`) | General 1,734 | — |
| Trabakua, Aixola y Berriz (`zaldibar`) | General 40,297 | — |
| Trabakua, Aixola, Elgeta, San Asentzio e Intxorta (`elgetabira`) | General 1,728 | General 36,250 |
| Trabakua, Andikoa, Garai y Gaztelu (`garaigaztelu`) | General 1,924 | General 33,722 |
| Trabakua, Elgeta y Argiñeta (`argineta`) | General 1,942 | General 37,061 |
| Trabakua, Elgeta, Galdaramiño y Eibar por Ipurua (`galdaraminio`) | General 1,939 | — |
| Trabakua, Elgeta, Karabieta y Eibar por Unbe (`karabieta`) | General 1,906 | — |
| Trabakua, Goierri, Aixola y Eitzaga (`aixola`) | General 1,912 | General 35,058 |
| Trabakua, San Kristobal Txiki, Garai y Andikoa (`sancristobalgaraiandikoa`) | General 1,730 | General 23,964 |
| Trabakua, Santamañazar, Mendraka y Andikoa (`santamanazarandikoa`) | General 1,734 | General 33,915 |
| Trabakua, Zengotita, Aitzu, Mallabia y Osmagain (`trabakuamallabia`) | General 17,203 | — |
| Trabakua, Zengotitagane, Erdella, Intxorta y Egoarbitza (`intxorta`) | General 35,561 | — |
| Tramos del Asto Trail de Garai, por Askako, Santa Kataline y Andikoa (`askakosantakataline`) | General 1,841 | General 27,107 |
| Vuelta al monte Oiz (`vueltaoiz`) | General 1,784 | — |

### No pasan por este cruce · 58 rutas

El trazado no atraviesa este cruce aunque pase por Zengotitagane o por otro acceso cercano.

- 7 Pago Mendi Lasterketa 16K (`7pago16`)
- 7 Pago Mendi Lasterketa 25km (`7pago`)
- Ahuntzen Mendi Lasterketa (`ahuntzen`)
- Aixola, Santamañazar, Erdella, Intxorta y Egoarbitza (`aixolaintxorta`)
- Amaraune Mendi Lasterketa (`amaraune`)
- Arantzazu – Aratz – Aizkorri – Aketegi (`arantzazuaizkorri`)
- Arteta, Asuntza y los pasos entre ambos (`artetaasuntza`)
- Arteta, Berano Nagusi y Arandoño (`artetaberanoarandono`)
- Arteta, Drogeten Iturria y San Pedro de Bidarte (`sanpedrobidarte`)
- Asuntza bira por Aginaga (`trabakua`)
- Asuntza bira por Arteta (`asuntzabira`)
- Asuntza y Mundioko Koba (`mundiokokoba`)
- Cascada de Gerea (`gerea`)
- Cascada de Uguna y hayedo de Otzarreta desde Barazar (`ugunaotzarreta`)
- Cascada y Astarloko Atxa (`astarlokoatxa`)
- Circuito Iñaki Lejarreta de Berriz (`lejarreta`)
- Garai, los canales de Arrierreka y la ermita de Urdaixa (`garaiurdaixa`)
- Gerea, las rutas desconocidas (`gereaoculta`)
- Hiru Txikiak, Urko, Oiz y Egoarbitza desde Ermua (`hirutxikiak`)
- Iturreta, Markina y Urregarai (`urregarai`)
- Iturzuri, Zengotitagane subida por la cascada de Gerea (`iturrizuri`)
- Markina, Kobaria koba, Berriatua y Larruskain (`markinakobau`)
- Markina-Xemein, Bolibar, Muniozguren y las cascadas de Gerea (`markinaurjauziak`)
- Markina-Xemein, Mallukitoko, Zapola y Puente Bolu (`mallukitoko`)
- Markina-Xemein, Santa Eufemia (`santaeufemia`)
- Oiz, Sarrionamendia, Arietzu y Mendibil (`sarrimendi`)
- Osmagain y Arietzu desde Zengotita (`arietzu`)
- Paseo por Garai y el antiguo canal de agua (`garaikanala`)
- Trabakua Mendibil (`mendibil`)
- Trabakua – Astarloko Atxa (`trabakuaastarlokoatxa`)
- Trabakua – Bajada directa a Barinaga – Iturreta (`barinagazuzen`)
- Trabakua – Barinaga – Asta – Barandiku (`astabarandiku`)
- Trabakua – DH Bide – Ermua – Lixibaeta – Arandomendi – Asuntza (`dhbide`)
- Trabakua – Mendibil, bajada por su cara noroeste (`mendibilatzetik`)
- Trabakua, Aginaga, Ixua, Kalamua y bajada a Barinaga (`ixuakalamua`)
- Trabakua, Astorkigane, Zenarruza y Bolibar (`astorkigane`)
- Trabakua, Asuntza y Urko (`urko`)
- Trabakua, Atxagarai, Kurutzegana y Ondarroa (`trabakuaondarroa`)
- Trabakua, Baldaburu, Akarregi y Bolibar (`baldaburuakarregi`)
- Trabakua, Barinaga y Iturreta (`iturreta`)
- Trabakua, cascadas de Gerea, hayedo de Iturzuri y bajada nueva a Gerea (`gereaiturzuri`)
- Trabakua, Iturreta e Iruzubieta (`iruzubieta`)
- Trabakua, Longa y las cascadas de Gerea (`longaurjauziak`)
- Trabakua, Longa, Muniozguren (`muniozguren`)
- Trabakua, Mendibil, Mallukitoki, Urregarai, Bedartzandi y Lekeitio (`lekeitio`)
- Trabakua, Mendibil, Olamendi y Arteta (`arteta`)
- Trabakua, paseo por el barrio Goita (`goita`)
- Trabakua, Urko, Kalamua, Arno y Deba (`trabakuadeba`)
- Trabakua, Urko, Kalamua, Barinaga, Iturreta y Mendibil (`barinaga`)
- Trabakua, Zengotitagane, Iturzuri y Longa (`longa`)
- Urkiola – Urkiolamendi – Anboto – Orixol – Oleta (`urkiolaanboto`)
- Urko, Egoarbitza, Santamañazar y Zengotitagane (`egoarbitza`)
- Urko, Kalamua, San Migel y Mendibil (`kalamua`)
- Zaldutrail: una ruta exigente por los montes de Zaldibar (`zaldutrail`)
- Zenarruza, Zeinka, Urregarai y Markina (`markinabolibar`)
- Zengotita, Iturzuri y Zengotitagane (`zengotitaiturzuri`)
- Zengotita, Iturzurigaina y Betzun (`betzun`)
- Zengotitagane, Axmakur y Oiz (`oiz`)

## Dos puntos diferentes más arriba en la pista

Las distancias de los encabezados corresponden a Zengotita–Osmagain. Para cada otra ruta se usan sus propios kilómetros. Se proyectó el punto sobre todos los trazados, buscando pasadas a menos de 30 m y maniobras a 60 m. Se indican los giros programados para el sentido publicado y el inverso, separados por una barra.

**Km 2,121 de Osmagain.** Las cuatro rutas sin aviso junto a la general sí tienen un giro manual en esta otra posición, entre 183 y 192 m antes de la referencia al bajar. Al invertir el recorrido queda después de la entrada. Es el aviso del 3 de diciembre de 2026 que sigue en `cruces-revisados.json`. En las nueve rutas que entran desde la general, aquí no hay un segundo giro. Antes de decidir si hay que trasladar o conservar ese aviso, comprobar si en este punto hay otra decisión real. No duplicarlo.

**Km 2,425 de Osmagain.** Pasan cerca 15 rutas. Osmagain y Trabakua–Mallabia tienen un giro a la izquierda en el recorrido publicado. Las otras 13 pasan por una curva o herradura. En concreto, la propia Zengotitagane tiene una curva a la derecha, no el giro a la izquierda de Osmagain.

| Ruta | Pista · km 2,121 | Curva o giro · km 2,425 |
|---|---|---|
| Axmakur, Iturzuri y Zengotitagane | 12,836 · giro izquierda / 12,836 · giro derecha | 12,541 · curva izquierda / 12,541 · curva derecha |
| Garai, Maguna, Axmakur y Zengotitagane | 31,422 · giro izquierda / 31,422 · giro derecha | 31,134 · curva izquierda / 31,134 · curva derecha |
| Trabakua, Barinaga, Iturreta, Bolibar, Zenarruza, Oiz y Zengotitagane | 37,347 · giro izquierda / 37,347 · giro derecha | 37,051 · curva izquierda / 37,051 · curva derecha |
| Zenarruza, San Kristobal y Zengotitagane | 29,440 · giro izquierda / 29,440 · giro derecha | 29,149 · curva izquierda / 29,149 · curva derecha |
| Trabakua – Zengotitagane – Askako – Garai – Matiena | Sin aviso en ambos sentidos | 2,218 · curva derecha / 2,218 · curva izquierda |
| Trabakua – Zengotitagane – Hayedo de Iturzuri – Bajada a Gerea y más (e-bike) | Sin aviso en ambos sentidos | 2,426 · curva derecha / 2,429 · herradura izquierda |
| Trabakua, Zengotita, Osmagain y Arietzu | Sin aviso en ambos sentidos | 2,425 · giro izquierda / 2,425 · giro derecha |
| Trabakua, Zengotitagane y Maguna | Sin aviso en ambos sentidos | 2,397 · curva derecha / 2,397 · curva izquierda |
| Zengotitagane y bajada interesante hacia Garai | Sin aviso en ambos sentidos | 2,376 · curva derecha / 2,376 · curva izquierda |
| Zengotitagane, Askako y Garai | Sin aviso en ambos sentidos | 2,429 · curva derecha / 2,429 · curva izquierda |
| Zengotitagane, Axmakur y Andikoa | Sin aviso en ambos sentidos | 2,241 · curva derecha / 2,249 · herradura izquierda |
| Zengotitagane, Iturzurigaina y San Kristobal Txiki | Sin aviso en ambos sentidos | 2,433 · curva derecha / 2,433 · curva izquierda |
| Zengotitagane, los dólmenes, Maguna y San Kristobal Txiki | Sin aviso en ambos sentidos | 2,235 · herradura derecha / 2,229 · curva izquierda |
| Trabakua, Zengotita, Aitzu, Mallabia y Osmagain | No pasa | 2,803 · giro izquierda / 2,803 · giro derecha |
| Iturzuri, Zengotitagane subida por la cascada de Gerea | No pasa | 7,274 · curva izquierda / 7,274 · curva derecha |

## Qué se comprobó

El catálogo del navegador coincide con el de la web. Se proyectaron los segmentos, incluidos los que no tienen un vértice en el cruce. Se usaron dos referencias independientes para localizar las pasadas. La primera es el tramo de la ruta pública Zengotitagane a 1.938 m. La segunda es el nodo 16628 de la red de caminos de esta revisión, unos 30 m más al sur. La distancia al nodo de los 44 pasos es inferior a 15 m. Se contrastaron los tramos de entrada y salida a ambos lados con la carretera y la pista. Coinciden los 44 pasos y las ramas en los trazados finos, en los simplificados y en los usados por el simulador.

En el control repetible se proyecta la primera referencia sobre cada segmento a menos de 40 m, se separan las visitas y se contrastan los rumbos hacia dos puntos a 100 y 140 m a cada lado. Estos umbrales son locales a la prueba. No deciden qué dice la aplicación. En `tests/referencia/pasos-osma.json` cada fila contiene el metro de referencia, rama anterior y posterior, y el metro del giro, `null` para la continuidad por la general o `pendiente` para una ausencia que no se ha aprobado. No se guarda ningún punto privado.

Se contrastaron los avisos exportados y se reprodujeron los 44 pasos en ambos sentidos a 5 km/h con el sentido ya fijado y posiciones sobre la línea. Se compararon el simulador público, el de Pro con ramales IGN y Pro con la zona BTB en lugar de la zona web. Coinciden en los 88 casos de este cruce. No se probó el servicio opcional de Valhalla en el móvil ni el audio real. No mezclar esta comprobación con el simulador rápido de GPS con ruido, que recorre ocho rutas.

## Incidencias abiertas

- **Cuatro salidas sin aviso** en el recorrido publicado y cuatro entradas sin aviso en el inverso. Antes de cambiar la aplicación, confirmar el punto y la frase en el terreno. En Garai–Maguna el primer paso sigue por carretera y el segundo sale de la pista.
- **Zengotitagane–Garai, segundo paso, km 29,051.** Al comenzar en sentido inverso 142 m antes de llegar al paso, con el servicio inicialmente orientado hacia delante, se generó «Gira a la derecha ahora» donde se sigue por la general. Al fijar el sentido inverso desde el principio no ocurrió. La lista calculada para ese paso no contiene el giro. Repetir con posiciones reales antes de cambiar el posicionamiento.
- **Zengotita–Osmagain.** En el primer paso, el giro está asignado al km 1,888, unos 43 m antes de la referencia proyectada. Comprobar si el aviso final llega demasiado pronto. A continuación, izquierda en el km 2,425. Hay cuatro órdenes en unos 49 m entre los km 2,889 y 2,938. Revisar sobre el terreno si representan cuatro decisiones.
- **Mendibil por la cara noroeste.** En el km 1,894 se anuncia el roble a 5 km/h. A 18 y 40 km/h se mantiene «Sigue por la izquierda ahora», pero en la reproducción del tramo desde el metro 1640 falta el hito. Es otro cruce distinto del de Osma.

## Fallo corregido en las pruebas

Al exportar los giros después de recorrer todo el catálogo, el simulador reutilizaba la última ruta seleccionada para aplicar correcciones manuales. Se reprodujo invirtiendo el orden de Osmagain y Gerea–Iturzuri. Con el catálogo original, el cambio de selección alteró la entrada simulada en 60 de las 86 rutas de Pro. Ahora se captura el envío al puente durante el cálculo de cada ruta. Además se conserva el hito de voz opcional, antes descartado al guardar solo los cinco números. Las pruebas fallaban con la exportación antigua. No se ha reescrito la referencia histórica ni se han relajado los límites. Con señal limpia el simulador rápido incluye ahora 404 cruces en la pública y 447 en la Pro. Con ruido de bosque aparecen diferencias de un aviso tardío en algunas velocidades frente a la medición anterior. Quedan dentro de la tolerancia existente. Los totales antiguos se obtuvieron con entradas diferentes y no miden mejoras del motor.

Desde la raíz, tras configurar `RUTAS_MALLABIA`, cada orden valida las pasadas de todo el catálogo, los giros seleccionados, 11 secuencias de voz y después la simulación rápida.

```bash
python3 scripts/simula-campo.py --rapido --candado
python3 scripts/simula-campo.py --rapido --candado --pro
```

Para repetir las 88 aproximaciones con el sentido ya fijado, a 5 km/h, usa la prueba ampliada. Se empieza a 142 m de cada paso y se envía una posición por segundo con precisión declarada de 5 m. Se verifican el preaviso, la orden de ejecución y el silencio en el tramo. En ambas variantes coinciden 80 casos y quedan 8 pendientes, los cuatro cruces de pista en los dos sentidos.

```bash
python3 tests/voz_osma.py
python3 tests/voz_osma.py --pro
```

La prueba de frases usa el servicio de Java sin sintetizador. Distingue el preaviso de la orden de ejecución. Las ausencias pendientes se enumeran y no cuentan como aciertos. Cuando el autor las valide, registrar el metro del giro en lugar de `pendiente`. Para revertir esta revisión basta con revertir el cambio de las pruebas y la documentación. La publicación del navegador no está autorizada por esta revisión.
