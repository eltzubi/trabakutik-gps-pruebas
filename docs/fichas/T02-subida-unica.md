# PRO · Una subida continua, un anuncio

El autor pide un aviso de longitud y desnivel por subida continua, incluso al navegar al revés. Se mantienen los criterios de inicio y cima, la prioridad de los giros y el único reintento de audio cuando la frase se cortó. La pública conserva su comportamiento.

## Incidencias y alcance

En una navegación activa, ROUTE y NAVIGATE podían recargar el mismo trazado. Al reconfigurar NavigationMetrics se vaciaba la memoria de avisos y se volvía a anunciar lo que quedaba de subida. PRO compara el contenido completo del trazado activo antes de reiniciar la guía. Si coincide conserva las métricas y el sentido y vuelve a leer los giros. Otra ruta, una salida nueva o una simulación no reutilizan esa comprobación.

Al salir y volver al recorrido se podía anunciar una subida con el sentido anterior. Al regresar se descarta el primer desplazamiento y se exigen 30 m netos en el sentido de marcha con los pasos ya filtrados por decideSentido. La espera afecta solo a las subidas. Antes de tener ese avance no se consume el aviso. El ZIP de diagnóstico PRO añade diario-salida.txt con la navegación real hasta la siguiente sesión. La pantalla mantiene sus últimas 40 entradas.

## Comprobación

Ejecutar python3 tests/subida_unica.py, python3 scripts/test-native-turns.py y bash scripts/bateria.sh. Con el perfil sintético inverso, la primera recarga volvía a anunciar la misma subida. Se comprueban diez recargas, cambios de sentido al reincorporarse, una salida nueva y la separación de diarios con más de 40 entradas. En una prueba local sobre un perfil grabado se forzaron 37 recargas idénticas. Sin recargas hubo dos avisos, con reinicios hubo 16 y conservando la sesión hubo dos. No se guarda el recorrido privado en el repositorio.

## Límites y reversión

La prueba reproduce el mecanismo. No permite atribuir todas las repeticiones observadas a recargas ni a la cobertura cartográfica. Falta escuchar el teléfono en campo. La memoria de avisos no persiste al morir el proceso ni se comparte entre versiones diferentes del trazado. Para revertir, revertir el commit de esta ficha y restaurar el APK PRO anterior.
