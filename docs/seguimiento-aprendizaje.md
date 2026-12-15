# Seguimiento de la APK de aprendizaje

Este historial separa resultados comprobados, datos de campo y cambios de código. Una observación guardada
por la APK no se considera por sí sola una corrección ni una mejora.

## 15 de diciembre de 2026

- Cabeza de partida revisada: PR #35, `motor-aprendizaje-seguro`, commit `8ee9364`. Sobre ella se prepara
  `1.0.65-aprendizaje` (código 189), sin modificar la rama estable.
- Desde la revisión anterior, `a004adf` añade al diagnóstico la última grabación que sí contiene recorrido;
  el candado `tests/diagnostico_grabacion.py` comprueba la selección. Esto mejora la información que se
  comparte manualmente, pero no activa telemetría ni aprendizaje automático.
- `8ee9364` evita comenzar una frase informativa de subida o fuente cuando un giro próximo la cortaría. El
  nuevo candado `tests/frase_info_giro.py` reproduce esa prioridad. Es una mejora de programación de voz,
  no una validación física del aviso.
- Se mantienen las correcciones locales de 1.0.65 para el doble toque y el encuadre de la vista previa, la
  foto de regresión del trazado publicado de Trabakua–Astarloko y los recuentos de auditoría. La batería
  completa se repite después de incorporar ambos commits nuevos antes de publicar la APK.
- No apareció una exportación nueva de «Compartir diagnóstico». El GPX del 13 de diciembre
  `astarloko-atxa-desde-gerea (1).gpx` es una ruta aportada, no un registro de ejecución de la APK: permite
  revisar el trazado, pero no medir avisos de voz, sentido inverso, llegada ni falsos «fuera de ruta».

## 14 de diciembre de 2026

- Cabeza revisada: PR #35, `motor-aprendizaje-seguro`, commit `cf5dcb0`, APK
  `1.0.64-aprendizaje` (código 188).
- CI del commit: correcta y con artefacto `TrabakutikGPS-Aprendizaje`. La revisión local se hizo además con
  los datos completos de Rutas-Mallabia: 432 pruebas JavaScript correctas, 0 fallos y 0 omitidas. En la
  batería nativa pasaron seguimiento, señal GPS, voz, segundo plano, giros, llegada, sentido inverso,
  tolerancia de rotondas, fuera de ruta, desvío con vuelta, grabación, SOS, barómetro, firma y batería.
- Comparación con `04589d9` (1.0.51): la rama incorpora interfaz, Explorar, fotos, búsqueda, perfil, relatos
  sin conexión, una ruta nueva y pruebas nuevas. La mayoría de esos cambios no modifica el motor de avisos,
  el sentido inverso ni la tolerancia de rotondas; no se atribuye una mejora de campo a esos cambios visuales.
- Auditoría de 82 rutas: 6.160 cruces explicables por OSM; 1.068 cambios de vía de 45 grados o más; 28 sin
  aviso a 40 m, el 2,6 %. El candado de cobertura no detecta huecos nuevos.
- Dos huecos que aparecieron al ampliar los datos ya están corregidos en la rama: `astabarandiku` km 13,13
  (izquierda, 48 grados) y `barinagazuzen` km 15,04. En este último, la indicación revisada es «Continúa por
  la de la derecha», basada en la aclaración y capturas del autor; no se sustituye por el giro geométrico
  automático.
- Rotondas: 45 recorridas por las rutas, 32 con aviso especializado a 120 m y 13 sin él; tres de esas 13
  se recorren rectas y se silencian de forma deliberada. Es cobertura cartográfica, no tasa de falsos avisos.
- Regresión de pruebas resuelta en la rama: Mis rutas sin conexión se abre desde el menú visible, y el ensayo
  de relieve 3D busca un punto del mapa realmente libre de paneles en vez de usar coordenadas fijas.
- Regresión reproducida al encadenar la batería: bajo carga, el temporizador del primer toque podía abrir la
  vista previa de una ruta antes de recibirse el doble toque de zoom. En 1.0.65 el `dblclick` cancela el toque
  pendiente y cierra esa vista previa. El ensayo que ya exigía que el doble toque no seleccionase una ruta
  sirve de regresión y ahora pasa también después de las 432 pruebas JavaScript.
- La misma prueba descubrió que la vista previa aún usaba el encuadre anterior al menú nuevo. Ahora reutiliza
  el encuadre de la interfaz actual, de modo que el recorrido completo queda dentro del rectángulo visible.
  El puente del ensayo mantiene además el estado nativo de navegación para que sus sondeos no inventen una
  parada del servicio.
- El candado de avisos tenía una foto antigua de `trabakuaastarlokoatxa`: esperaba un trazado fino que ya no
  está en Rutas-Mallabia, mientras la APK usa el trazado publicado de 11,16 km. La foto se regenera sobre ese
  trazado real: 9.622 avisos totales. No cambia el motor ni otra ruta.
- Datos de campo disponibles: el último diagnóstico sigue siendo el del 6 de diciembre, APK 1.0.49,
  31,28 km, 2 h 24 min y 7.423 puntos. Zori aclaró que las salidas de ruta de ese recorrido eran reales al
  abandonar o cambiar de ruta. No se contabilizan como falsos positivos. No hay un diagnóstico posterior
  que permita medir rotondas amplias en ambos sentidos ni comparar la 1.0.64 en terreno.

## Qué aprende realmente

- Conserva en `SharedPreferences` una cola nativa de cruces reales y la agrega en `localStorage` con la
  clave `trabakutik.aprendizaje.v2`. La cola solo se confirma después de escribir bien el agregado.
- Solo registra GPS no simulado, precisión de 12 m o mejor, sentido válido y una rama de salida confirmada.
  Evita repetir el mismo cruce durante 120 s y conserva como máximo 500 observaciones.
- Cuenta coincidencias entre la salida esperada y la tomada, salidas alternativas y una comparación
  geométrica. También puede registrar un desvío con vuelta como posible aviso que faltó.
- Es memoria diagnóstica: no cambia por sí sola los textos, umbrales, rotondas ni rutas. Las mejoras que
  llegan a la navegación proceden de cambios de código comprobados o de correcciones manuales revisadas.
- Compartir diagnóstico es manual. No hay envío automático ni acceso remoto al teléfono.

## Exportación necesaria para la siguiente comparación de campo

Usar «Compartir diagnóstico» después de recorrer la misma rotonda amplia en ambos sentidos y anotar la
hora aproximada de cada paso. El ZIP debe contener `diagnostico.json`, `ultima-grabacion.gpx`,
`ruta-activa.json`, los archivos `giros*.json` y `trazado-vivo.tsv`. Con eso se pueden emparejar posiciones
y avisos; sin ese paquete no se puede calcular una tasa nueva de falsos avisos.
