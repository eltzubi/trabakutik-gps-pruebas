# Protocolo permanente de navegación de Trabakutik GPS

Prompt común para Claude Code, Codex y cualquier otra IA o persona que trabaje en este proyecto.

**Conserva cada corrección verificada. Si arreglas un cruce y rompes otro, el trabajo sigue abierto y no se publica.** El objetivo es cero errores conocidos en lo verificado. Declara por separado todo lo que falta por comprobar. Guarda la evidencia en el proyecto para que la siguiente sesión pueda repetirla.

## 1. Antes de cambiar nada

- Lee [las reglas del repositorio](../CLAUDE.md), [las decisiones del autor](decisiones.md), [la especificación](especificacion-avisos.md), [el plan de trabajo](plan-motor.md), [los criterios de aprobación](plan-maestro.md) y las fichas relacionadas. Respeta las diferencias intencionadas entre PRO y pública.
- Identifica la revisión de partida del navegador y de Rutas-Mallabia, las fuentes cartográficas, los interruptores, el estado del árbol de trabajo y la versión de la app que realmente se está probando. Trabaja en una rama separada. Conserva los cambios ajenos.
- Mide antes de modificar. Compara los catálogos y los trazados que usa la aplicación. Incluye cada ruta publicada, variante y sentido. Registra las rutas o grabaciones inaccesibles. Nunca publiques GPX, coordenadas privadas ni registros personales.

## 2. Una ruta, cada paso y cada sentido

- Localiza el cruce físicamente sobre los segmentos del trazado, también entre dos puntos GPS. No te limites a las rutas con un aviso previo, un topónimo parecido o el mismo kilómetro. Revisa las que pasan sin girar y las que solo se acercan.
- Cuenta por separado cada visita al mismo sitio dentro del recorrido. Determina por dónde llega y por dónde sale la ruta, qué alternativas reales hay y qué debe decirse o callarse. Comprueba el recorrido inverso con su propia lista y en su propio orden.
- En Osma, separa dejar la general hacia la pista de Zengotitagane, volver desde la pista e ir por la general sin cogerla. Una ruta que sale de la general puede regresar por ella sin volver a tomar la pista. Véase [T10 · Osma](fichas/T10-osma.md).
- Revisa giros suaves y cerrados, curvas, cruces simples y múltiples, bifurcaciones, ramales consecutivos, rotondas y salidas, incorporaciones, herraduras, retornos, vías paralelas, puentes, lazos, tramos compartidos, inicio y llegada. Comprueba el tipo de vía y la conectividad. Un cruce aparente en el mapa puede estar a otra altura.
- Contrasta lo observado con las marcas de campo, capturas, cartografía y trazado. Registra en las referencias existentes la ruta, el paso, sentido, distancia, rumbos, maniobra, fuente y estado. Un resultado actual del algoritmo por sí solo no prueba que sea correcto. Ante dudas, deja constancia de lo pendiente y evita imponer una regla global.

## 3. Proteger cada arreglo

1. Reproduce el fallo con un caso pequeño y repetible. Guarda la evidencia fechada y la expectativa independiente antes de tocar la regla. Añade una prueba que falle por ese motivo. También son resultados válidos el silencio y la ausencia de duplicados.
2. Identifica la causa. Si falla solo una ruta, revisa su trazado y las correcciones manuales. Justifica cualquier excepción. Si cambia una regla general, actualiza primero la especificación y mide su alcance en todo el catálogo.
3. Comprueba los avisos calculados, lo que recibe Android y las frases que se generan. Revisa lado, flecha, distancia, orden, hito, anticipación, omisiones, repeticiones, avisos tardíos y solapamientos. Separa el preaviso de la orden de ejecución. Comprueba también las aproximaciones consecutivas y los cambios de ruta.
4. Repite con GPS limpio, ruido, saltos, pérdida de señal, paradas, desvíos y reincorporaciones. Prueba a pie y en bici, al empezar en medio de la ruta y con el sentido ya fijado. Controla qué variante, mapa y ajustes se aplican. Prueba el mapa opcional de la Pro encendido y apagado cuando se disponga de los datos. Si falta esa prueba, indícalo.
5. Comprueba el cambio con el historial de marcas, los cruces revisados y ambas variantes. Conserva cada prueba. No borres casos, rebajes umbrales, sustituyas referencias ni aceptes diferencias automáticamente. Una corrección verificada tiene que quedar protegida. Los casos pendientes se muestran aparte y se incorporan a la protección al resolverse.
6. Revisa que el resultado de una ruta sea independiente del orden en que se cargan las demás. Comprueba que toda ruta esperada llegue a las pruebas. Un simulador que omite el cruce no puede demostrar que se anunció bien.

