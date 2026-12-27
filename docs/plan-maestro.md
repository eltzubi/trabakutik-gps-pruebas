TRABAKUTIK GPS

Plan maestro de evolución, validación y aceptación del motor de navegación

1. Objetivo general

Mejorar progresivamente la precisión, fiabilidad, inteligencia y rendimiento del motor de navegación de Trabakutik GPS, conservando todas las funcionalidades previamente consolidadas.

No reescribir el navegador desde cero ni sustituir el motor actual sin demostrar una mejora objetiva.

El desarrollo experimental se realizará inicialmente sobre Trabakutik Pro. La versión Pública recibirá únicamente mejoras verificadas.

Repositorio de referencia: "eltzubi/trabakutik-gps-pruebas".

Antes de comenzar cualquier modificación, revisar el código actual, "docs/decisiones.md", "docs/especificacion-avisos.md" y las pruebas existentes.

---

2. Tareas técnicas

T00. Establecimiento de la referencia inicial

Prioridad: crítica.

- Identificar la versión y commit de referencia.
- Registrar el catálogo de rutas y fuentes cartográficas.
- Analizar todas las rutas disponibles en ambos sentidos.
- Registrar avisos correctos, incorrectos, omitidos, tardíos y duplicados.
- Registrar errores de dirección, posicionamiento y desviación.
- Medir rendimiento y consumo energético.
- Establecer resultados reproducibles para comparar futuras modificaciones.

T01. Posicionamiento avanzado sobre el track

Prioridad: crítica.

- Revisar "NavigationMetrics.java" y "09-navegacion.js".
- Estudiar un algoritmo de posicionamiento mediante múltiples candidatos y posiciones consecutivas (map matching).
- Valorar distancia al track, precisión GPS, rumbo, velocidad y continuidad.
- Analizar el histórico reciente de posiciones.
- Evitar saltos entre segmentos paralelos.
- Evitar cambios de sentido falsos.
- Reconocer cambios reales de sentido.
- Mejorar la navegación en zigzags, herraduras y rutas de ida y vuelta.
- Separar el posicionamiento para navegar de las coordenadas originales de grabación del GPX.

T02. Motor avanzado de cruces y ramales

Prioridad: crítica.

- Revisar "08-cruces.js", "08a-adaptador-nucleo.js" y "ConfirmaRamal.java".
- Ampliar la integración de caminos del IGN y OpenStreetMap.
- Detectar duplicidades e inconsistencias entre fuentes.
- Analizar la geometría del GPX.
- Analizar los rumbos de llegada, salida y ramales alternativos.
- Valorar la continuidad de los caminos.
- Distinguir curvas, cruces, bifurcaciones, herraduras y continuidad de vía.
- Asignar un nivel de confianza a cada maniobra del nuevo módulo.
- Considerar ambos sentidos independientemente.
- Conservar las correcciones manuales verificadas.
- Evitar modificar reglas generales para solucionar errores aislados de una ruta.

T03. Segundo motor en modo observación

Prioridad: crítica.

- Desarrollar un módulo independiente de interpretación de maniobras.
- Ejecutarlo en paralelo al motor actual, inicialmente en Trabakutik Pro.
- Impedir que emita instrucciones o altere la navegación mientras permanezca en observación.
- Comparar los resultados de ambos motores.
- Registrar discrepancias de dirección, tipo de maniobra, distancia y confianza.
- Identificar cruces omitidos y avisos innecesarios.
- Comparar ambos motores mediante simulaciones y pruebas reales.
- Permitir activar y desactivar el segundo motor independientemente.
- Medir su impacto sobre el rendimiento y la batería.

La coincidencia entre ambos motores no demuestra por sí sola que la instrucción sea correcta.

T04. Evolución del aprendizaje supervisado

Prioridad: alta.

- Revisar "08b-aprendizaje.js" y "ObservacionesCruces.java".
- Ampliar el sistema actual de observaciones.
- Clasificar errores por tipo, recurrencia y calidad de datos.
- Identificar patrones comunes entre rutas.
- Distinguir errores particulares de errores generales.
- Generar candidatos a corrección con evidencia y confianza.
- Exigir validación antes de aplicar cambios.
- Evitar correcciones automáticas basadas en observaciones no verificadas.
- Permitir exportar informes de diagnóstico.
- Mantener la privacidad de los registros.

