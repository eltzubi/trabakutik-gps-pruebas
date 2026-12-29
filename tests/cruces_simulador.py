"""Comprueba la entrada real del simulador, incluidas rutas fuera de la batería rápida."""
from bisect import bisect_right
import json
import math
import re
import subprocess
import sys
import tempfile
from pathlib import Path


def lee(fichero):
    with fichero.open(encoding='utf-8') as f:
        puntos = [tuple(map(float, next(f).split())) for _ in range(int(next(f)))]
        dist = [0.]
        for (lat, lon), (la, lo) in zip(puntos, puntos[1:]):
            dx = (lo - lon) * math.cos(math.radians((la + lat) / 2))
            dist.append(dist[-1] + 111195 * math.hypot(dx, la - lat))
        giros = {}
        for sentido in ('ida', 'vuelta'):
            giros[sentido] = []
            for _ in range(int(next(f))):
                i, lado, tipo, matiz, _ = map(int, next(f).split()[:5])
                giros[sentido].append((dist[i], lado, tipo, matiz))
    return puntos, dist, giros


def interpola(puntos, dist, m):
    i = bisect_right(dist, m)
    if i == 0 or i == len(dist):
        raise ValueError(f'No hay trazado alrededor del metro {m}')
    t = (m - dist[i - 1]) / (dist[i] - dist[i - 1])
    return tuple(a + t * (b - a) for a, b in zip(puntos[i - 1], puntos[i]))


def pasos_osma(puntos, dist, referencia):
    # Solo para este cruce. Línea completa, también cuando no hay un vértice
    # en el cruce. No confundir pasadas distintas por el mismo lugar.
    lat, lon = referencia
    escala = math.cos(math.radians(lat)) * 111195
    xy = [((b - lon) * escala, (a - lat) * 111195) for a, b in puntos]
    mejor = None
    for i, ((x, y), (a, b)) in enumerate(zip(xy, xy[1:])):
        dx, dy = a - x, b - y
        t = min(1, max(0, -(x * dx + y * dy) / max(dx * dx + dy * dy, 1e-8)))
        d = math.hypot(x + t * dx, y + t * dy)
        if d <= 40 and (mejor is None or d < mejor[0]):
            mejor = d, dist[i] + t * (dist[i + 1] - dist[i])
        if mejor and math.hypot(a, b) > 40:
            yield mejor[1], xy
            mejor = None
    if mejor:
        yield mejor[1], xy


def rama(xy, dist, m, signo):
    # Rumbos desde el cruce a dos puntos del trazado, contrastados con
    # caminos-zona. Las zonas intermedias requieren revisión manual.
    lados = set()
    for metros in (100, 140):
        x, y = interpola(xy, dist, m + signo * metros)
        grados = math.degrees(math.atan2(x, y)) % 360
        if grados < 24 or grados > 345:
            lados.add('Trabakua')
        elif 190 <= grados <= 223:
            lados.add('general')
        elif 231 <= grados <= 255:
            lados.add('pista')
        else:
            return '?'
    return lados.pop() if len(lados) == 1 else '?'


def comprueba_osma(directorio):
    # Referencia de la ruta pública, sin guardar coordenadas. Las pasadas de
    # regreso dentro de una circular NO son la navegación en sentido inverso.
    pts, dist, _ = lee(directorio / 'zengotitagane.txt')
    referencia = interpola(pts, dist, 1938)
    catalogo = json.loads(Path('data/rutas.json').read_text(encoding='utf-8'))['es']
    esperados = json.loads(Path('tests/referencia/pasos-osma.json').read_text(encoding='utf-8'))
    fallos, pendientes = [], []
    total = 0
    if set(esperados) - set(catalogo):
        raise AssertionError(f'Faltan rutas revisadas: {sorted(set(esperados) - set(catalogo))}')
    for nombre in catalogo:
        pts, dist, giros = lee(directorio / (nombre + '.txt'))
        pasos = list(pasos_osma(pts, dist, referencia))
        previstos = esperados.get(nombre, [])
        if len(pasos) != len(previstos):
            fallos.append(f'{nombre}: se esperaban {len(previstos)} pasos y aparecen {len(pasos)}')
            continue
        for (m, xy), (metro, antes, despues, aviso) in zip(pasos, previstos):
            total += 1
            sitio = f'{nombre} m {m:.0f}'
            ramas = (rama(xy, dist, m, -1), rama(xy, dist, m, 1))
            if abs(m - metro) > 20 or ramas != (antes, despues):
                fallos.append(f'{sitio}: revisar el trazado, se esperaba {(metro, antes, despues)}, llega {ramas}')
                continue
            for sentido in ('ida', 'vuelta'):
                cerca = [g for g in giros[sentido] if abs(g[0] - m) <= 100]
                origen, destino = ramas if sentido == 'ida' else ramas[::-1]
                if 'pista' not in ramas:
                    if cerca:
                        fallos.append(f'{sitio} {sentido}: sigue en la general, sobra {cerca}')
                    continue
                lado = 1 if destino == 'pista' else -1
                if not cerca and aviso == 'pendiente':
                    pendientes.append(f'{sitio} {sentido} {origen} → {destino}')
                elif len(cerca) != 1 or cerca[0][1:] != (lado, 1, 0):
                    fallos.append(f'{sitio} {sentido}: {origen} → {destino}, giros {cerca}')
                elif aviso != 'pendiente' and abs(cerca[0][0] - aviso) > 15:
                    fallos.append(f'{sitio} {sentido}: el giro se desplazó desde {aviso} hasta {cerca[0][0]:.0f}')
    print(f'Osma: {len(catalogo)} rutas, {total} pasos en ambos sentidos')
    for p in pendientes:
        print('PENDIENTE de validar, sin aviso:', p)
    if fallos:
        raise AssertionError('\n'.join(fallos))


