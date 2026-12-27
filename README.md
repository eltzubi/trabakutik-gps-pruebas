# Trabakutik GPS

Navegador GPS para rutas de monte y bici desde Trabakua (Mallabia, Bizkaia). Avisa por voz de los giros, graba el recorrido y sigue funcionando con la pantalla apagada y el móvil en el bolsillo.

**[Instalar en Android](https://eltzubi.github.io/trabakutik-gps-pruebas/instalar.html)** · **[Abrir en el navegador](https://eltzubi.github.io/trabakutik-gps-pruebas/nuevo.html)** · **[trabakutik.com](https://trabakutik.com)**

## Qué hace

- Guía por las rutas publicadas en Trabakutik o por un GPX tuyo, en los dos sentidos.
- Avisa por voz de giros, cruces y rotondas, y de cuándo te sales de la ruta.
- Graba la salida y la guarda en GPX.
- Permite crear rutas sobre el mapa, con su perfil de alturas.
- Tiene un botón SOS manual para copiar o compartir tu posición. No detecta caídas ni envía SMS.

La aplicación necesita Android 8 o posterior. En iPhone solo funciona la página web: sirve para navegar con la pantalla encendida, pero no suenan los avisos con el móvil bloqueado.

## Las piezas

| Pieza | Qué es | Cómo llega al móvil |
|---|---|---|
| `nuevo.html` | La página: mapa, rutas, creador y cálculo de los avisos | GitHub Pages, sin reinstalar |
| `android/` | La app: muestra la página y añade GPS, voz y grabación en segundo plano | Hay que instalar el APK nuevo |

Del mismo código salen dos aplicaciones:

- **Trabakutik GPS**, la pública. GitHub la compila y la deja en la página de instalación.
- **Trabakutik Pro**, la del autor (`-Ppro=true`). Lleva la página dentro y se descarga desde Actions, en el flujo «Compilar Trabakutik Pro».

## Carpetas

| Ruta | Contenido |
|---|---|
| `src/` | Código de la página: `src/js/` y `src/nuevo.plantilla.html` |
| `android/` | Aplicación Android, en Java |
| `data/` | Rutas, alturas, cruces y correcciones de avisos por ruta |
| `scripts/` | Montaje de la página, batería de pruebas y medición de avisos |
| `tests/` | Pruebas, cruces revisados y marcas de campo |
| `docs/` | Decisiones, especificación de los avisos y estudios |

`nuevo.html` y `nuevo-pro.html` son generados: no se editan a mano.

## Trabajar en el código

Hacen falta Node, Python 3, un JDK y Playwright con Chromium. También el repositorio [`rutas-mallabia`](https://github.com/eltzubi/rutas-mallabia), que tiene los trazados con los que se miden los avisos.

```bash
# Montar la página después de tocar src/
node scripts/construye.cjs

# Pasar toda la batería
RUTAS_MALLABIA=/ruta/a/rutas-mallabia bash scripts/bateria.sh
```

La batería tiene que salir en verde antes de cada subida a `main`.

Antes de cambiar un aviso:

1. Lee [`docs/especificacion-avisos.md`](docs/especificacion-avisos.md), que dice qué debe hacer el navegador.
2. Busca el caso en [`docs/decisiones.md`](docs/decisiones.md), por si ya se probó.
3. Si el fallo es de una sola ruta, corrígelo en `data/avisos-manuales.json` y no en la regla general.
4. Mide el efecto en todas las rutas con `node scripts/avisos-referencia.cjs`.

Las reglas de trabajo completas están en [`CLAUDE.md`](CLAUDE.md).

## Mapas

© OpenStreetMap, © Instituto Geográfico Nacional y © MapTiler. El mapa se dibuja con [Leaflet](https://leafletjs.com).

## Privacidad

Regla del repositorio: no se suben coordenadas ni recorridos personales del autor. Los GPX de `tests/referencia/trazados/` están excluidos de git.

## Aviso

Los avisos pueden fallar. En el monte y en la carretera manda lo que ves, no lo que dice el móvil.