T05. Optimización temporal de avisos

Prioridad: alta.

- Revisar "TrackingService.java" y "CurvaBici.java".
- Medir la duración real de las locuciones.
- Analizar el retraso de las posiciones GPS.
- Considerar velocidad, aceleración, desaceleración y pendiente.
- Mejorar la anticipación en descensos rápidos.
- Mejorar la gestión de cruces consecutivos.
- Priorizar cruces y ramales frente a información secundaria.
- Evitar locuciones tardías, duplicadas o superpuestas.
- Mantener los avisos de curvas independientes de los cruces.

T06. Detección avanzada de desvíos

Prioridad: alta.

- Revisar "FiltroDeriva.java", "ConfirmaRamal.java", "DesvioConVuelta.java" y "TrackingService.java".
- Diferenciar desviaciones reales de errores de precisión.
- Analizar la evolución de la distancia al track.
- Detectar la entrada en un ramal incorrecto.
- Evitar falsos positivos en rotondas, caminos anchos y caminos paralelos.
- Confirmar correctamente las reincorporaciones.
- Evitar bloqueos de navegación después de recuperar el recorrido.

T07. Reincorporación inteligente

Prioridad: alta.

- Localizar posibles puntos de reincorporación.
- Evaluar las alternativas mediante la red de caminos conocida.
- Diferenciar retrocesos, atajos y reincorporaciones.
- Mostrar las alternativas sin modificar automáticamente el GPX.
- No recomendar caminos cuya existencia o conexión no pueda determinarse.
- Respetar las restricciones conocidas.
- Permitir recuperar siempre la navegación original.

Las alternativas no garantizan la transitabilidad real del camino.

T08. Optimización del rendimiento

Prioridad: media.

- Medir el tiempo de posicionamiento y cálculo de maniobras.
- Estudiar índices espaciales.
- Evitar recorrer innecesariamente todos los segmentos del GPX en cada actualización.
- Reducir cálculos repetidos.
- Optimizar el tratamiento de rutas largas.
- Revisar el consumo de memoria.
- Medir el impacto de ejecutar ambos motores simultáneamente.
- Mantener resultados equivalentes cuando una modificación sea exclusivamente de rendimiento.

T09. Optimización de batería

Prioridad: media.

- Establecer una referencia de consumo en condiciones reales.
- Medir por separado navegación, grabación, pantalla y mapas.
- Estudiar el muestreo adaptativo del GPS.
- Mantener alta precisión cerca de cruces, ramales y descensos rápidos.
- Verificar el funcionamiento con pantalla bloqueada.
- Evitar pérdidas de puntos en las grabaciones.
- Comparar el consumo antes y después de cada modificación.

T10. Banco de pruebas y simulador de regresiones

Prioridad: crítica.

- Utilizar las pruebas y simuladores existentes.
- Ampliar "scripts/bateria.sh" y las pruebas de navegación nativa.
- Incorporar errores reales confirmados.
- Simular imprecisión GPS, saltos de posición y pérdidas de señal.
- Ejecutar todas las rutas disponibles en ambos sentidos.
- Comparar el motor anterior con cada candidato.
- Medir avisos correctos, incorrectos, omitidos, tardíos y duplicados.
- Generar informes automáticos de diferencias.
- Bloquear la integración ante regresiones no justificadas.
- Mantener casos de validación independientes de los utilizados para ajustar parámetros.
- Añadir pruebas que demuestren que detectan los errores que pretenden impedir.

T11. Control de versiones y despliegue seguro

Prioridad: crítica y permanente.

- Desarrollar cada mejora en una rama independiente.
- Mantener las funciones experimentales desactivadas por defecto en la Pública.
- Evitar modificar simultáneamente múltiples reglas de navegación.
- Documentar cada decisión y sus resultados.
- Compilar Trabakutik Pro para pruebas reales.
- Integrar en la Pública únicamente mejoras verificadas.
- Mantener la posibilidad de revertir cada modificación.
- Aprobar únicamente el código exacto que haya sido evaluado.

---

3. Tabla maestra de requisitos obligatorios

Los requisitos obligatorios protegen la estabilidad, fiabilidad e integridad del navegador.

El incumplimiento de cualquiera de ellos, cuando sea aplicable, bloqueará la aprobación.

