"""Empezar a grabar para el simulacro (2 dic 2026, el autor: «si estoy en
simulacion y le doy a navegar, deberia irse la simulacion directamente»).

Mientras simula, el servicio IGNORA las posiciones reales (onLocationChanged
solo deja pasar las del proveedor de mentira): grabar con el simulacro puesto
grabaria un recorrido inventado. Por eso la orden START (grabar) lo para antes
de nada. NAVIGATE no: el propio simulacro enciende la navegacion con ella.
"""
from pathlib import Path

src = Path('android/app/src/main/java/com/trabakutik/gps/TrackingService.java').read_text()
a = src.index('}else if("START".equals(action)){')
rama = src[a:src.index('}', src.index('beginRecording', a))]
assert 'paraSimulacion();' in rama, 'START para el simulacro'
assert rama.index('paraSimulacion();') < rama.index('start(true)'), 'y lo para ANTES de empezar a grabar'
nav = src[src.index('if("NAVIGATE".equals(action)){'):a]
assert 'paraSimulacion' not in nav, 'NAVIGATE no lo para: el simulacro se enciende con ella'
assert 'if(simulando!=SIM_PROVEEDOR.equals(l.getProvider()))return;' in src, 'el motivo sigue ahi: simulando, las posiciones reales no entran'
print('OK simulacion_grabar')
