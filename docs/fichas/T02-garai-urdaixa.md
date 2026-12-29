# Garai–Urdaixa · 29 de diciembre de 2026

El autor marcó cuatro curvas sobrantes en la ida y aportó los tramos locales y una captura de la primera curva de 79 grados. Se contrastaron los metros 5422, 6895, 6906 y 6915 con los índices 323, 393, 396 y 397 del trazado publicado. No se guardan coordenadas ni grabaciones.

La corrección se aplica solo a las curvas de ida de PRO que coincidan en ruta, lado y metro con una tolerancia de 3 m. Protege cruces, retornos, rotondas, hitos y avisos manuales. No se recorta la línea ni se cambia la regla general de lazos. El motivo concreto de cada curva no se deduce de su forma.

Al comparar el envío al servicio con la rama de apartes y deriva desaparecen cuatro curvas de ida. En PRO pasan de 28 maniobras a 24 y con Valhalla local de 27 a 23. La vuelta conserva 25 y 23 respectivamente. En la pública siguen 31 de ida y 26 de vuelta. El giro de ida del metro 6986 se mantiene en PRO sin mapa. Con mapa ya faltaba antes de este cambio. El cambio de sentido en el tramo del km 4,59 es una incidencia independiente.

Se prueba en tests/anade-mantente-por-ruta.test.cjs. Para revertir esta selección basta con retirar curvasSobrantesIdaPro de la ficha de esta ruta. El navegador necesita el código actualizado para interpretar esa clave. Pendiente comprobar la voz en móvil.