ID| Indicador| Umbral| Definición operativa
U01| Regresiones no justificadas| 0| Ningún comportamiento previamente validado podrá empeorar sin justificación técnica expresamente aprobada.
U02| Errores de dirección| 0| Ninguna indicación izquierda/derecha ni salida de rotonda incorrecta en los casos validados.
U03| Incremento de falsos avisos| 0| No superar los avisos innecesarios del motor de referencia sobre los mismos recorridos.
U04| Incremento de maniobras omitidas| 0| No aumentar las omisiones de maniobras necesarias y confirmadas.
U06| Avisos duplicados| 0| No repetir injustificadamente instrucciones de una misma maniobra.
U07| Confianza de maniobras| 100 %| Cada maniobra del nuevo módulo incluirá nivel de confianza y procedencia de datos.
U09| Cambios de sentido falsos| 0| No invertir el sentido por ruido GPS o proximidad de otros segmentos en casos validados.
U12| Incremento de desvíos no detectados| 0| No aumentar los desvíos reales que pasan inadvertidos.
U14| Incremento del retraso de detección| ≤ 1 s| El P95 del retraso adicional, comparando los mismos desvíos, no superará un segundo.
U15| Reincorporaciones correctas| 100 %| Reconocer todas las reincorporaciones confirmadas en los casos validados.
U16| Bloqueos tras reincorporación| 0| Restablecer correctamente la navegación y los avisos al recuperar la ruta.
U17| Alternativas de reincorporación conectadas| 100 %| Proponer únicamente recorridos conectados según la red de caminos y sus restricciones conocidas.
U21| Superposiciones de voz| 0| No superponer ni interrumpir locuciones perdiendo información importante.
U22| Alteración del motor principal| 0| El segundo motor en observación no podrá modificar las instrucciones ni el estado de navegación.
U23| Registro de discrepancias| 100 %| Registrar todas las diferencias detectadas por el comparador de motores.
U24| Cobertura del doble motor| 100 %| Comparar ambos motores sobre todas las rutas del catálogo de evaluación, en ambos sentidos.
U26| Correcciones automáticas sin validar| 0| Ninguna observación podrá modificar directamente las instrucciones.
U27| Trazabilidad de correcciones| 100 %| Cada propuesta incluirá evidencia, motivo, origen, versión y pruebas.
U28| Reproducción de errores confirmados| 100 %| Cada error confirmado dispondrá de una prueba o registro reproducible antes de considerarse corregido.
U30| Alteraciones por optimización| 0| Las optimizaciones exclusivamente de rendimiento conservarán resultados de navegación equivalentes.
U31| Bloqueos en simulación| 0| Ningún cierre inesperado, interrupción injustificada o bloqueo.
U32| Interrupciones con pantalla bloqueada| 0| Mantener activos GPS, grabación y avisos durante las pruebas correspondientes.
U33| Pérdidas de grabación| 0| No introducir pérdidas de posiciones GPS aceptadas, segmentos ni registros.
U34| Integridad del GPX original| 100 %| Conservar el archivo original sin modificaciones automáticas.
U35| Integridad de coordenadas GPS| 100 %| No sustituir las coordenadas originales aceptadas para grabación por las ajustadas para navegar.
U37| Número de pruebas de batería| ≥ 3 pares| Realizar tres pruebas de referencia y tres del candidato en condiciones equivalentes.
U39| Empeoramiento de navegación o grabación| 0| El ahorro energético no podrá perjudicar la precisión, los avisos ni la calidad del GPX.
U40| Pruebas obligatorias superadas| 100 %| Superar todas las pruebas aplicables sin excluir resultados fallidos.
U41| Cobertura de rutas| 100 %| Analizar todas las rutas del catálogo fijado al inicio de la evaluación.
U42| Sentidos evaluados| 2 por ruta| Evaluar independientemente los sentidos original e inverso, respetando las restricciones conocidas.
U43| Informes comparativos| 100 %| Cada candidato dispondrá de una comparación con la versión de referencia.
U44| Regresiones pendientes| 0| No publicar con regresiones confirmadas sin resolver o sin aprobación expresa.
U45| Trazabilidad del desarrollo| 100 %| Vincular cada cambio funcional a una tarea técnica.
U46| Documentación de resultados| 100 %| Documentar cambios, motivos, pruebas y resultados.
U47| Funciones experimentales en Pública sin validar| 0| Ninguna función experimental se activará sin validación previa.
U48| Publicaciones sin validar| 0| No distribuir compilaciones que incumplan las pruebas obligatorias.
U49| Cambios irreversibles| 0| Cada cambio podrá revertirse o desactivarse mediante un mecanismo comprobado.
U50| Exposición no autorizada de datos privados| 0| No compartir registros personales ni coordenadas privadas sin autorización.

