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
- **Un lado que contradice el giro real** de la ruta en el nodo (≥ 60° en 30 m, y < 130°) no se dice: se
  decide por la forma (3 dic 2026).
- Al reves, se usan los avisos calculados al revés, nunca el lado dado la vuelta.
- **Zigzag** (16 dic 2026, marca del autor en Elorrio): si `decideCruce` calla en un cruce de **3 ramas o
  más** que está a **25 m o menos** (`ZIGZAG_M`) después de un «gira» a un lado, y ahí la ruta tuerce **20°
  o más** (`ZIGZAG_GIRO`) al lado contrario, con otra rama a 45–135° del primer lado, se dice **«gira»** a ese
  lado. El servicio lo encadena: «gira a la izquierda y enseguida a la derecha».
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

## 4. Rotondas (`ROT_*`)
- Dentro = a menos de radio + **10 m** (`ROT_MARGEN`). Se cuentan las salidas con los datos de OSM
  («toma la 2.ª salida»); recto si el giro es < **35°** (`ROT_RECTO`); vuelta de **150°** o más.
- **Sin salida conocida**: solo se calla por debajo de **25°** (`ROT_SIN_SALIDA`). Pasar recto por una
  rotonda sin salida conocida **no se avisa** (decisión del 2 de diciembre).
- Al encadenar un giro con una rotonda próxima, la frase anticipa la salida numerada si es válida
  en el sentido de marcha. Cuando no puede incluirla o la voz no acepta la frase, la rotonda conserva
  su aviso independiente. El aviso final en el sitio se mantiene.

## 5. Subidas (`NavigationMetrics`)
- Empieza una subida si en los próximos **200 m** se sube el **10 %** o en el próximo **kilómetro** el **5 %**;
  si solo la ve la regla del kilómetro, el aviso se mueve hasta donde los siguientes **150 m** llegan al **3 %**
  (tope 1.000 m). Acaba al perder **25 m** desde lo más alto. Solo se canta si sube **60 m** o mide **600 m**.
- Al cambiar de ruta **no hay avisos de giro hasta que llega el trazado fino** (3 dic 2026); si no llega,
  se avisa con el general como antes.

## 6. Lo que se comprueba solo (sin marcas del autor)
`node scripts/auditoria-avisos.cjs --cruces` recorre las 82 rutas y cuenta, sobre los nodos de OSM que las
ramas explican, cuántos pasos cambian de vía con giro ≥ 45° **sin aviso a 40 m**, y qué rotondas se recorren
sin aviso de rotonda. El 14 de diciembre de 2026: **6.160 pasos, 1.068 con cambio de vía, 28 sin aviso
(2,6 %)**; **45 rotondas, 13 sin aviso de rotonda** (3 de ellas rectas, que por la sección 4 se callan).
Los dos conjuntos pueden solaparse. Están apuntados en `tests/referencia/auditoria-cruces.json` y **solo
pueden bajar** (`--candado`, ya en la batería).

## 7. Lo que NO está cubierto (y por qué)
- **Dejar una carretera por un camino que no está en OSM** (km 1,77 de «Zengotitagane, Axmakur y
  Andikoa»): sin nodo, solo avisa el giro de 130° en 12 m. Pendiente de una regla propia, con medida de
  cuántos avisos nuevos mete en las 77 rutas.
- Los **40 huecos** de la sección 6, uno a uno.
- El servicio nativo de Android y la lógica de la página se han leído solo en los puntos de arriba.
