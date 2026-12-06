# Recon de la navegación de Wikiloc (6 dic 2026)

Hecho con la habilidad `replica-recon`, **solo con fuentes públicas** (ayuda de Wikiloc y fichas de las tiendas).
No se ha leído ni copiado nada de su código, y no se debe: la regla de estas habilidades es estudiar qué
hace una app y traer la idea, nunca su código, textos ni imágenes.

## Qué hace Wikiloc al seguir una ruta (lo que dicen sus fuentes)
| Función | Qué se sabe | Fuente |
|---|---|---|
| Alertas sonoras | Al seguir una ruta, avisa con **sonidos** cuando te **alejas**, cuando **vuelves** y cuando **te saltas un tramo** | [Ayuda: alertas sonoras](https://help.wikiloc.com/article/107-app-sound-alerts) |
| Voz | La propia ayuda dice que **por ahora la app no da indicaciones por voz** (sin fecha, puede estar desfasado) | misma |
| Indicador de rumbo | Premium: «indicador de rumbo y alertas sonoras si te sales» | [Ficha en App Store](https://apps.apple.com/us/app/-/id432102730) |
| Seguir = grabar | Para seguir una ruta hay que estar grabando; así puede avisar si te desvías | [Ayuda](https://help.wikiloc.com/article/2143-why-cant-i-follow-a-trail-without-recording-it) |
| Sin cobertura | Rutas «disponibles sin conexión» se siguen sin red, con el mapa bajado antes | [Ayuda](https://help.wikiloc.com/article/732-follow-trail-offline) |
| Ajustes | No hay en las fuentes un ajuste de sensibilidad; el volumen es el del sistema | misma |

**Conclusión importante:** Wikiloc **no tiene navegación de cruces, rotondas ni giros**. Solo avisa de salirse,
volver y saltarse un tramo, con sonidos. No hay un «código de navegación de Wikiloc» que replicar para lo
que a ti te falla: Trabakutik ya avisa de más cosas (giros, cruces, rotondas, herraduras, subidas, fuentes).

## Comparación con Trabakutik
| | Wikiloc | Trabakutik hoy |
|---|---|---|
| Salirse de la ruta | Sonido | Voz + pantalla («a 140 metros hacia el suroeste está la salida») |
| Volver a la ruta | Sonido | «De nuevo en la ruta» |
| **Saltarse un tramo** | **Sí** | **No verificado** (ver abajo) |
| Giros, cruces, rotondas | No | Sí (ver `docs/especificacion-avisos.md`) |
| Subidas, fuentes | No | Sí |
| Sin cobertura | Mapa offline por ruta | Mapa guardado + service worker |

## Ideas que sí se pueden traer (limpias, de comportamiento)
1. **Aviso de «te has saltado un tramo»**: si la posición salta hacia delante en la ruta más de X metros sin
   haber pasado por el tramo intermedio, avisar. Hay que mirar antes si `NavigationMetrics`/el servicio ya
   lo hacen (no lo he comprobado). Es lo único de Wikiloc que no sé si tenemos.
2. **Sensibilidad del aviso de fuera de ruta** como ajuste. Otras apps lo hacen
   ([HiiKER](https://support.hiiker.app/article/how-to-use-hiikers-off-route-warnings-feature) tiene niveles,
   [AllTrails](https://support.alltrails.com/hc/en-us/articles/37213407013908-Wrong-turn-alerts) avisa a 50 m).
3. **Sonidos distintos** para salirse / volver / tramo saltado, además de la voz, por si no hay voz en el móvil.

## Lo que NO se va a hacer
Copiar código, textos, sonidos o capturas de Wikiloc, leer sus paquetes ni sus llamadas de red. Y no se
promete que esto arregle los avisos de cruces: Wikiloc no los tiene.

---

# Recon de la navegación de Komoot (6 dic 2026)

Mismas reglas: solo fuentes públicas, nada de su código, textos ni imágenes.

## Qué se sabe
| Función | Qué se sabe | Fuente |
|---|---|---|
| Voz giro a giro | Sí, con audio en segundo plano; Komoot **no publica** a qué distancia o con qué antelación habla | [Ficha en App Store](https://apps.apple.com/gb/app/id447374873) |
| Fuera de ruta | Avisa y **recalcula la ruta solo con conexión**; sin red avisa y enseña la distancia a la ruta | [Funciones](https://www.komoot.com/features), [DC Rainmaker](https://www.dcrainmaker.com/2026/01/komoots-offline-routing.html) |
| Precisión del GPS | Dibuja un **círculo rojo** cuando la precisión es peor de unos 10 m | [Ayuda](https://support.komoot.com/hc/articles/360024733651) |
| GPX importado | La app lo reprocesa y puede dar avisos de «fuera de ruta» falsos | [Foro Suunto](https://forum.suunto.com/topic/15071/several-navigation-issues-feedback?page=3) |

## Qué se queja la gente de Komoot (reseñas, anecdotas, sin medir)
- Avisa **demasiado pronto**, o tarde; a veces manda girar por una **simple curva**; a veces manda por un
  camino que no existe ([Road.cc](https://road.cc/review/258817-komoot-app), [Trustpilot](https://nz.trustpilot.com/review/komoot.com)).
- Es decir, **los mismos fallos que tenemos nosotros**. Komoot no es un patrón de «funciona al 100 %».

## Lo que sí hay público y sirve de referencia: la antelación por tiempo
La documentación abierta de [OsmAnd](https://docs.osmand.net/docs/technical/algorithms/voice-prompt-triggering) explica que
la distancia del aviso sale de **un tiempo de antelación convertido con la velocidad** (por ejemplo, «gira en X m» a unos
22 s y «prepárate» a unos 115 s). Trabakutik **ya hace lo mismo** (`distanciasDeAviso` en `08-cruces.js`: la entrada, el
primer aviso, el «ahora» y las curvas son segundos de marcha con suelos y techos), así que no hay nada que traer ahí.

## Conclusión
De Komoot no se puede replicar el código de avisos (no es público) y sus reseñas muestran los mismos problemas que
tenemos. De lo público, lo único nuevo para nosotros:
1. **Círculo de precisión del GPS** cuando es mala (más de ~10 m): ayuda a entender por qué un aviso llega tarde o mal.
   Hay que mirar si la página ya lo muestra antes de añadirlo.
2. **Distancia a la ruta al estar fuera**, incluso sin cobertura (nosotros ya decimos «a 140 metros hacia el suroeste»).
