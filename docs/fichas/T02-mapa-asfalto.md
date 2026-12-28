# T02 · Con el mapa encendido se callaba «Dejamos el asfalto» (28 dic 2026)

**Fallo (campo, el autor):** Zengotitagane, km 1,94, al dejar la carretera general por la pista: ningún aviso. **Causa:** a Valhalla se le
pregunta como a un coche y no dice nada al entrar en una pista; y la app quitaba el aviso nuestro de esa carretera, aunque lo hubiera puesto el autor.

Referencia: `d4646ea`. Medido con los cuadros que baja la app y sus mismas peticiones, las 86 rutas, ida y vuelta (848 trozos, 3 sin respuesta):

| Con el mapa encendido | Antes | Ahora |
|---|---|---|
| Avisos de asfalto puestos a mano que se quedan mudos | 33 de 34 | 0 |
| Avisos puestos a mano que se quedan mudos | 33 de 155 | 0 |
| Cruces revisados bien | 51 de 61 | 60 |
| Marcas ✋ de rutas publicadas bien | 27 de 32 | 30 |
| Avisos en total | 10.300 | 10.523 |

El que sigue mal (Elgetabira km 35,70) sale igual con el mapa apagado en esta medida; en `avisos-referencia.cjs` cuenta como bien.

| Umbral | Estado |
|---|---|
| U01, U02, U04 | OK en los casos validados |
| U03 falsos avisos | SD: hay 223 avisos más, casi todos donde empieza o acaba la carretera, sin comprobar en el terreno |
| U28 prueba | OK: `tests/mapa.test.cjs` |
| U47 pública | OK: la pública no tiene este mapa |
| U49 reversible | OK: interruptor «Indicaciones con mapa» |
| Campo | PEND |

**Estado: EXPERIMENTAL PRO. Publicación: NO.**

**Corrección del mismo día:** 8 de aquellas rutas no salen de la carretera ahí, y su aviso puesto a mano era falso (16 de los 34, ida y vuelta). Quitados;
ver `docs/decisiones.md`.