## 4. Cómo repetir la validación

Desde la raíz, con el repositorio de trazados al lado, Node, TypeScript, Java 21, Python 3 y Playwright con Chromium disponibles. Ajusta la ruta local si hace falta.

```bash
export RUTAS_MALLABIA="$PWD/../Rutas-Mallabia"
node scripts/avisos-referencia.cjs
node scripts/avisos-referencia.cjs --oficial
node scripts/marcas-campo.cjs --candado
node scripts/marcas-campo.cjs --candado --oficial
node scripts/auditoria-avisos.cjs --cruces --candado
node scripts/auditoria-avisos.cjs --cruces --candado --pro
python3 scripts/simula-campo.py --rapido --candado
python3 scripts/simula-campo.py --rapido --candado --pro
bash scripts/bateria.sh
```

Para el cruce de Osma, ejecuta además `python3 tests/voz_osma.py` y `python3 tests/voz_osma.py --pro` para repetir todos los pasos en ambos sentidos.

La última orden del bloque incluye las anteriores y las comprobaciones del navegador y del servicio. Usa su código de salida directo. Si cambias `src/`, reconstruye primero con `node scripts/construye.cjs`. Las pruebas rápidas reproducen con GPS un subconjunto. Para una auditoría completa ejecuta además `python3 scripts/simula-campo.py` y `python3 scripts/simula-campo.py --pro`. Una simulación no acredita la duración del audio, el GPS real, el funcionamiento con pantalla bloqueada ni una salida en el monte.

## 5. Informe y publicación

- Entrega resultados reproducibles, con referencias de código y datos, rutas inventariadas, recorridos comprobados, cruces, avisos, silencios, cambios, fallos, pruebas fallidas y casos pendientes. Distingue claramente lo previsto, lo calculado, lo simulado y lo comprobado sobre el terreno.
- Deja la ficha del cambio en `docs/fichas/`. Anota causa, alcance, evidencia, comparación antes y después, límites, forma de revertir y decisiones del autor. Usa el catálogo y los registros existentes como fuente común.
- La integración y la publicación deben bloquear las regresiones. Comprueba qué controles están realmente activos antes de afirmar que existe ese bloqueo. Si la batería falla, no subas el cambio. Si la cobertura está incompleta o faltan pruebas obligatorias, no declares aprobada la versión.
- Primero la Pro, con interruptor para experimentos. La pública solo recibe mejoras aprobadas por el autor con las pruebas de campo correspondientes. Mantén recuperable la última versión estable. Nunca publiques por iniciativa propia.


## Conservación de la PRO automática · 31 de diciembre de 2026

Por indicación del autor, conserva la [guía automática y el mapa sin GPX](fichas/T07-navegacion-dinamica.md),
el giro según la entrada real, los cruces cercanos, la protección de la subida única y las correcciones anteriores.
No retires funciones ya incorporadas ni recuperes interruptores para esta guía salvo petición expresa del autor.
Esta decisión específica sustituye la regla general de activación manual para este caso en PRO.

Antes de preparar otra APK, comprueba que la rama de partida contiene estas mejoras o intégralas y repite
las pruebas. Incluye `tests/guia_dinamica.py`, la simulación nativa, la prueba de la interfaz y la batería completa.
Comprueba el instalador firmado, el paquete PRO, el HTML incluido y la presencia de las clases nativas.
Conserva una referencia a la última APK comprobada. Un cambio en la web por sí solo no actualiza la PRO instalada.

Por indicación del autor, investiga de oficio los fallos reproducibles y los silencios dudosos que descubras
al probar. Compara los casos uno por uno con la última PRO comprobada. Un recuento global favorable puede
ocultar un giro perdido. Mantén los casos sin resolver en la ficha con su causa conocida o la incertidumbre.
Para cambios de reconocimiento de vías usa también la prueba del adaptador con `JSON_JAR` descrita en T07.
Si falta esta prueba, el resultado del adaptador sigue pendiente.

## Hayedo de Iturzuri y parrilla de Garai · 1 de enero de 2027

Consultar [las seis pasadas y sus excepciones](fichas/T07-ramales-garai.md).
Si el autor aclara que «Sobra» significa que se indicó mal un ramal, conservar la
decisión y comprobar su frase. Verificar además el arranque en sentido inverso
desde la propia zona y las dos fases de la tarjeta. No trasladar una orden por
proximidad al mismo cruce.
