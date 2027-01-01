# T07 · El hayedo de Iturzuri y la parrilla camino de Garai

**1 de enero de 2027 · revisión PRO.** Partida en PRO 1.2.76, commit
`5f6f165b21fd66dc87dc47b62f9188f54a90b0b2`. Catálogo Rutas-Mallabia
`368ae5b8df6ea460bb581039a039dddad6d4d1f8`. Conservar la navegación automática,
la incorporación por el ramal real, las subidas y los controles anteriores.

## Qué confirmó el autor

El botón «Sobra» señaló tres indicaciones mal dadas. En los tres puntos hay que
conservar el aviso. El autor confirmó entrar en el hayedo antes de girar a la
izquierda y cruzar la parrilla antes de girar a la izquierda hacia el pinar.
La referencia de las hayas procede de la [ficha de la ruta](https://trabakutik.com/zengotitagarai.html).
La [ficha de Garai–Matiena](https://trabakutik.com/garaimatiena.html) también distingue la entrada del giro posterior.

| Km de ida | Antes | Indicación en PRO |
|---|---|---|
| 5,282 | Gira a la derecha | Entra en el hayedo y allí toma el sendero de la izquierda |
| 5,361 | Sigue recto por la derecha | Sigue el sendero junto a la primera fila de hayas |
| 5,836 | Gira a la derecha | Cruza la parrilla y luego gira a la izquierda al pinar |

El primer aviso está antes de la bifurcación. Medido a 25 m, el trazado pasa de
267° a 264° en el aviso y de 264° a 228° cerca del km 5,326. Invertir el lado y decir
«izquierda ahora» podría adelantar el giro. Al final, el camino cambia primero hacia
el oeste. La entrada al pinar viene después de la parrilla. Se compararon el trazado,
los cruces, las ortofotos PNOA del IGN y el ajuste de Valhalla a pie y en bici.
Bajo los árboles hay ramales muy próximos. El ajuste automático puede irse a la
pista vecina y la foto tampoco permite distinguir todas las sendas.

Los tres fragmentos del autor coincidieron con el trazado publicado, incluidos sus
solapes. El corte de ubicación registrado en el diario se investiga por separado si
se repite. Las frases equivocadas se reprodujeron en el simulador con señal estable.
No se guardan coordenadas, GPX personales ni el diario.

## Qué pasadas reciben el aviso de entrada

Los kilómetros se miden desde el comienzo del trazado publicado, también en la
vuelta. Para reconocer la misma entrada se revisaron las 86 rutas completas y las
25 pasadas de 21 rutas que se acercan a menos de 42 m del nudo. Se compararon
215 m de recorrido en los dos sentidos, desde 35 m antes hasta 180 m después,
cada 5 m. Se ajustó el inicio hasta 12 m en cada dirección buscando la menor
separación media. La última columna mide la máxima separación de las muestras
emparejadas. Es una comparación entre trazados, sin estimar el error del GPS real.

| Ruta | Sentido del aviso | Km del aviso | Antes | Separación máx. |
|---|---|---|---|---|
| zengotitagarai | Ida | 5,282 | Derecha | Referencia |
| axmakurandikoa | Ida | 4,656 | Derecha | 6,7 m |
| garaimatiena | Ida | 4,589 | Silencio | 6,5 m |
| sancristobal | Ida | 4,782 | Derecha | 5,1 m |
| iturrizuri | Inversa | 4,785 | Silencio | 6,8 m |
| zenarruza | Inversa | 26,723 | Silencio | 6,7 m |

Las cinco coincidencias adicionales se deducen de la geometría. Siguen pendientes
de corroboración física. El segundo aviso del hayedo y el del pinar siguen siendo
exclusivos de la ida de zengotitagarai. No trasladar el giro del pinar a quienes
continúan por el cemento.

### Las otras 19 pasadas conservan su propia guía

En esta lista el kilómetro localiza la mayor aproximación al cruce.

- maguna 4,737 y 7pago16 6,695 ya indican izquierda más adelante. Sus líneas
  se separan hasta 19,1 y 14,0 m respectivamente en este tramo. Confirmar el
  ramal antes de mover el aviso.
- exigente 34,693, hirutxikiak 19,140, garaimaguna 28,740, zengotitagane 4,923
  y zengotitamaguna 4,744 se separan entre 61,9 y 65,9 m en la comparación.
- betzun 2,745, oiz 2,427 y 8,074, zengotitaiturzuri 2,691 y 3,970,
  hirutxikiak 12,774, gereaiturzuriebike 7,493, gereaiturzuri 3,779,
  axmakuriturrizuri 10,120, longa 2,288, sarrimendi 2,456 y gereaiturzuriebike
  4,812 siguen otra trayectoria. Las segundas pasadas se midieron por separado.

## Protección frente a regresiones

- La tabla PASOS_HAYEDO de 08-cruces.js distingue ficha, sentido, versión, metros
  y rumbos de llegada y salida en varios puntos. Si se redibuja una ruta, revisar
  su caso antes de cambiar las referencias. No activar estas frases por cercanía.
- La decisión usa el tipo nativo 7 con frase completa, sin orden lateral en ese
  instante. La marca manual conserva el seguimiento del ramal y evita que el
  mapa la reemplace. Los atajos en vivo siguen a cargo de la guía de reincorporación.
- Si se arranca en medio de la ruta sin sentido confirmado se podía oír la frase
  de ida dos segundos antes de que el servicio reconociera la vuelta. La PRO
  espera la misma confirmación de marcha de 12 m que ya usa para las curvas en
  los índices con frase específica, incluso si hay otra orden en el sentido opuesto.
  También protege el aviso con frase de Urdaixa. Con mala precisión o si se empieza
  encima del cruce puede faltar margen. El simulador por giros fija su propio sentido.
- En la plantilla común faltaban los identificadores turnFase1, turnFase3 y
  turnRot3. La tarjeta fallaba antes de mostrarse. La prueba de Chromium ejercita
  ambas fases y el texto en las dos variantes. Es una reparación compartida de
  la interfaz. La rama de revisión prepara únicamente un instalador PRO.
- El simulador compara las dos listas, el tipo sin lado, la frase previa y la final.
  Hay tres pruebas de arranque a 60 km/h en sentido inverso. La prueba de
  5 km/h comprueba las frases completas. A 40 y 60 km/h el segundo aviso del
  hayedo puede sonar sin un preaviso independiente. Verificarlo en el móvil.
- El inventario frente a la PRO anterior da 10.430 avisos antes y 10.433 ahora.
  Se sustituyen cinco órdenes y se añaden tres. Los 10.201 de la pública se
  mantienen. Se ha vuelto a aplicar el mapa a las seis rutas con las mismas
  respuestas guardadas y se han comparado ambos sentidos con la versión anterior.

Antes de integrar, seguir [el protocolo común](../NAVIGATION_RULES.md). Ejecutar
`bash scripts/bateria.sh` con el catálogo, Chromium y el JAR de la prueba de
ajuste de mapa. Usar también `python3 tests/voz_osma.py` con y sin `--pro`.
Quedan ocho pasadas pendientes de validar en Osma por variante, recogidas en
las pruebas. Comprobar el audio real, los tiempos y la pantalla bloqueada en el
campo antes de trasladar las indicaciones a la pública. Para recuperar la versión
anterior, partir del commit de cabecera y conservar las grabaciones del teléfono.