Total: 38 requisitos obligatorios.

---

4. Tabla maestra de objetivos medibles

Los objetivos permiten cuantificar la evolución del motor.

Un objetivo pendiente no constituye necesariamente una regresión, pero mantiene la tarea correspondiente en validación hasta demostrar la mejora prevista.

ID| Indicador| Objetivo| Definición operativa
U05| Cruces importantes omitidos| −30 %| Reducir las omisiones confirmadas respecto al motor de referencia.
U08| Saltos incorrectos entre segmentos| −50 %| Reducir los cambios indebidos de posición entre tramos cercanos.
U10| Detección de cambios reales de sentido| ≥ 95 %| Reconocer correctamente las inversiones reales del sentido con señal suficiente.
U11| Falsos avisos de fuera de ruta| −50 %| Reducir las alarmas emitidas cuando el usuario permanece en su recorrido.
U13| Tiempo de detección de desvíos| P95 ≤ 5 s| Medir desde que existe evidencia suficiente hasta el inicio del aviso.
U18| Avisos tardíos| −50 %| Reducir las instrucciones emitidas después del momento útil de decisión.
U19| Preavisos completados a tiempo| ≥ 95 %| Finalizar la locución antes de alcanzar la maniobra en condiciones evaluables.
U20| Anticipación de voz en bicicleta| ≥ 2 s| Conseguir ese margen en al menos el 95 % de los preavisos con distancia y señal suficientes.
U25| Sobrecoste del segundo motor| ≤ 15 %| Limitar el incremento del P95 del tiempo de procesamiento por actualización.
U29| Tiempo de cálculo del posicionamiento| −30 %| Reducir el P95 del tiempo de cálculo en rutas largas.
U36| Consumo de batería| −10 %| Reducir la mediana del consumo relativo por hora en pruebas comparables.
U38| Duración de las pruebas de batería| ≥ 2 h| Realizar pruebas suficientemente largas para obtener mediciones representativas.

Total: 12 objetivos medibles.

Estos objetivos son valores iniciales de desarrollo, no resultados ya demostrados por Trabakutik GPS.

---

5. Definiciones operativas comunes

Versión de referencia

Versión del motor identificada mediante número de versión, commit, configuración, cartografía y catálogo de rutas.

Se mantendrá fija durante la evaluación de cada candidato.

Maniobra correcta

Instrucción coincidente con la dirección, tipo de maniobra y salida realmente necesarios, dentro del intervalo de posición y tiempo establecido para el caso.

Cada maniobra se emparejará individualmente con su referencia para evitar confundir cruces próximos.

Falso aviso

Instrucción emitida cuando no existe una maniobra relevante que el usuario necesite realizar, según la evidencia validada.

Aviso omitido

Maniobra necesaria y confirmada que no recibe la instrucción correspondiente dentro de su intervalo útil.

Aviso tardío

Instrucción que comienza o termina demasiado tarde para permitir interpretar y ejecutar la maniobra prevista.

Aviso duplicado

Repetición injustificada de una misma instrucción. No se incluyen los preavisos, pitidos y avisos de ejecución previstos por el motor.

Evidencia suficiente

Conjunto de posiciones GPS, precisión, rumbo, continuidad y desplazamiento necesarios para confirmar razonablemente un evento.

Sus criterios deberán establecerse antes de las pruebas y aplicarse igualmente a ambos motores.

No se podrán excluir casos después de conocer los resultados para mejorar artificialmente las estadísticas.

Nivel de confianza

Escala propuesta entre 0 y 100:

- 0–39: confianza baja.
- 40–69: confianza media.
- 70–89: confianza alta.
- 90–100: confianza muy alta.

La escala deberá calibrarse mediante pruebas reales antes de utilizarla para modificar decisiones de navegación.

Un valor de confianza no equivale automáticamente a una probabilidad real de acierto.

Percentil 95 (P95)

