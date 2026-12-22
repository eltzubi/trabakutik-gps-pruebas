#!/usr/bin/env python3
"""Prepara el mapa de carreteras que la Pro usa sin conexion (22 dic 2026).

Lo llama .github/workflows/mapa-euskadi.yml: convierte un extracto de OpenStreetMap en cuadros de Valhalla,
comprime cada uno y escribe indice.json. La app baja de ahi solo los cuadros de alrededor.
Uso: mapa-euskadi.py <extracto.osm.pbf> <carpeta_de_salida>
"""
import gzip, hashlib, json, os, subprocess, sys, time
import valhalla

pbf, salida = sys.argv[1], sys.argv[2]
programas = os.path.join(os.path.dirname(valhalla.__file__), 'bin')
cuadros = os.path.abspath(os.path.join(salida, 'cuadros'))
os.makedirs(cuadros, exist_ok=True)
config = json.loads(subprocess.check_output(
    [sys.executable, '-m', 'valhalla.valhalla_build_config', '--mjolnir-tile-dir', cuadros]))
ruta_config = os.path.join(salida, 'config.json')
with open(ruta_config, 'w') as f:
    json.dump(config, f)
subprocess.check_call([os.path.join(programas, 'valhalla_build_tiles'), '-c', ruta_config, pbf],
                      env=dict(os.environ, PATH=programas + os.pathsep + os.environ['PATH']))
indice, total = {}, 0
for base, _, ficheros in os.walk(cuadros):
    for nombre in ficheros:
        if not nombre.endswith('.gph'):
            continue
        ruta = os.path.join(base, nombre)
        relativa = os.path.relpath(ruta, cuadros).replace(os.sep, '/')
        with open(ruta, 'rb') as f:
            datos = gzip.compress(f.read(), 9, mtime=0)
        # Los ficheros de una publicacion de GitHub no admiten carpetas: «2/000/758/123.gph» → «2-000-758-123.gph.gz».
        with open(os.path.join(salida, relativa.replace('/', '-') + '.gz'), 'wb') as f:
            f.write(datos)
        indice[relativa] = [len(datos), hashlib.sha256(datos).hexdigest()[:16]]
        total += len(datos)
if not indice:
    sys.exit('No ha salido ningun cuadro')
with open(os.path.join(salida, 'indice.json'), 'w') as f:
    json.dump({'version': time.strftime('%Y%m%d%H%M'), 'cuadros': indice}, f, separators=(',', ':'))
print('%d cuadros, %.1f MB comprimidos' % (len(indice), total / 1e6))
