# T07 · Navegación fuera de ruta en PRO

31 de diciembre de 2026 · En pruebas · [Ramal de entrada](T07-volver-a-la-ruta.md)

El autor quiere poder orientarse al desviarse por un atajo. El mismo cruce puede exigir izquierda, derecha o seguir
de frente según la llegada real. Se parte de PRO 1.2.73 (`fede75f`), que ya protege la maniobra de esta pasada al volver.
El trazado elegido, los avisos originales y sus índices se conservan.

## Comportamiento automático a partir de la revisión del 31 de diciembre

A petición del autor, esta revisión sustituye la activación manual de PRO 1.2.74. En PRO funciona
al abrir el mapa con permiso de ubicación. Ajustes muestra una explicación. Las preferencias antiguas
de Apagada, A pie o BTT y del giro al volver dejan de decidir la navegación. «Indicaciones con mapa» sigue
siendo un ajuste independiente para los avisos de carreteras sobre el GPX.

**Mapa sin GPX.** Con el navegador visible, el punto indica la posición GPS y la flecha indica el rumbo
cuando se conoce. Al desplazarte, el mapa local intenta identificar la vía. Dos consultas recientes deben
coincidir en el identificador de vía y su nombre o tipo. En caso de duda se retira la identificación.
El seguimiento por sí solo no inicia una grabación. Si grabas sin ruta se utiliza el servicio de Android.
El cierre, el permiso de ubicación y la parada manual se respetan. Sin un destino se evitan las órdenes de giro.

**Con una ruta iniciada.** Antes de pisarla se conserva la aproximación al inicio. Si te desvías, el servicio
mantiene el sentido y la última posición fiable del recorrido. Busca tramos posteriores a la salida. Además de las
metas próximas a la proyección, estudia una salida del GPX después de un cruce en la prolongación de la marcha.
Una proyección geométrica es una hipótesis que hay que confirmar por caminos conectados. Se muestran hasta
tres alternativas discontinuas. Cuando hay acuerdo puede decir «Para volver a la ruta, en 30 metros, gira
a la izquierda». El mismo cruce desde el otro lado puede requerir la derecha. Se retiran las propuestas al
regresar, cambiar de ruta o terminar. La marcha y la grabación no alteran el GPX elegido.

**Cobertura.** La PRO prepara automáticamente cuadros disponibles de Euskadi, con wifi o datos fuera
de itinerancia. La identificación y los enlaces se calculan localmente con el mapa descargado. Un mapa
de fondo visible no asegura que haya un grafo de caminos para esa zona. Cuando no puede resolverlo,
la aplicación conserva el GPS y la indicación de estado. Sin señal válida se espera a que se recupere.

## Decisiones y límites

- Se estima la actividad por velocidad sostenida y desplazamiento. Para proponer BTT se comprueban al
  menos 5 s a 3,5 m/s o más. Para ir a pie se comprueban 9 s entre 0,7 y 2,15 m/s. Una reducción de ritmo
  conserva BTT hasta tres minutos desde la última confirmación. Un corredor y una bici en pendiente pueden
  confundirse. Si el perfil queda indeterminado solo se aceptan caminos compatibles con ambos perfiles.
- Se conserva el umbral de señal para la búsqueda de regreso, con precisión de hasta 16 m y mediciones de
  hasta 3 s. El desvío ha de estar confirmado. En esta versión se sustituye el corte único de 22 m por el
  margen de entrada que tiene en cuenta la precisión. La consulta se limita a una en vuelo y al avance real.
- La decisión de giro usa la entrada actual y la salida sobre el trazado en el sentido de la visita.
  Se busca hasta unos 8 km a lo largo del GPX, con objetivos a un máximo de 2 km en línea recta y
  enlaces de mapa de hasta 3,5 km. Una ruta que pasa dos veces por el mismo punto requiere distinguir
  las visitas. Un cruce geométrico aislado, un puente o dos ramales plausibles no justifican una orden.
- Se lee una respuesta antes de lanzar la siguiente. En la prueba de GPS cada tres segundos el orden
  inverso perdía el giro. Si la voz de salida aún está protegida se exige volver a comprobar la maniobra
  antes de hablar. Se descartan las propuestas que ya llegan tarde.
