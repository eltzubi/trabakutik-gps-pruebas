# Plan de mejora del motor (propuesta del autor, 27 dic 2026)

Los criterios son suyos: conservar lo que funciona, no duplicar, no tocar reglas generales por un error aislado, primero la
Pro, y a la pública solo lo verificado. Estado mirado en el código ese día.

| Punto | Estado | Dónde / qué falta |
|---|---|---|
| 1. Posicionamiento | **Hecho en lo básico** | `NavigationMetrics.project`: precisión, rumbo, avance previsto, tramos de sentido contrario y posición ambigua. Falta medirlo con caminos paralelos |
| 2. Cruces y ramales | **En marcha** | OSM, trazado, marcas ✋ y, en la Pro, los ramales del IGN (§3c de la especificación). Falta el nivel de confianza por aviso |
| 3. Doble motor | **Primera pasada hecha** | BRouter, GraphHopper y Valhalla sobre las 86 rutas, fuera de la app (`estudio-otros-navegadores.md` §5). Encontró Donagarai y los lados contrarios. Quedan sin mirar los sitios donde los tres avisan y nosotros no |
| 4. Aprendizaje supervisado | **Hecho a medias** | `ObservacionesCruces` y `DesvioConVuelta` en la Pro apuntan; nada se aplica solo. Falta que proponga la corrección |
| 5. Anticipación de los avisos | **Hecho por velocidad** | Todo en segundos; las curvas de la Pro cuentan además la frenada. No cuentan la pendiente ni la aceleración |
| 6. Desvíos | **Hecho en lo básico** | `checkDeviation`, `ConfirmaRamal`, `decideSentido`, `ToleranciaRotonda` |
| 7. Recuperar la ruta | **Falta** | Hoy solo dice a cuántos metros y hacia dónde está |
| 8. Batería | **Falta medir** | El GPS va fijo a 1 s. Sin medir el gasto en una salida real no se toca |
| 9. Pruebas | **Hecho, y crece** | `scripts/bateria.sh`; los dos sentidos y también como la Pro |

Orden propuesto: 3 (lo que queda sin mirar), 2 (confianza), 7. El 8 necesita una salida larga con el gasto apuntado.