def comprueba_giros(directorio):
    # Marcas del autor del 24, 27 y 28 de diciembre. Metros del trazado publicado,
    # también en la vuelta. Una sola decisión por cruce, con su tipo y matiz.
    derecha, izquierda = (1, 1, 0), (-1, 1, 0)
    sigue_dcha, sigue_izda = (1, 2, 1), (-1, 2, 1)
    casos = [
        ('zengotitaosmagain', 2425, izquierda, derecha),
        ('mendibilatzetik', 1842, izquierda, derecha),
        ('mendibilatzetik', 1894, sigue_izda, None),
        ('mendibilatzetik', 5224, derecha, izquierda),
        ('mendibil', 1755, sigue_izda, None),
        ('iturreta', 1416, sigue_dcha, None),
        ('vueltaoiz', 23715, sigue_dcha, None),
    ]
    fallos = []
    for nombre, metro, ida, vuelta in casos:
        _, _, giros = lee(directorio / (nombre + '.txt'))
        for sentido, esperado in [('ida', ida), ('vuelta', vuelta)]:
            cerca = [g[1:] for g in giros[sentido] if abs(g[0] - metro) <= 15]
            if cerca != ([] if esperado is None else [esperado]):
                fallos.append(f'{nombre} {sentido} m {metro}: se esperaba {esperado}, llegó {cerca}')
    if fallos:
        raise AssertionError('\n'.join(fallos))
    print('OK: giros, lados y ramales en ambos sentidos en la entrada del simulador')


def reproduce(clases, archivo, inicio, fin, kmh):
    puntos, dist, _ = lee(archivo)
    paso = (1 if fin > inicio else -1) * kmh / 3.6
    with tempfile.NamedTemporaryFile(mode='w', encoding='utf-8') as f:
        f.write(archivo.read_text(encoding='utf-8'))
        for s in range(int((fin - inicio) / paso) + 1):
            m = inicio + s * paso
            lat, lon = interpola(puntos, dist, m)
            print(s * 1000, lat, lon, 5, abs(paso), file=f)
        f.flush()
        out = subprocess.check_output(['java', '-cp', str(clases), 'com.trabakutik.gps.NativeTurnsTest', f.name], text=True)
    return [linea.split('\t', 2) for linea in out.splitlines()]


def comprueba_frases(directorio, pro):
    # La distancia del preaviso puede variar. Conservamos literalmente el hito,
    # la maniobra, el orden y las repeticiones. No se mide la duración del audio.
    derecha = ['gira a la derecha', 'Gira a la derecha ahora']
    sigue = ['sigue por la derecha', 'Sigue por la derecha ahora']
    roble = ['gira a la izquierda', 'Gira a la izquierda ahora',
             'El camino sale detrás del roble. sigue por la izquierda', 'Sigue por la izquierda ahora']
    casos = [
        ('zengotitaosmagain', 1700, 2210, derecha),
        ('zengotitaosmagain', 2260, 2490, ['gira a la izquierda', 'Gira a la izquierda ahora']),
        ('zengotitagane', 1750, 2260, derecha),
        ('zengotitagane', 2160, 1800, ['Entramos de pista a asfalto. gira a la izquierda', 'Gira a la izquierda ahora']),
        ('vueltaoiz', 1570, 2030, []),
        ('vueltaoiz', 23520, 23780, sigue),
        ('iturreta', 1260, 1470, sigue),
        ('mendibilatzetik', 1640, 1945, roble),
        ('mendibil', 1530, 1810, roble),
        ('mendibilatzetik', 5020, 5290, ['Dos caminos a la derecha, coge el izquierdo. gira a la derecha', 'Gira a la derecha ahora']),
        ('mendibilatzetik', 5400, 5150, ['Dos caminos a la izquierda, coge el derecho. gira a la izquierda', 'Gira a la izquierda ahora']),
    ]
    urdaixa = ['continúa por este camino', 'Continúa por este camino']
    if pro:
        urdaixa += ['gira a la izquierda', 'Gira a la izquierda ahora']
    casos.append(('garaiurdaixa', 5350, 5530, urdaixa))
    fallos = []
    with tempfile.TemporaryDirectory() as tmp:
        fuente = Path(tmp) / 'NativeTurnsTest.java'
        subprocess.run([sys.executable, 'scripts/test-native-turns.py', '--replay', '--saca',
                        str(fuente)] + (['--pro'] if pro else []), check=True)
        subprocess.run(['javac', '-d', tmp, str(fuente)], check=True)
        for nombre, a, b, esperado in casos:
            filas = reproduce(tmp, directorio / (nombre + '.txt'), a, b, 5)
            frases = [re.sub(r'En \d+ metros, ', '', texto) for _, _, texto in filas
                      if not texto.startswith(('Ya estás en la ruta', 'Vas en sentido inverso', 'Siguiente '))]
            if frases != esperado:
                fallos.append(f'{nombre} {a}–{b} m: se esperaba {esperado}, se obtuvo {frases}')
    if fallos:
        raise AssertionError('\n'.join(fallos))
    print(f'OK: {len(casos)} secuencias de voz del servicio a 5 km/h')


if __name__ == '__main__':
    ruta = Path(sys.argv[1])
    comprueba_osma(ruta)
    comprueba_giros(ruta)
    comprueba_frases(ruta, '--pro' in sys.argv)
