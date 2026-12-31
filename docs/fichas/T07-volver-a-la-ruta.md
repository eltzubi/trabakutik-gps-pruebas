# T07 · Volver a la ruta (31 dic 2026)

**Pedido del autor:** «si atajo y más adelante entro, debería saber el sentido de la ruta antes de entrar, nada más aproximarme.
Donde la ruta diría a la izquierda, si aparezco del atajo de frente, debería indicar gira a la derecha. Quiero que sepa dónde voy aunque
vaya fuera de ruta».

**Fallo, demostrado con el código de producción** (`scripts/test-native-turns.py --replay`, recorridos inventados, igual en la pública
y en la Pro; revisado con GPT el mismo día):
- Volviendo a la ruta al revés cerca de un cruce: en el mismo segundo de «De nuevo en la ruta» decía «Gira a la derecha ahora» y
  luego «En 50 metros, gira a la derecha» alejándote; el sentido se corregía a los 9 s.
- Pasarse un cruce y volver a él, andando o parado 15 s: no repetía por dónde seguir.
- Llegar al cruce de frente desde un atajo, donde la ruta gira a la izquierda: la pública dice «Gira a la izquierda ahora», al revés.

**Cambio** (solo la Pro, con interruptor «Giro al volver a la ruta», encendido de serie): la regla en `especificacion-avisos.md` §5b4.

| Caso (5 m/s, GPS limpio) | Pública | Pro con T07 |
|---|---|---|
| De frente al cruce desde un atajo (la ruta gira a la izquierda) | «Gira a la izquierda ahora» al entrar | «Al llegar a la ruta, gira a la derecha», 5 s antes |
| Pasarse el cruce y volver | nada | «Al llegar a la ruta, gira a la izquierda», 5 s antes |
| Volver al revés cerca del cruce | dos giros falsos | ninguno; «Vas en sentido inverso» |
| Volver al revés lejos del cruce | bien | bien, igual |

| Comprobación | Resultado | Estado |
|---|---|---|
| Prueba fija `vueltaALaRuta()` (pública igual, interruptor apagado igual) | pasa | OK |
| `simula-campo --rapido --candado --pro` (GPS limpio, bosque, saltos, cortes) | nada empeora | OK |
| Batería entera | verde | OK |
| Campo | sin hacer | PEND |

**Estado: EXPERIMENTAL PRO. Publicación: NO.**

**Limitaciones:** el sentido «que quieres seguir» es el que llevabas al salir; si sales queriendo darte la vuelta, el giro de antes de
entrar te lleva en el sentido de antes, y luego `decideSentido` lo corrige cuando avanzas. Parado sin rumbo de los últimos 15 s no dice
lado. El punto de entrada se calcula en línea recta por tu rumbo: por un camino que se curva justo antes de la ruta puede elegir otro
punto. Recorridos inventados, no de campo: falta probarlo en el móvil.