- Documentación consultada sobre [precisión y velocidad del GPS en Android](https://developer.android.com/reference/android/location/Location),
  [ajuste de trayectorias](https://valhalla.github.io/valhalla/api/map-matching/) y
  [perfiles de Valhalla](https://valhalla.github.io/valhalla/api/route/api-reference/).
  Los umbrales son decisiones del proyecto y requieren contraste en campo.

## Qué proteger en cualquier revisión

- El servicio Android toma posiciones recientes y comprueba la precisión, el movimiento, el desvío y el sentido.
  El cálculo se realiza con el mapa local, fuera del hilo del GPS. Las peticiones de descarga identifican cuadros.
- `CaminosDesvio` contrasta el rastro con Valhalla en el perfil elegido. `GuiaDinamica` busca conexiones por delante
  y exige que el camino siga el recorrido en orden al menos 30 m. Una intersección dibujada en planta puede ser un puente.
- Antes de hablar, dos cálculos han de coincidir al aproximarse al mismo punto. También debe coincidir la salida.
  Dos ramales a la izquierda pueden ser diferentes. `ControlDesvio` descarta las respuestas caducadas.
- Mientras esta opción está activa, el cálculo anterior de reincorporación se reserva para identificar la pasada.
  El aviso del trazado original no debe contradecir el atajo ni consumir el giro siguiente.
- Ejecutar `python3 tests/guia_dinamica.py`, `python3 scripts/test-native-turns.py` y la batería completa
  `bash scripts/bateria.sh`. Esta incluye la interfaz en Chromium. Conservar el protocolo de `docs/NAVIGATION_RULES.md`.
  Comprobar la secuencia de frases y el índice de los giros en ambos sentidos, incluida una segunda visita.

## Ensayo inicial de PRO 1.2.74 con selección manual

Se tomaron dos puntos por ruta del catálogo de 86 rutas, ida y vuelta, a pie y en BTT.
Con Valhalla local 3.9.1 se dejó fuera del trazado de referencia un tramo de aproximación y se simularon posiciones
sobre el camino conocido. Se forzó el estado de desvío para aislar el cálculo. La muestra puntual dio al menos una
opción en 450 de 688 consultas. Con posiciones sucesivas, en 545 de 688 casos apareció alguna opción y en 139
se generaron frases. En los 16 casos con dos frases, los puntos estaban separados entre 25 y 109 m.
Estos recuentos miden la respuesta del cálculo en esos tramos. No acreditan la transitabilidad ni validan cada giro.

Queda por probar en un móvil con la pantalla bloqueada, sin datos tras la descarga y con la voz real. Recorrer
una llegada normal, la entrada lateral por un atajo y una pista paralela a pie y en BTT. Comprobar el tiempo de aviso,
el consumo, las pérdidas de señal y el primer giro tras volver. Mantener la revisión limitada a la PRO hasta validarla.
Las ocho pasadas aún pendientes en Osma corresponden a cuatro rutas en dos sentidos y siguen su propia revisión.

## Comprobaciones de la revisión automática

Base de PRO 1.2.74 `96c6570`, catálogo de Rutas-Mallabia `368ae5b`. La prueba del ramal largo reproduce una
incorporación a 100 m de frente que requiere buscar 1,3 km más adelante sobre el GPX. Se comprueban las
dos orientaciones, el mismo lugar en dos visitas, ambos lados y la retirada del enlace al volver.

En la aproximación simulada de la zona de Kalamua había dos cruces distanciados unos 9 m. Decir únicamente
«sigue de frente» podía ocultar la entrada inmediata. La primera salida ahora se mide hasta el nudo siguiente.
Si ambos nudos son claros y la salida está confirmada se encadenan, por ejemplo «sigue de frente y enseguida
gira a la izquierda». El final de la geometría conserva tramo suficiente para comprobar el rumbo de salida,
incluso si el GPX y el mapa se acercan unos metros antes del cruce.

- Con el mapa local Valhalla 3.9.1 se repitieron 688 ensayos por modalidad sobre las 86 rutas. Sin GPX se
  identificó una vía en algún momento en 562. Forzando un desvío y retirando el tramo de aproximación
  del trazado, se obtuvo una opción de regreso en 547 y al menos una frase en 142. Los dos perfiles
  se probaron con velocidades de 1,4 y 5 m/s. La selección de perfil es automática.
- En la comparación del regreso con la selección manual cambiaron nueve muestras. En dos apareció una
  opción sin frase, en tres apareció una orden, en una cambió la distancia anunciada y en tres cambió la
  secuencia. En la de Zengotitagane se conserva la derecha y el nuevo aviso de frente corresponde a otro
  nudo a unos 73 m. En Astorkigane una alternativa no confirma el segundo aviso de frente y se omite.
  Estas muestras corresponden a enlaces simulados, no a cambios en la lista de giros del GPX.
- En 19 aproximaciones laterales construidas sobre vías cartografiadas, cada una en dos sentidos y dos
  velocidades, se comparó la indicación local con el giro geométrico esperado en el entorno de 12 m del
  cruce. Se obtuvieron 58 lados coincidentes, 18 casos sin orden en ese entorno y ninguna discrepancia
  de lado entre los anunciados. Otras maniobras de aproximación quedan fuera de ese recuento.
- Los ensayos locales usan ejecución síncrona y posiciones simuladas. El simulador de la aplicación sigue
  aislado del GPS real. Quedan por comprobar las instrucciones en campo y la voz con pantalla bloqueada.
