# T07 · Navegación fuera de ruta en PRO

31 de diciembre de 2026 · En pruebas · [Ramal de entrada](T07-volver-a-la-ruta.md)

El autor quiere poder orientarse al desviarse por un atajo. El mismo cruce puede exigir izquierda, derecha o seguir
de frente según la llegada real. Se parte de PRO 1.2.73 (`fede75f`), que ya protege la maniobra de esta pasada al volver.
El trazado elegido, los avisos originales y sus índices se conservan.

## Cómo usarlo

En PRO abre **Ajustes → Navegación fuera de ruta · en pruebas** con conexión. Elige **A pie** o **BTT** y carga
la ruta antes de salir para descargar los cuadros disponibles en Euskadi. Funciona con independencia de
«Indicaciones con mapa». El ajuste inicial **Apagada** recupera el comportamiento anterior de «Giro al volver a la ruta».

Después de haber estado en el recorrido, ante un desvío confirmado, PRO intenta reconocer el camino por el que avanzas.
Muestra hasta tres opciones de regreso con líneas discontinuas. Se retiran al volver, apagar o cambiar de ruta.
Por ejemplo, puede decir «Para volver a la ruta, en 30 metros, gira a la izquierda». Con dos salidas incompatibles,
mapa insuficiente o mala señal, se conserva el aviso de estado sin ordenar un lado. Antes de alcanzar la ruta
por primera vez hay que conservar la distancia y el rumbo de aproximación.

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

## Alcance del ensayo del 31 de diciembre

Se tomaron dos puntos por ruta del catálogo de 86 rutas, ida y vuelta, a pie y en BTT.
Con Valhalla local 3.9.1 se dejó fuera del trazado de referencia un tramo de aproximación y se simularon posiciones
sobre el camino conocido. Se forzó el estado de desvío para aislar el cálculo. La muestra puntual dio al menos una
opción en 450 de 688 consultas. Con posiciones sucesivas, en 545 de 688 casos apareció alguna opción y en 139
se generaron frases. En los 16 casos con dos frases, los puntos estaban separados entre 25 y 109 m.
Estos recuentos miden la respuesta del cálculo en esos tramos. No acreditan la transitabilidad ni validan cada giro.

Queda por probar en un móvil con la pantalla bloqueada, sin datos tras la descarga y con la voz real. Recorrer
una llegada normal, la entrada lateral por un atajo y una pista paralela a pie y en BTT. Comprobar el tiempo de aviso,
el consumo, las pérdidas de señal y el primer giro tras volver. Mantener la función en pruebas hasta validarla.
Las ocho pasadas aún pendientes en Osma corresponden a cuatro rutas en dos sentidos y siguen su propia revisión.
