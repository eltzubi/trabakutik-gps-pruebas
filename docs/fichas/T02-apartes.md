# T02 · Apartarse y volver no es recorrido (28 dic 2026)

**El autor, con dos fotos de la Vuelta a Oiz:** «doy giros sobre mí mismo en pocos metros para ver el paisaje… no es un recorrido en sí».
**Por qué no se veía:** `nudosDe` (22 nov) solo miraba 20 m a la redonda y solo callaba curvas. La vuelta a la caseta son 45 m.

**Lo que se probó y no vale:** callar por la sola forma del trazado. Un desvío corto tiene la misma forma que una curva de vaguada: quitaba
689 avisos y 121 cruces. Y con los lazos cerrados, 361 avisos y 119 cruces.

**Lo que queda:** el mapa decide (cuadros de la app). De 228 sitios con esa forma y algún aviso, en 60 el camino va recto, sin doblar 40°, y el track anda
al menos un 25 % más: se callan (`apartes`, 41 rutas o menos). En 78 el camino dobla de verdad y en 90 el mapa no contesta: **no se tocan**.
Para las rutas sin revisar (importadas o propias), solo los lazos cerrados que siguen de frente, y solo curvas.

| Umbral | Estado |
|---|---|
| U01, U02 | OK: cruces revisados y marcas en la batería |
| U04 omitidas | los cruces callados lo están porque el camino del mapa va recto; falta el terreno |
| U28 | OK: `tests/apartes.test.cjs` y siete marcas ✋ |
| U47 | OK: la regla y los `apartes`, solo la Pro. Las siete marcas del autor, en las dos |
| Campo | PEND |

**Estado: EXPERIMENTAL PRO.** Pendiente: dos ramales seguidos al mismo lado («gira a la izquierda» y el segundo no se coge), que hoy está
resuelto solo en km 23,69 de la Vuelta a Oiz y en San Cristobal-Oiz.
