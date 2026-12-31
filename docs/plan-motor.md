# Plan de mejora del motor (T01–T11, del autor, 27 dic 2026)

Sus condiciones: no sustituir el motor ni quitar reglas consolidadas sin una mejora medida; **primero la Pro**, y a la
pública solo lo verificado; una tarea por rama; antes de cada una, leer `decisiones.md` y `especificacion-avisos.md`.
El estado está mirado en el código, no de memoria. Orden: el suyo.
Las condiciones para aprobar, en `plan-maestro.md`; el resultado de cada tarea, en `fichas/`.

| Tarea | Estado | Qué hay y qué falta |
|---|---|---|
| **T00** Referencia | **Hecha en simulación** | `fichas/T00-referencia.md`. Batería, voz y móvil, sin datos |
| **T10** Banco de pruebas | **Hecho, y crece** | `scripts/simula-campo.py`: el servicio de verdad por las rutas en los dos sentidos, a 5, 18 y 40 km/h, con GPS limpio, normal, de bosque, con saltos y con cortes. Cuenta avisos perdidos, tarde y repetidos, falsos «fuera» y falsas vueltas. Está en la batería con candado. Falta: el retraso del GPS y de la voz |
| **T03** Segundo motor observando | **Fuera de la app, hecho; dentro, falta** | BRouter, GraphHopper y Valhalla sobre las 86 rutas (`estudio-otros-navegadores.md` §5). Encontró Donagarai y los lados contrarios. Quedan sitios donde los tres avisan y nosotros no |
| **T02** Cruces y ramales | **En marcha** | OSM, trazado, marcas ✋ y, en la Pro, los ramales del IGN. Falta el nivel de confianza por aviso |
| **T01** Posicionamiento | **Primera mejora, en la Pro** | Un salto del GPS ya no te da la vuelta (`decideSentido`). Quedan los falsos sentidos contrarios con GPS de bosque en caminos que pasan cerca |
| **T04** Aprendizaje | A medias | `ObservacionesCruces` y `DesvioConVuelta` apuntan; nada se aplica solo. Falta que propongan la corrección |
| **T06** Desvíos | Básico | `checkDeviation`, `ConfirmaRamal`, `DesvioConVuelta`, `ToleranciaRotonda`. Con GPS de bosque hay falsos «fuera»: ya se cuentan |
| **T05** Tiempo de los avisos | Por velocidad | Las curvas de la Pro cuentan la frenada. No cuentan pendiente ni aceleración |
| **T07** Volver a la ruta | **Experimental Pro** (31 dic 2026) | Mapa libre y regreso automáticos con el ramal real. Fichas `T07-navegacion-dinamica.md` y `T07-volver-a-la-ruta.md`. Falta el campo |
| **T08** Rendimiento | Falta medir en móvil | `project` recorre toda la ruta en cada posición |
| **T09** Batería | Falta medir | Sin el gasto de una salida real no se toca |
| **T11** Versiones | Siempre | Rama por tarea, Pro primero, batería en verde, y cada cambio se puede revertir solo |
