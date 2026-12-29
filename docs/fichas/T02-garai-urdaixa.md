# Garai–Urdaixa · 29 de diciembre de 2026

El autor marcó cuatro curvas sobrantes en la ida y aportó los tramos locales y una captura de la primera curva de 79 grados. Se contrastaron los metros 5422, 6895, 6906 y 6915 con los índices 323, 393, 396 y 397 del trazado publicado. No se guardan coordenadas ni grabaciones.

La corrección se aplica solo a las curvas de ida de PRO que coincidan en ruta, lado y metro con una tolerancia de 3 m. Protege cruces, retornos, rotondas, hitos y avisos manuales. No se recorta la línea ni se cambia la regla general de lazos. El motivo concreto de cada curva no se deduce de su forma.

Al comparar el envío al servicio con la rama de apartes y deriva desaparecen cuatro curvas de ida. En PRO pasan de 28 maniobras a 24 y con Valhalla local de 27 a 23. La vuelta conserva 25 y 23 respectivamente. En la pública siguen 31 de ida y 26 de vuelta. El giro de ida del metro 6986 se mantiene en PRO sin mapa. Con mapa ya faltaba antes de este cambio. El cambio de sentido en el tramo del km 4,59 es una incidencia independiente.

Se prueba en tests/anade-mantente-por-ruta.test.cjs. Para revertir esta selección basta con retirar curvasSobrantesIdaPro de la ficha de esta ruta. El navegador necesita el código actualizado para interpretar esa clave. Pendiente comprobar la voz en móvil.

## Actualización del autor · «Continúa por este camino»

En la ida PRO del km 5,422 se sustituye el silencio de la primera revisión por la frase indicada por el autor. La antigua curva izquierda de 79 grados se convierte en una indicación sin lado, fijada al mismo índice 323. Las tres curvas del lazo final siguen suprimidas. No se añade otra orden en el km 5,539, donde la mira se encontraba a 57 m del trazado.

En el tramo de 5350 a 5530 m a 5 km/h se comprueban el preaviso, «Continúa por este camino» y el giro a la izquierda del km 5,506. El simulador conserva la frase personalizada recibida por Android en un campo separado del hito. La ida queda en 25 indicaciones sin mapa y 24 con mapa. No cambian la vuelta ni la pública. Pendiente escuchar la voz en el teléfono.

## Paso a la pública

La pública también dice «Continúa por este camino» en la ida del km 5,422 y omite las tres curvas del lazo entre 6,895 y 6,915. El nombre histórico curvasSobrantesIdaPro se conserva en los datos. El giro posterior del km 5,506 sigue en PRO, donde se detectaba con los ramales del IGN. La pública no lo tenía. En tests/cruces_simulador.py se verifica por separado lo que recibe y dice cada versión.