Valor por debajo del cual se encuentra el 95 % de las mediciones.

Permite identificar retrasos que podrían quedar ocultos al utilizar solamente la media.

Reducción relativa

Reducción (%) = (Valor inicial − Valor nuevo) / Valor inicial × 100.

Ejemplos:

- Pasar de 20 cruces omitidos a 14 supone una reducción del 30 %.
- Pasar de 10 falsos avisos a 5 supone una reducción del 50 %.

Cuando el valor inicial sea cero, no se calculará una reducción porcentual. Se exigirá conservar un resultado de cero errores.

Rutas largas

Para las pruebas de rendimiento se propone utilizar recorridos de 30 kilómetros o más y tracks de 10.000 segmentos o más, siempre que existan casos representativos disponibles.

Condiciones equivalentes

Las comparaciones deberán realizarse, siempre que sea posible, utilizando:

- Mismo dispositivo.
- Mismos datos GPS o recorridos comparables.
- Misma cartografía y configuración.
- Mismos perfiles de navegación.
- Mismas condiciones de pantalla y conectividad.
- Misma metodología de evaluación.

Las diferencias inevitables deberán documentarse.

---

6. Relación entre tareas y umbrales específicos

A cada tarea se añadirán siempre los requisitos generales de fiabilidad, pruebas, documentación, privacidad y control de versiones que correspondan.

Tarea| Umbrales específicos principales
T00 — Referencia inicial| U28, U41, U42, U45, U46
T01 — Posicionamiento| U08, U09, U10, U34, U35
T02 — Cruces y ramales| U02, U03, U04, U05, U06, U07
T03 — Segundo motor| U22, U23, U24, U25
T04 — Aprendizaje| U26, U27, U28, U50
T05 — Anticipación| U18, U19, U20, U21
T06 — Desvíos| U11, U12, U13, U14, U15, U16
T07 — Reincorporación| U15, U16, U17, U34
T08 — Rendimiento| U25, U29, U30, U31
T09 — Batería| U32, U33, U35, U36, U37, U38, U39
T10 — Pruebas| U01, U28, U40, U41, U42, U43, U44
T11 — Despliegue seguro| U45, U46, U47, U48, U49, U50

Esta relación no excluye otros umbrales afectados indirectamente por una modificación.

---

7. Fases de desarrollo y aprobación

Fase 0 — Preparación y referencia inicial

Requisitos de entrada

- Tarea técnica identificada.
- Repositorio y versión actual disponibles.

Trabajos obligatorios

- Revisar documentación y decisiones anteriores.
- Registrar versión y commit de referencia.
- Identificar umbrales aplicables.
- Definir objetivos.
- Fijar fuentes de datos y catálogo de rutas.
- Registrar errores conocidos.
- Establecer escenarios de prueba.
- Determinar qué comprobaciones requieren pruebas físicas.

Evidencias obligatorias

- Informe de referencia inicial.
- Listado de rutas evaluadas.
- Resultados iniciales de las pruebas.
- Relación de umbrales aplicables.
- Plan de validación.

Condición de salida

Referencia documentada, reproducible y preparada para comparar resultados.

Estado de salida: AUTORIZADO PARA DESARROLLO.

---

Fase 1 — Desarrollo y validación automática

Requisitos de entrada

- Fase 0 superada.

Trabajos obligatorios

- Crear una rama independiente.
- Añadir pruebas de regresión.
- Implementar la modificación.
- Ejecutar las pruebas automáticas aplicables.
- Comparar resultados con la referencia.
- Verificar la conservación del GPX.
- Comprobar la posibilidad de reversión.

Evidencias obligatorias

- Commit del candidato.
- Código modificado.
- Pruebas añadidas o actualizadas.
- Resultados de la batería.
- Informe comparativo.
- Procedimiento de reversión.

Condición de salida

- 100 % de las pruebas automáticas obligatorias aplicables superadas.
- Cero regresiones no justificadas.
- Cero errores críticos conocidos.
- Modificación reversible.

Estado de salida: CANDIDATO EXPERIMENTAL PRO.

---

Fase 2 — Experimentación controlada en Trabakutik Pro

Requisitos de entrada

- Fase 1 superada.
- Candidato identificado como experimental.

Trabajos obligatorios

