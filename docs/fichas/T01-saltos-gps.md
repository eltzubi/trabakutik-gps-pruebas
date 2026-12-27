# T01 · Un salto del GPS no te da la vuelta (27 dic 2026)

**Fallo:** el GPS salta 60 m hacia delante y vuelve. El de ida no se apuntaba y el de vuelta restaba 60 m de golpe: el navegador
creía que ibas al revés y cambiaba el lado de los giros. **Cambio:** cada paso cuenta, como mucho, 3 m + el doble de lo que recorres a tu
velocidad (`decideSentido`, en el servicio y en la página).

Referencia: `T00-referencia.md`. Candidato, como la Pro, las 86 rutas:

```
Pro, 86 rutas en los dos sentidos
GPS      km/h  cruces  omitidos  tarde  repet.  «fuera»    (s)  al reves    (s)
bosque      5    5881        84    978      30      304   3975        61  36983
bosque     18    5881        18    143       0       68    797        11    803
bosque     40    5881        10    261       4       34    295        15    141
saltos      5    5881        12    343       0       24    177         1     49
saltos     18    5881        24     92       3        5     24        26   1078
saltos     40    5881        16    223       9        0      0        39    863
```

La Pro lleva además los ramales del IGN y por eso tiene más cruces: «omitidos» y «tarde» no se comparan uno a uno con T00. En ocho
rutas medidas con las mismas reglas antes y después, ninguna columna empeora más de un aviso (`saltos 18`: tarde 8 → 9).

| Umbral | Resultado | Estado |
|---|---|---|
| U09 falsos cambios de sentido, caso de regresión | 0 | OK |
| U09 en simulación, 86 rutas | quedan 61 con GPS de bosque andando (eran 293) y 1 con saltos (eran 2.856) | por mejorar |
| U10 vueltas reales detectadas | 320 de 320, recta sintética; andando con 9 m de ruido, a 35 m de media (antes 33) | OK en simulación |
| U33–U35 grabación y GPX | no se tocan | OK |
| U47 pública | apagado: no tiene el interruptor | OK |
| U49 reversible | interruptor «Ignorar saltos del GPS» en «Avisos y aprendizaje» de la Pro | OK en pruebas, falta en el móvil |
| Campo | sin hacer | PEND |

**Estado: EXPERIMENTAL PRO. Publicación: NO.**

**Limitaciones:** los saltos son inventados (60 m, 3 s, cada 5 min, y el GPS diciendo que va bien). Lo que queda está en rutas que van y
vuelven por el mismo sitio o muy cerca (Markina-Bolibar, Elgetabira, Mundioko Koba): ahí se queda al revés mucho rato. Es lo siguiente de T01.
