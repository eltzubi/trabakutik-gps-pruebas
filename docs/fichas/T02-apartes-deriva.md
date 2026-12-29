# PRO · Lazos breves y paradas

Revisión de la rama revision/pro-apartes-deriva a partir de c658b45, con Rutas-Mallabia 368ae5b8. Experimental. Sigue pendiente probar a pie y en bicicleta en un móvil.

## B · Trazado de navegación

Se filtra la lista de maniobras calculadas sobre el trazado original. Se conservan los índices, la polilínea, las alturas, los kilómetros y los GPX. Se aplica en ambos sentidos, en PRO, después de las correcciones manuales. La pública comparte los archivos generados y conserva su comportamiento.

Solo se silencian curvas en un tramo de entre 10 y 40 m que vuelve a menos de un 30 % de su longitud y a 5 m como máximo. La entrada y la salida deben continuar con una diferencia de hasta 25 grados. Se descartan los extremos sin perspectiva, los nodos y rotondas cercanos y los tramos con un cruce, retorno, herradura, hito o corrección manual dentro o a 12 m de sus límites. Son criterios geométricos, no distancias de aviso.

Se compararon las listas de Android en Chromium, con BTB, para 86 rutas en dos sentidos, en pública, PRO y PRO con las respuestas locales de Valhalla 3.9.1. Se comparó el tipo, índice, lado, salida y texto del hito. No se compararon los campos auxiliares ga, ra y rb. En PRO con y sin mapa desaparecen únicamente las tres curvas de Garai–Urdaixa en sentido publicado, índices 261, 263 y 264, y la curva de Santamañazar–Andikoa en ambos sentidos, índice 1171. La pública conserva sus listas. No se eliminaron en bloque los 66 intervalos sospechosos del estudio preliminar. Se conservan los dos giros de Lekeitio, km 31,540 y 31,545, hasta contrastar la bifurcación sobre el terreno.

La posición todavía se proyecta en el trazado completo. El cambio no resuelve una inversión errónea de sentido mientras se avanza, como la reproducida en Garai–Urdaixa. Tampoco resuelve los desacuerdos de rotondas o de Asuntza con el mapa opcional.

## C · Parada con GPS activo

Solo en PRO, con el interruptor de ignorar saltos activo y fuera de la simulación. El filtro confirma tres segundos de velocidad inferior a 0,20 m/s y precisión de 20 m o mejor dentro de un radio de 3 a 8 m. Tras confirmar admite fluctuaciones inferiores a 0,45 m/s en ese radio. Se libera por movimiento, ausencia de velocidad, precisión insuficiente o discontinuidad de las medidas. No se deduce una parada de la mera forma de una curva.

Durante la parada se conserva la posición en pantalla, la llegada y la vigilancia de desvíos. Se suspenden los giros, las curvas y la decisión de invertir el sentido. El filtro de grabación recibe velocidad cero mientras dura la parada. No se borran puntos anteriores. Las primeras muestras, una marcha muy lenta o una señal de baja calidad todavía requieren comprobación de campo.

## Repetición y reversión

Desde la raíz, ejecutar node --test tests/apartes.test.cjs, python3 tests/regression_tracking.py y bash scripts/bateria.sh con RUTAS_MALLABIA configurada. La prueba sintética Java comprueba el estado de parada. El simulador de rutas a velocidad constante no activa esa nueva condición. Verificar en móvil la detención, el arranque en un cruce, la vuelta a la ruta y la alerta de desvío, con la pantalla bloqueada y con el mapa encendido y apagado. Para retirar ambos cambios se puede revertir el commit de esta rama. No publicar sin validar.

## Paso a la pública

La pública incorpora el filtro de reposo y el de lazos pequeños. Al comparar por metro y sentido con la referencia pública anterior desaparecen once curvas automáticas en cinco lazos. Garai–Urdaixa pierde una por sentido en 4,470 y tres de ida entre 4,588 y 4,602. Aixola–Intxorta en 3,026, Urkiola–Anboto en 11,130 y Santamañazar–Andikoa en 26,822 pierden una por sentido. En cada lazo se ha comprobado que el trazado vuelve a menos de cinco metros. El catálogo de ramales difiere entre versiones y por eso PRO protege algunos de estos puntos. No se recorta el GPX. Las curvas cerca de ramales pendientes de confirmar se mantienen.