- Ejecutar el segundo motor en observación cuando corresponda.
- Registrar discrepancias.
- Comparar los resultados.
- Verificar que la observación no modifica las instrucciones.
- Medir el impacto sobre el rendimiento.
- Comprobar los objetivos evaluables mediante simulación.

Evidencias obligatorias

- Registro de discrepancias.
- Comparación entre motores.
- Resultados de simulación.
- Medición de rendimiento.
- Evidencia de activación y desactivación.
- Informe de objetivos alcanzados y pendientes.

Condición de salida

- Requisitos obligatorios aplicables superados.
- Objetivos evaluables en simulación alcanzados.
- Cero interferencias no autorizadas sobre el motor principal.
- Candidato preparado para pruebas reales.

Estado de salida: APROBADO TÉCNICAMENTE.

El segundo motor permanecerá en modo observación hasta aprobar expresamente su intervención.

---

Fase 3 — Validación real de campo en Trabakutik Pro

Requisitos de entrada

- Aprobación técnica.
- APK Pro identificada y vinculada al commit evaluado.

Escenarios de prueba según la modificación

- Senderismo.
- E-bike.
- Cruces y ramales.
- Rotondas cuando corresponda.
- Caminos paralelos.
- Herraduras y zigzags.
- Recorridos de ida y vuelta.
- Bosques con señal variable.
- Pérdida y recuperación de señal.
- Desviación y reincorporación.
- Pantalla bloqueada.
- Avisos de voz.
- Grabación GPX.
- Consumo energético.
- Funcionamiento sin conexión cuando corresponda.

Evidencias obligatorias

- Registros autorizados de diagnóstico.
- Observaciones de campo.
- Versión exacta de la APK.
- Resultados de los umbrales medidos.
- Comparación con la referencia.
- Evidencia de errores detectados o corregidos.
- Mediciones de batería cuando corresponda.

Condición de salida

- Todos los requisitos de campo aplicables superados.
- Objetivos correspondientes demostrados.
- Cero regresiones no justificadas.
- Evidencia suficiente para respaldar los resultados.

Estado de salida: VALIDADO EN CAMPO.

Cuando una modificación no requiera pruebas físicas, podrá omitirse esta fase con justificación documentada.

---

Fase 4 — Aprobación definitiva

Requisitos de entrada

- Aprobación técnica.
- Validación real de campo cuando corresponda.

Trabajos obligatorios

- Revisar todos los requisitos aplicables.
- Verificar los objetivos correspondientes.
- Repetir la batería completa de regresiones.
- Comparar los resultados finales.
- Resolver las regresiones pendientes.
- Documentar las limitaciones.
- Verificar la reversión.

Evidencias obligatorias

- Informe final de aceptación.
- Resultados de los umbrales U01–U50 aplicables.
- Resultados automáticos y de campo diferenciados.
- Commit definitivamente aprobado.
- Registro de la decisión de aprobación.

Condición de salida

- Todos los requisitos obligatorios aplicables cumplidos.
- Todos los objetivos correspondientes demostrados.
- Ninguna comprobación aplicable pendiente.
- Evidencia suficiente y reproducible.

Estado de salida: APROBADO DEFINITIVAMENTE.

---

Fase 5 — Publicación en Trabakutik Pública

Requisitos de entrada

- Aprobación definitiva.

Trabajos obligatorios

- Identificar el commit exacto que se publicará.
- Ejecutar la batería completa sobre ese código.
- Compilar y verificar la APK.
- Comprobar la instalación y funcionamiento básico.
- Mantener desactivadas las funciones experimentales no aprobadas.
- Verificar la disponibilidad de una versión anterior recuperable.
- Registrar los cambios publicados.

Evidencias obligatorias

- Commit de publicación.
- Identificación de la APK definitiva.
- Resultados finales de las pruebas.
- Verificación de instalación.
- Historial de cambios.
- Registro de publicación.
- Procedimiento de recuperación de la versión anterior.

Condición de salida

Compilación final verificada, requisitos superados y autorización de publicación registrada.

Estado de salida: AUTORIZADO PARA PUBLICAR.

---

8. Matriz de objetivos por fase

