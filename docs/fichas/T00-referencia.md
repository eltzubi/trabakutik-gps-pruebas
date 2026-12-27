# T00 · Referencia inicial (27 dic 2026)

**Motor de referencia:** commit `9642f67` de este repositorio (Pro 1.2.60). Rutas y mapa: `rutas-mallabia` `368ae5b8`, 86 rutas, dos sentidos.

| Qué | Referencia | De dónde sale |
|---|---|---|
| Cruces revisados con el autor | 61 de 61 bien | `avisos-referencia.cjs` |
| Avisos en total | 10.247 | `tests/referencia/avisos.json` |
| Marcas ✋ del autor | `tests/referencia/marcas-estado.json` | `marcas-campo.cjs` |

Con GPS malo, simulado, las 86 rutas, reglas de la pública:

```
Publica, 86 rutas en los dos sentidos
GPS      km/h  cruces  omitidos  tarde  repet.  «fuera»    (s)  al reves    (s)
bosque      5    5105       128    851      82      304   3975       293  73870
bosque     18    5105        21    136       3       68    797        22   1621
bosque     40    5105        14    252       4       34    295        19    391
saltos      5    5105       154    319      83       24    177      2856 123166
saltos     18    5105        36     90      69        5     24       818   7839
saltos     40    5105        23    220      41        0      0       341   2456
```

**No es una medida de aciertos del mapa:** el simulador da por bueno cada aviso calculado y mira si llega, cuándo y cuántas veces.
**SIN DATOS:** batería, tiempo de cálculo en el móvil, duración real de la voz y retraso del GPS. Hacen falta salidas reales.
