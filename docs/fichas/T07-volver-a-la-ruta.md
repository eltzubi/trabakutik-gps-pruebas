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

**Revisión con GPT del código (31 dic 2026, segunda):** confirmados y corregidos: el aviso llegaba 13–14 s antes andando (se medía
hasta 10 m de la ruta, no hasta donde entras); un intento sin frase gastaba el aviso; apagar el interruptor a mitad dejaba los giros
callados; al entrar ya siguiendo la ruta no se callaban los giros que el atajo dejó atrás. Medido después, del aviso al cruce: 16 s a
1 m/s (los últimos 16 m), 12 s a 5 km/h, 5 s a 18 km/h, 6 s a 40 km/h, 5 s a 72 km/h. simula-campo de la Pro, bosque andando: 77 avisos
tarde (78 con la primera versión, 75 sin T07, margen 78,75).

**Tercera revisión (GPT, ronda 2):** confirmado con prueba y corregido: andando y entrando en diagonal (38°) saltaba «de nuevo en
la ruta» sin decir el giro; una parada en el cruce gastaba el plazo; un acercamiento a 8 m antes del cruce de verdad podía elegir el
tramo equivocado. Pruebas nuevas: diagonal a 38°, 45° y 60° andando; parada de 40 s y seguir al revés. Del aviso al cruce,
perpendicular: 14 s a 1 m/s, 10 s a 5 km/h, 6 s a 18 y 40 km/h, 5 s a 72 km/h; siempre antes del regreso.

**Cuarta tanda (ronda 3 de GPT):** corregido: el aviso se corrige una vez si el atajo tuerce hacia otra entrada con el giro al
otro lado (prueba que falla sin el arreglo); el alcance de búsqueda nunca baja de 120 m (diagonal con GPS de 30 m; la prueba no
reproduce el fallo con 40 m, se deja como guarda); un corte de señal no gasta el plazo; la posición del regreso ya es la primera
referencia. Pruebas que fallan sin su arreglo: atajo que tuerce, corte de 60 s sin señal, y a 72 km/h el giro a 30 m de la entrada. No aceptado: «pasar a 2 m de un tramo no es cruzarlo» — a 2 m ese tramo se pisa (el regreso salta a 11 m) y el giro
para seguirlo desde ahí es el bueno.

**Límites que quedan:** con precisión de 20–35 m andando despacio puede no haber rumbo propio en 15 s y entonces no dice nada; la
cuerda de 20 m con dos codos seguidos; si al vencer el plazo el GPS es malo, puede volver el sentido viejo hasta que `decideSentido`
lo corrija; `maxFuera` y el rumbo no filtran saltos.

**Estado: EXPERIMENTAL PRO. Publicación: NO.**

**Limitaciones:** el sentido «que quieres seguir» es el que llevabas al salir; si sales queriendo darte la vuelta, el giro de antes de
entrar te lleva en el sentido de antes, y luego `decideSentido` lo corrige cuando avanzas. Parado sin rumbo de los últimos 15 s no dice
lado. El punto de entrada se calcula en línea recta por tu rumbo: por un camino que se curva justo antes de la ruta puede elegir otro
punto. Recorridos inventados, no de campo: falta probarlo en el móvil.