Objetivo| Simulación| Campo| Fase de comprobación definitiva
U05 — Cruces omitidos| Sí| Sí, cuando corresponda| F3/F4
U08 — Saltos incorrectos| Sí| Sí| F3/F4
U10 — Cambios de sentido| Sí| Sí| F3/F4
U11 — Falsos desvíos| Sí| Sí| F3/F4
U13 — Tiempo de detección| Sí| Sí| F3/F4
U18 — Avisos tardíos| Sí| Sí| F3/F4
U19 — Preavisos a tiempo| Sí| Sí| F3/F4
U20 — Anticipación en bicicleta| Sí| Sí| F3/F4
U25 — Sobrecoste del segundo motor| Sí| Comprobación en dispositivo| F2/F4
U29 — Rendimiento del posicionamiento| Sí| Comprobación en dispositivo| F2/F4
U36 — Consumo de batería| Apoyo diagnóstico| Obligatorio| F3/F4
U38 — Duración de pruebas| No| Sí| F3/F4

Las mediciones de simulación no sustituirán las pruebas físicas necesarias.

---

9. Matriz maestra de aprobación

Criterio| Experimental Pro| Aprobación técnica| Aprobación definitiva| Pública
Referencia registrada| Obligatorio| Obligatorio| Obligatorio| Obligatorio
Pruebas automáticas superadas| 100 %| 100 %| 100 %| 100 %
Regresiones no justificadas| 0| 0| 0| 0
Errores críticos conocidos| 0| 0| 0| 0
Requisitos obligatorios| Superados en pruebas disponibles| Superados en simulación| 100 % de los aplicables| 100 % de los aplicables
Objetivos de simulación| Pueden estar pendientes| Alcanzados| Alcanzados| Alcanzados
Objetivos de campo| Pendientes permitidos| Pendientes permitidos| Alcanzados| Alcanzados
Pruebas físicas necesarias| Pendientes permitidas| Pendientes permitidas| Superadas| Superadas
Informe comparativo| Obligatorio| Obligatorio| Obligatorio| Obligatorio
Mecanismo de reversión| Obligatorio| Verificado| Verificado| Verificado
Compilación| Candidato Pro| Candidato Pro| Versión validada| APK definitiva verificada
Publicación autorizada| No| No| Candidato| Sí

Códigos de evaluación

Código| Estado| Significado
OK| Cumplido| Existe evidencia suficiente de cumplimiento.
FAIL| Incumplido| Existe evidencia de incumplimiento.
PEND| Pendiente| La comprobación no se ha completado.
SD| Sin datos| La evidencia disponible es insuficiente.
NA| No aplicable| El indicador no corresponde a la tarea y está justificado.

Un requisito pendiente o sin datos nunca se considerará superado.

---

10. Matriz automática de decisión

Aplicar las reglas de bloqueo antes de evaluar la aprobación.

Orden| Condición detectada| Resultado
1| Incumplimiento de un requisito obligatorio| RECHAZADO
2| Nueva regresión no justificada| RECHAZADO
3| Error crítico de navegación conocido| RECHAZADO
4| Pruebas automáticas obligatorias pendientes| PENDIENTE
5| Requisitos obligatorios automatizados sin evidencia suficiente| PENDIENTE
6| Pruebas automáticas superadas, pero objetivos de simulación pendientes| EXPERIMENTAL PRO
7| Objetivos de simulación alcanzados, pero pruebas físicas necesarias pendientes| APROBADO TÉCNICAMENTE
8| Pruebas físicas realizadas, pero objetivos de campo pendientes de alcanzar| EN VALIDACIÓN
9| Todos los requisitos y objetivos aplicables superados| APROBADO DEFINITIVAMENTE
10| Aprobación definitiva y compilación final verificada, con reversión disponible| AUTORIZADO PARA PUBLICAR

La autorización de publicación es una comprobación posterior a la aprobación definitiva.

Ejemplos prácticos

Resultado| Decisión
40 % menos de cruces omitidos, pero aparece un giro incorrecto| Rechazado
25 % menos de cruces omitidos con objetivo del 30 % y cero regresiones| En validación
50 % menos de falsos desvíos en simulación, pero falta la prueba real necesaria| Aprobado técnicamente
12 % menos de batería, pero se pierden posiciones GPS| Rechazado
Segundo motor registra discrepancias sin alterar la navegación| Apto para observación
Todas las pruebas y objetivos correspondientes superados| Aprobado definitivamente
Mejora aprobada, pero falla la compilación final| Publicación bloqueada

---

11. Ficha obligatoria por cada tarea

