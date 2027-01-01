#!/usr/bin/env bash
# LA BATERIA ENTERA, UNA SOLA ORDEN (3 dic 2026, el autor: «arreglamos y rompemos por otro lado
# durante semanas»). Sale con 1 si CUALQUIER paso falla y dice cuales. No se sube sin un 0:
#   if ! bash scripts/bateria.sh; then echo "no se sube"; fi
# Los datos de Rutas-Mallabia: RUTAS_MALLABIA=<ruta> (en la nube, /home/user/rutas-mallabia).
cd "$(dirname "$0")/.." || exit 2
export RUTAS_MALLABIA="${RUTAS_MALLABIA:-/home/user/rutas-mallabia}"
fallos=()
paso(){ local nombre="$*"; if ! "$@" >/tmp/bateria-paso.log 2>&1; then fallos+=("$nombre"); echo "FALLA: $nombre"; cp /tmp/bateria-paso.log "/tmp/bateria-fallo-${#fallos[@]}.log"; tail -4 /tmp/bateria-paso.log | cut -c1-200; else echo "ok:    $nombre"; fi; }
paso node scripts/construye.cjs --comprueba
paso node scripts/revisa-tipos.cjs
paso node --test tests/*.test.cjs
paso node scripts/test-browser.cjs
paso python3 scripts/test-native-turns.py
paso python3 tests/subida_unica.py
paso python3 tests/guia_dinamica.py
# El adaptador de Valhalla usa org.json de Android. En la JVM se comprueba con la
# dependencia local indicada en T07. La batería nunca intenta descargar un JAR.
if [ -n "${JSON_JAR:-}" ]; then
  paso python3 tests/ajuste_mapa.py
else
  echo "PENDIENTE: ajuste del mapa PRO. Define JSON_JAR para ejecutar tests/ajuste_mapa.py"
fi
for t in regression_tracking sin_senal_gps silencio background_lifecycle giros_limite grabaciones_borrar caida_sos barometro llegada fuera_ruta_igual tiempo_marcha informe_fallo voz_activada voz_reintento caida_aviso simulacion_grabar firma_flujo frase_info_giro frase_unica entrada_gpx tolerancia_rotonda diagnostico_grabacion copia_marcas; do
  paso timeout 300 python3 "tests/$t.py"
done
paso python3 scripts/test-gasto-bateria.py
paso python3 scripts/test-nombre-descarga.py
# LOS CANDADOS: lo que ya se consiguio no puede volver atras.
paso node scripts/avisos-referencia.cjs        # cruces revisados (los pendientes no cuentan) y foto
paso node scripts/marcas-campo.cjs --candado   # marcas del autor ya resueltas
# Como la Pro, con los ramales del IGN: ningun cruce revisado ni marca resuelta se estropea.
paso node scripts/avisos-referencia.cjs --oficial
paso node scripts/marcas-campo.cjs --candado --oficial
paso node scripts/auditoria-avisos.cjs --cruces --candado   # cruces y rotondas sin aviso: solo pueden bajar
paso node scripts/auditoria-avisos.cjs --cruces --candado --pro   # lo mismo sin las curvas que la Pro calla
# El servicio de verdad, con un GPS que falla: avisos perdidos, tarde, repetidos, falsos «fuera» y falsas vueltas.
paso python3 scripts/simula-campo.py --rapido --candado
paso python3 scripts/simula-campo.py --rapido --candado --pro
if [ ${#fallos[@]} -gt 0 ]; then echo; echo "BATERIA EN ROJO (${#fallos[@]}): ${fallos[*]}"; exit 1; fi
echo; echo "BATERIA EN VERDE"