Campo| Resultado
Identificador de tarea| TXX
Descripción de la modificación| Pendiente
Versión de referencia| Pendiente
Commit de referencia| Pendiente
Versión candidata| Pendiente
Commit del candidato| Pendiente
Fase actual| F0
Requisitos obligatorios aplicables| Pendiente
Requisitos superados| Pendiente
Requisitos incumplidos| Pendiente
Objetivos alcanzados| Pendiente
Objetivos pendientes| Pendiente
Regresiones detectadas| Pendiente
Pruebas automáticas| Pendiente
Pruebas de campo| Pendiente
Evidencias disponibles| Pendiente
Limitaciones conocidas| Pendiente
Reversión verificada| Pendiente
Estado final| Pendiente
Autorización de publicación| NO

Registro individual de umbrales

ID| Referencia| Candidato| Estado| Evidencia
UXX| Pendiente| Pendiente| PEND| Pendiente

Completar una fila por cada umbral aplicable.

---

12. Protocolo ante incidencias

Incidencia| Acción
Requisito obligatorio incumplido| Bloquear avance y corregir o revertir.
Objetivo no alcanzado| Mantener la tarea en validación.
Evidencia insuficiente| Ampliar las pruebas.
Error detectado en Pro| Registrar, reproducir y volver a la fase correspondiente.
Regresión detectada tras publicar| Evaluar su impacto y revertir la versión si compromete la navegación.
Modificación posterior a la aprobación| Repetir las fases y pruebas afectadas.
Ausencia de datos cartográficos| Utilizar únicamente alternativas verificables y evitar instrucciones sin evidencia suficiente.
Segundo motor en desacuerdo con el principal| Registrar la discrepancia y analizarla sin alterar automáticamente la navegación.

---

13. Orden recomendado de ejecución

1. T00 — Referencia inicial.
2. T10 — Banco de pruebas y regresiones.
3. T03 — Segundo motor en observación.
4. T02 — Cruces y ramales.
5. T01 — Posicionamiento avanzado.
6. T04 — Aprendizaje supervisado.
7. T06 — Detección de desvíos.
8. T05 — Optimización de avisos.
9. T07 — Reincorporación inteligente.
10. T08 — Rendimiento.
11. T09 — Batería.

T11, control de versiones y despliegue seguro, se aplicará durante todo el desarrollo.

El orden podrá adaptarse si se detectan dependencias técnicas, errores críticos o funcionalidades ya implementadas.

---

14. Reglas generales e innegociables

1. Conservar todo lo que funciona correctamente.
2. No reescribir el motor desde cero sin justificación técnica y evidencia suficiente.
3. Revisar las mejoras existentes antes de duplicar funcionalidades.
4. No recuperar soluciones previamente descartadas sin aportar nueva evidencia.
5. No modificar reglas generales para corregir exclusivamente errores aislados.
6. No compensar un requisito obligatorio incumplido con una mejora estadística.
7. No aumentar avisos innecesarios para detectar más cruces.
8. No considerar resuelto un error únicamente porque desaparezca el aviso.
9. No declarar como no aplicable una prueba que ha fallado.
10. No cambiar los umbrales después de observar los resultados sin documentar y aprobar la modificación.
11. No considerar concluyentes los porcentajes obtenidos con muestras insuficientes.
12. No confundir simulación con validación real de campo.
13. No considerar que dos motores tienen razón únicamente porque coinciden.
14. No publicar datos privados ni registros personales sin autorización.
15. Trabajar primero sobre Trabakutik Pro.
16. Trasladar a la Pública únicamente mejoras definitivamente aprobadas.
17. Mantener siempre una versión anterior recuperable.
18. Aprobar exclusivamente el código que ha sido evaluado.
19. Registrar todas las decisiones de aprobación, rechazo e integración.
20. No detener el desarrollo en una planificación indefinida: una vez establecida la referencia, ejecutar las tareas y evaluar sus resultados.

Principio fundamental

Trabakutik GPS deberá mejorar progresivamente con cada versión sin perder fiabilidad en aquello que ya funciona.

La fiabilidad es obligatoria. La precisión, el rendimiento, el aprendizaje y la reducción de errores son objetivos de evolución continua.

Ninguna mejora se considerará definitiva hasta demostrar resultados objetivos, superar las pruebas correspondientes y conservar la estabilidad general del navegador.