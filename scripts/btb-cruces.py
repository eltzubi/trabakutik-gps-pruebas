#!/usr/bin/env python3
"""Suma a los cruces de OpenStreetMap las ramas que solo tiene la cartografia de Bizkaia (BTB).

    python3 scripts/baja-btb.py                 # una vez: .cache-btb/
    python3 scripts/btb-cruces.py [--informe]   # escribe data/cruces-zona-btb.json

Solo para la APK de aprendizaje (9 de diciembre de 2026). Lo pidio el autor: «¿no hay otro
tipo de mapa mas visible o que funcione mejor a la hora de navegar?». Medido ese dia sobre las
80 rutas, en lo que cae en Bizkaia: a 15 m o menos de un camino, OpenStreetMap cubre el 92,6 %
de los puntos, la BTB el 92,5 % y las dos juntas el 97,5 %. Cada una tiene lo que le falta a la
otra. En la curva del km 15,04 de barinagazuzen la BTB tiene las dos pistas (la principal, por
la que va la ruta, y la de las rodadas, secundaria) y OpenStreetMap no las separa.

Que hace. Parte de data/cruces-zona.json de la web TAL CUAL: ningun cruce de OSM se mueve ni
pierde ninguna rama. Encima:
  1. Construye la red de la BTB (sus lineas se tocan por los extremos; una que acaba encima de
     otra se cuenta como cruce en T) y saca sus nodos de tres ramas o mas.
  2. Una rama de la BTB es PROPIA si a 25, 40 y 60 m por ella esta, en su mayoria, a mas de
     DUP_M de cualquier camino de OSM: es un camino que OSM no tiene. Las demas son el mismo
     camino que OSM, desplazado unos metros, y no se suman: dos lineas para un camino son
     justo lo que hace inventar cruces (los 96 tramos duplicados del lapiz).
  3. Si hay un cruce de OSM a menos de JUNTA_M, se le anaden las ramas propias que no caigan a
     menos de ANGULO_MIN de una que ya tenga. Si no lo hay y el nodo tiene alguna rama propia,
     seria un cruce nuevo, con todas sus ramas: eso esta APAGADO (CRUCES_NUEVOS), por lo medido.
  4. Una rama por la que en la BTB no se llega a SIN_SALIDA_M m sin volver ni tocar OSM es una
     entrada (la de un caserio) y NO se suma: no es por donde nadie se equivoca, y medido sobre
     las rutas cambiaba el lado del aviso del cruce de al lado.
El formato de salida es el de cruces-zona.json, y lo lee el mismo descifraZona.
Datos: Diputacion Foral de Bizkaia, BTB 1:5000, CC BY 4.0; (c) colaboradores de OpenStreetMap, ODbL.
"""
import base64, glob, json, math, os, sys

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WEB = os.environ.get('RUTAS_MALLABIA') or next((p for p in (os.path.join(RAIZ, '..', n) for n in ('Rutas-Mallabia', 'rutas-mallabia')) if os.path.isdir(p)), None)
CACHE = os.path.join(RAIZ, '.cache-btb')
SALIDA = os.path.join(RAIZ, 'data', 'cruces-zona-btb.json')

DUP_M = 12.0         # a menos de esto de OSM, es el mismo camino
JUNTA_M = 15.0       # un nodo de la BTB a menos de esto de un cruce de OSM es ese cruce
ANGULO_MIN = 35.0    # una rama nueva tan pegada a otra que ya esta no la distingue nadie
RECTO_MIN = 150.0    # dos ramas de la BTB de la misma clase asi de opuestas son el mismo camino que sigue
NODO_M = 2.5         # extremos de la BTB a menos de esto son el mismo nodo
RUMBO_M = 6.0        # el rumbo de una rama, al punto a estos metros
LEJOS_M = 25.0       # el punto lejano de una rama, como en make_cruces_calles.py
SIN_SALIDA_M = 300.0
# CRUCES NUEVOS DE LA BTB: apagados. Medido el 9 de diciembre de 2026 con media zona: sumarlos
# movia 150 avisos y 23 eran sospechosos (10 con el lado contrario al giro, 13 que callaban en
# giros de 45 grados o mas: la herradura de sarrimendi km 2,46 se quedaba muda). Solo con las
# ramas nuevas en los cruces que ya tiene OSM: 6 avisos movidos y ninguno sospechoso. Se
# encienden cuando el motor sepa tratarlos (ver docs/decisiones.md).
CRUCES_NUEVOS = False
ESC = 100000
CLASE_BTB = {'car': 1, 'urb': 2, 'cam': 0, 'sen': 0, 'bic': 0}

LAT0 = 43.26
KX = 111195.0 * math.cos(math.radians(LAT0))
KY = 111195.0


def xy(lat, lon):
    return (lon * KX, lat * KY)


def ll(p):
    return (p[1] / KY, p[0] / KX)


def rumbo(a, b):
    return math.degrees(math.atan2(b[0] - a[0], b[1] - a[1])) % 360


def dang(a, b):
    return abs((a - b + 180) % 360 - 180)


class Rejilla:
    """Puntos densificados con su etiqueta, para buscar el mas cercano."""
    def __init__(self, celda=20.0):
        self.c = celda
        self.g = {}

    def mete(self, p, et=None):
        self.g.setdefault((int(p[0] // self.c), int(p[1] // self.c)), []).append((p, et))

    def linea(self, pts, et=None, paso=3.0):
        for i in range(1, len(pts)):
            a, b = pts[i - 1], pts[i]
            L = math.hypot(b[0] - a[0], b[1] - a[1])
            n = max(1, int(L // paso))
            for j in range(n + (1 if i == len(pts) - 1 else 0)):
                f = j / n
                self.mete((a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f), et)

    def cerca(self, p, r):
        k0, k1 = int(p[0] // self.c), int(p[1] // self.c)
        n = int(r // self.c) + 1
        mejor, et = 1e18, None
        for u in range(-n, n + 1):
            for v in range(-n, n + 1):
                for q, e in self.g.get((k0 + u, k1 + v), ()):
                    d = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2
                    if d < mejor:
                        mejor, et = d, (q, e)
        return math.sqrt(mejor), et


# ---------------------------------------------------------------- cruces-zona.json

def descifra(j):
    esc = j.get('escala', ESC)
    d = j['dif']
    pts = []
    x = y = 0
    for i in range(0, len(d), 2):
        x += d[i]; y += d[i + 1]
        pts.append([x, y])
    crudo = base64.b64decode(j['ramas'])
    cruces, grupos, o = [], [], 0
    for b in crudo:
        if (b & 64) and grupos:
            grupos[-1].append(b & 63)
        else:
            grupos.append([b & 63])
        if b & 128:
            cruces.append(grupos); grupos = []
    assert len(cruces) == len(pts), 'ramas y cruces no cuadran'
    bits = base64.b64decode(j['ramas_con_forma'])
    lej = base64.b64decode(j['ramas_lejos'])
    cl = base64.b64decode(j['ramas_clase2'])
    pr = base64.b64decode(j['ramas_prohibidas'])
    ca = base64.b64decode(j.get('cruces_carretera', '')) if j.get('cruces_carretera') else b''
    s8 = lambda v: v - 256 if v > 127 else v
    out, ol, orama = [], 0, 0
    for n, (p, g) in enumerate(zip(pts, cruces)):
        nr = sum(len(x) for x in g)
        forma = bool(bits[n >> 3] & (1 << (n & 7)))
        lejos = None
        if forma:
            lejos = []
            for _ in range(nr):
                lejos.append((s8(lej[ol]), s8(lej[ol + 1]))); ol += 2
        clases = [(cl[(orama + k) >> 2] >> (((orama + k) & 3) * 2)) & 3 for k in range(nr)]
        prohib = [bool(pr[(orama + k) >> 3] & (1 << ((orama + k) & 7))) for k in range(nr)]
        orama += nr
        out.append({'e': (p[0], p[1]), 'grupos': g, 'lejos': lejos, 'clases': clases, 'prohib': prohib,
                    'carretera': bool(ca and ca[n >> 3] & (1 << (n & 7))), 'btb': 0})
    assert ol == len(lej), 'ramas_lejos no cuadra'
    return out


def cifra(cruces, base):
    doc = {k: v for k, v in base.items()}
    cruces = sorted(cruces, key=lambda c: c['e'])
    dif, crudo, lejos, clases, prohib, forma, carr = [], bytearray(), bytearray(), [], [], [], []
    px = py = 0
    for c in cruces:
        ex, ey = c['e']
        dif += [ex - px, ey - py]; px, py = ex, ey
        plano = [(paso, k > 0) for g in c['grupos'] for k, paso in enumerate(g)]
        for i, (paso, mismo) in enumerate(plano):
            crudo.append((paso & 63) | (64 if mismo else 0) | (128 if i == len(plano) - 1 else 0))
        forma.append(c['lejos'] is not None)
        if c['lejos'] is not None:
            assert len(c['lejos']) == len(plano)
            for la, lo in c['lejos']:
                lejos += bytes([la & 255, lo & 255])
        assert len(c['clases']) == len(plano) == len(c['prohib'])
        clases += c['clases']; prohib += c['prohib']
        carr.append(c['carretera'])

    def bitset(v):
        b = bytearray((len(v) + 7) // 8)
        for i, x in enumerate(v):
            if x:
                b[i >> 3] |= 1 << (i & 7)
        return base64.b64encode(bytes(b)).decode('ascii')
    c2 = bytearray((len(clases) + 3) // 4)
    for i, x in enumerate(clases):
        c2[i >> 2] |= (x & 3) << ((i & 3) * 2)
    doc['dif'] = dif
    doc['ramas'] = base64.b64encode(bytes(crudo)).decode('ascii')
    doc['ramas_con_forma'] = bitset(forma)
    doc['ramas_lejos'] = base64.b64encode(bytes(lejos)).decode('ascii')
    doc['ramas_clase2'] = base64.b64encode(bytes(c2)).decode('ascii')
    doc['ramas_prohibidas'] = bitset(prohib)
    doc['cruces_carretera'] = bitset(carr)
    return doc


# ---------------------------------------------------------------- OSM (caminos-zona.json)

def red_osm():
    d = json.load(open(os.path.join(WEB, 'data', 'caminos-zona.json')))
    esc = d['escala']
    nodos, x, y = [], 0, 0
    dn = d['nodos']
    for i in range(0, len(dn), 2):
        x += dn[i]; y += dn[i + 1]
        nodos.append((x, y))
    t, i, lineas = d['tramos'], 0, []
    while i < len(t):
        a, b, cl, largo, k = t[i:i + 5]
        i += 5
        forma = []
        ax, ay = nodos[a]
        for _ in range(k):
            ax += t[i]; ay += t[i + 1]; i += 2
            forma.append((ax, ay))
        if cl == 7:          # trozos grabados de las rutas: no son OSM
            continue
        pts = [nodos[a]] + forma + [nodos[b]]
        lineas.append(([xy(p[0] / esc, p[1] / esc) for p in pts], cl))
    rej = Rejilla()
    for k, (pts, cl) in enumerate(lineas):
        rej.linea(pts, k)
    return lineas, rej


# ---------------------------------------------------------------- BTB

def lineas_btb():
    out = []
    for f in sorted(glob.glob(os.path.join(CACHE, '[a-z][a-z][a-z]_*_*.json'))):
        capa = os.path.basename(f).split('_')[0]
        for ft in json.load(open(f))['features']:
            g = ft['geometry']
            if not g:
                continue
            cs = g['coordinates'] if g['type'] == 'MultiLineString' else [g['coordinates']]
            for c in cs:
                pts = [xy(p[0], p[1]) for p in c]
                limpio = [pts[0]]
                for p in pts[1:]:
                    if math.hypot(p[0] - limpio[-1][0], p[1] - limpio[-1][1]) > 0.3:
                        limpio.append(p)
                if len(limpio) >= 2:
                    out.append((limpio, CLASE_BTB[capa], ft['properties'].get('GmlID')))
    # Una misma linea puede venir en dos cuadrados: se queda una.
    vistas, unicas = set(), []
    for pts, cl, gid in out:
        k = (gid, round(pts[0][0]), round(pts[0][1]), round(pts[-1][0]), round(pts[-1][1]))
        if k in vistas:
            continue
        vistas.add(k)
        unicas.append((pts, cl))
    return unicas


def proyecta(p, a, b):
    dx, dy = b[0] - a[0], b[1] - a[1]
    L2 = dx * dx + dy * dy
    t = 0.0 if L2 == 0 else max(0.0, min(1.0, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2))
    q = (a[0] + t * dx, a[1] + t * dy)
    return math.hypot(p[0] - q[0], p[1] - q[1]), t, q


def grafo_btb(lineas):
    """Parte las lineas por los extremos que caen encima (cruces en T) y une extremos."""
    seg = Rejilla(30.0)
    for k, (pts, cl) in enumerate(lineas):
        for i in range(1, len(pts)):
            a, b = pts[i - 1], pts[i]
            seg.mete(((a[0] + b[0]) / 2, (a[1] + b[1]) / 2), (k, i))
    cortes = {}
    for k, (pts, cl) in enumerate(lineas):
        for p in (pts[0], pts[-1]):
            k0, k1 = int(p[0] // 30), int(p[1] // 30)
            for u in (-1, 0, 1):
                for v in (-1, 0, 1):
                    for _, (k2, i) in seg.g.get((k0 + u, k1 + v), ()):
                        if k2 == k:
                            continue
                        p2 = lineas[k2][0]
                        d, t, q = proyecta(p, p2[i - 1], p2[i])
                        if d > NODO_M:
                            continue
                        if math.hypot(q[0] - p2[0][0], q[1] - p2[0][1]) < NODO_M or math.hypot(q[0] - p2[-1][0], q[1] - p2[-1][1]) < NODO_M:
                            continue
                        cortes.setdefault(k2, []).append((i, t, q))
    piezas = []
    for k, (pts, cl) in enumerate(lineas):
        cs = sorted(cortes.get(k, []))
        if not cs:
            piezas.append((pts, cl)); continue
        actual = [pts[0]]
        ci = 0
        for i in range(1, len(pts)):
            while ci < len(cs) and cs[ci][0] == i:
                q = cs[ci][2]
                if math.hypot(q[0] - actual[-1][0], q[1] - actual[-1][1]) > 0.5:
                    actual.append(q)
                if len(actual) >= 2:
                    piezas.append((actual, cl))
                actual = [q]
                ci += 1
            if math.hypot(pts[i][0] - actual[-1][0], pts[i][1] - actual[-1][1]) > 0.3:
                actual.append(pts[i])
        if len(actual) >= 2:
            piezas.append((actual, cl))
    # nodos: extremos a menos de NODO_M, unidos
    nod = Rejilla(10.0)
    nodos = []
    extremo = []
    for pts, cl in piezas:
        ids = []
        for p in (pts[0], pts[-1]):
            d, e = nod.cerca(p, NODO_M)
            if e is not None and d <= NODO_M:
                ids.append(e[1])
            else:
                nodos.append(p); nod.mete(p, len(nodos) - 1); ids.append(len(nodos) - 1)
        extremo.append(ids)
    salen = [[] for _ in nodos]
    for k, (a, b) in enumerate(extremo):
        if a == b:
            continue      # un lazo cerrado sobre si mismo: no es una rama de verdad
        salen[a].append((k, 1)); salen[b].append((k, -1))
    return piezas, extremo, nodos, salen


def recorre(piezas, extremo, salen, k, sentido, metros):
    """Punto a «metros» por la pieza k (desde su extremo segun sentido), siguiendo por los nodos
    de dos ramas. None si se acaba antes."""
    rec = 0.0
    visto = set()
    while True:
        visto.add(k)
        pts = piezas[k][0] if sentido > 0 else piezas[k][0][::-1]
        for i in range(1, len(pts)):
            a, b = pts[i - 1], pts[i]
            L = math.hypot(b[0] - a[0], b[1] - a[1])
            if rec + L >= metros:
                f = (metros - rec) / L
                return (a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f)
            rec += L
        fin = extremo[k][1] if sentido > 0 else extremo[k][0]
        sig = [(k2, s2) for k2, s2 in salen[fin] if k2 not in visto]
        if len(salen[fin]) != 2 or len(sig) != 1:
            return None
        k, sentido = sig[0]


def alcance(piezas, extremo, salen, nodos, n0, k0, s0, osm):
    """Metros de red BTB a los que se llega por esa rama sin volver al nodo (hasta SIN_SALIDA_M).
    Si toca un camino de OSM lejos del nodo, se da por buena: por ahi se sigue."""
    largo = lambda k: sum(math.hypot(b[0] - a[0], b[1] - a[1]) for a, b in zip(piezas[k][0], piezas[k][0][1:]))
    tot, pila, vistos = 0.0, [(k0, s0)], {n0}
    piezasv = set()
    while pila and tot < SIN_SALIDA_M:
        k, s = pila.pop()
        if k in piezasv:
            continue
        piezasv.add(k)
        tot += largo(k)
        fin = extremo[k][1] if s > 0 else extremo[k][0]
        p = nodos[fin]
        if math.hypot(p[0] - nodos[n0][0], p[1] - nodos[n0][1]) > 40 and osm.cerca(p, DUP_M)[0] <= DUP_M:
            return 1e9
        if fin in vistos:
            continue
        vistos.add(fin)
        for k2, s2 in salen[fin]:
            if k2 not in piezasv:
                pila.append((k2, s2))
    return tot


def rumbos_osm(p, lineas, osm):
    """Las dos ramas de la linea de OSM mas cercana a p (para un cruce nuevo sobre ella)."""
    d, e = osm.cerca(p, DUP_M)
    if e is None or d > DUP_M:
        return None, []
    pts, cl = lineas[e[1]]
    mejor = None
    for i in range(1, len(pts)):
        dd, t, q = proyecta(p, pts[i - 1], pts[i])
        if mejor is None or dd < mejor[0]:
            mejor = (dd, i, q)
    _, i, q = mejor
    out = []
    for sentido in (1, -1):
        seq = [q] + (pts[i:] if sentido > 0 else pts[:i][::-1])
        rec, prev, rum, lej = 0.0, q, None, None
        for b in seq[1:]:
            L = math.hypot(b[0] - prev[0], b[1] - prev[1])
            if rum is None and rec + L >= RUMBO_M:
                f = (RUMBO_M - rec) / L; rum = rumbo(q, (prev[0] + (b[0] - prev[0]) * f, prev[1] + (b[1] - prev[1]) * f))
            if rec + L >= LEJOS_M:
                f = (LEJOS_M - rec) / L; lej = (prev[0] + (b[0] - prev[0]) * f, prev[1] + (b[1] - prev[1]) * f); break
            rec += L; prev = b
        if rum is None and len(seq) > 1 and rec > 1:
            rum = rumbo(q, seq[-1])
        if rum is not None:
            out.append((rum, lej, 1 if cl in (3, 5) else 0))
    return q, out


def main():
    informe = '--informe' in sys.argv
    if not WEB or not os.path.exists(os.path.join(WEB, 'data', 'cruces-zona.json')):
        sys.exit('falta Rutas-Mallabia/data/cruces-zona.json (RUTAS_MALLABIA=...)')
    if not glob.glob(os.path.join(CACHE, '[a-z][a-z][a-z]_*_*.json')):
        sys.exit('falta .cache-btb/: python3 scripts/baja-btb.py')
    base = json.load(open(os.path.join(WEB, 'data', 'cruces-zona.json')))
    paso = base.get('paso_rama', 6)
    cruces = descifra(base)
    ncruces0 = len(cruces)
    cr = Rejilla(20.0)
    for n, c in enumerate(cruces):
        cr.mete(xy(c['e'][0] / ESC, c['e'][1] / ESC), n)
    lineas, osm = red_osm()
    piezas, extremo, nodos, salen = grafo_btb(lineas_btb())

    def propia(k, s):
        lejos = 0
        for m in (25.0, 40.0, 60.0):
            q = recorre(piezas, extremo, salen, k, s, m)
            if q is None:
                q = piezas[k][0][-1] if s > 0 else piezas[k][0][0]
            lejos += osm.cerca(q, DUP_M)[0] > DUP_M
        return lejos >= 2

    nuevos, ramas_sumadas, tocados = [], 0, set()
    nuevos_rej = Rejilla(20.0)
    for n, p in enumerate(nodos):
        if len(salen[n]) < 3:
            continue
        ramas = []
        for k, s in salen[n]:
            q = recorre(piezas, extremo, salen, k, s, RUMBO_M)
            if q is None:
                q = piezas[k][0][-1] if s > 0 else piezas[k][0][0]
            lej = recorre(piezas, extremo, salen, k, s, LEJOS_M)
            cl = piezas[k][1]
            pro = propia(k, s)
            if pro and alcance(piezas, extremo, salen, nodos, n, k, s, osm) < SIN_SALIDA_M:
                cl = 3
            if cl == 3:
                # UNA ENTRADA DE LA BTB NO SE SUMA (la del caserio, la del pabellon): no es por
                # donde nadie se equivoca, y medido sobre las rutas cambiaba el lado del aviso en
                # el cruce de al lado. Las entradas que ya trae OSM se quedan como estan.
                continue
            ramas.append({'r': rumbo(p, q), 'lejos': lej, 'clase': cl, 'propia': pro})
        if len(ramas) < 3 or not any(x['propia'] for x in ramas):
            continue
        d, e = cr.cerca(p, JUNTA_M)
        if e is not None and d <= JUNTA_M:
            c = cruces[e[1]]
            centro = e[0]
            ya = [g * paso for gr in c['grupos'] for g in gr]
            for x in ramas:
                if not x['propia']:
                    continue
                r = rumbo(centro, x['lejos']) if x['lejos'] is not None else x['r']
                if any(dang(r, y) < ANGULO_MIN for y in ya):
                    continue
                c['grupos'].append([int(round(r / paso)) % (360 // paso)])
                if c['lejos'] is not None:
                    c['lejos'].append(dif_lejos(c['e'], x['lejos']))
                c['clases'].append(x['clase']); c['prohib'].append(False)
                ya.append(r); ramas_sumadas += 1; tocados.add(e[1])
                c['btb'] += 1
            continue
        # Cruce nuevo. Si esta pegado a OSM, el centro va sobre la linea de OSM, que es por
        # donde pasa el track; las ramas de la BTB que son esa misma linea se cambian por las
        # de OSM.
        q, ros = rumbos_osm(p, lineas, osm)
        centro = q if q is not None else p
        if nuevos_rej.cerca(centro, JUNTA_M)[0] <= JUNTA_M:
            continue
        lista = [(r, lej, cl) for r, lej, cl in ros]
        for x in ramas:
            if not x['propia'] and ros:
                continue
            r = rumbo(centro, x['lejos']) if x['lejos'] is not None else x['r']
            if any(dang(r, y[0]) < ANGULO_MIN for y in lista):
                continue
            lista.append((r, x['lejos'], x['clase']))
        if len(lista) < 3:
            continue
        la, lo = ll(centro)
        e2 = (int(round(la * ESC)), int(round(lo * ESC)))
        grupos, lejos, clases = [], [], []
        # Las dos ramas de OSM (si las hay) son un mismo camino: un grupo de dos.
        if len(ros) == 2:
            grupos.append([int(round(ros[0][0] / paso)) % (360 // paso), int(round(ros[1][0] / paso)) % (360 // paso)])
            resto = lista[2:]; primeras = lista[:2]
        else:
            resto = lista; primeras = []
        for r, lej, cl in primeras:
            lejos.append(dif_lejos(e2, lej)); clases.append(cl)
        # Las ramas de la BTB que son un mismo camino que sigue (opuestas y de la misma clase)
        # van juntas: sin eso el navegador no sabe cual es «seguir recto» y elige mal el lado.
        usadas = set()
        for i, (r, lej, cl) in enumerate(resto):
            if i in usadas:
                continue
            par = None
            for k2 in range(i + 1, len(resto)):
                if k2 not in usadas and resto[k2][2] == cl and dang(r, resto[k2][0]) >= RECTO_MIN:
                    if par is None or dang(r, resto[k2][0]) > dang(r, resto[par][0]):
                        par = k2
            g = [i] + ([par] if par is not None else [])
            usadas.update(g)
            grupos.append([int(round(resto[x][0] / paso)) % (360 // paso) for x in g])
            for x in g:
                lejos.append(dif_lejos(e2, resto[x][1])); clases.append(resto[x][2])
        nuevos.append({'e': e2, 'grupos': grupos, 'lejos': lejos, 'clases': clases,
                       'prohib': [False] * len(clases), 'carretera': False, 'btb': len(clases)})
        nuevos_rej.mete(centro, len(nuevos) - 1)
    # dos cruces con la misma clave no pueden ir en el fichero
    claves = {c['e'] for c in cruces}
    nuevos = [c for c in nuevos if c['e'] not in claves]
    todos = cruces + (nuevos if CRUCES_NUEVOS else [])
    base['fecha_btb'] = sorted(os.path.getmtime(f) for f in glob.glob(os.path.join(CACHE, '[a-z][a-z][a-z]_*_*.json')))[-1]
    import datetime
    base['fecha_btb'] = datetime.date.fromtimestamp(base['fecha_btb']).isoformat()
    base['fuente_btb'] = 'Diputacion Foral de Bizkaia, BTB 1:5000 (CC BY 4.0)'
    doc = cifra(todos, base)
    json.dump(doc, open(SALIDA, 'w'), separators=(',', ':'))
    print(f'cruces de OSM: {ncruces0}, con ramas de la BTB: {len(tocados)} ({ramas_sumadas} ramas); '
          f'cruces nuevos de la BTB: {len(nuevos)} ({"sumados" if CRUCES_NUEVOS else "apagados"}); total {len(todos)}')
    print(f'nodos de la BTB con 3 ramas o mas: {sum(1 for s in salen if len(s) >= 3)}; '
          f'{os.path.getsize(SALIDA) // 1024} KB')
    if informe:
        json.dump([[ll(xy(c["e"][0] / ESC, c["e"][1] / ESC)), c['btb']] for c in todos if c['btb']],
                  open(os.path.join(CACHE, 'informe-btb.json'), 'w'))


def dif_lejos(e, lej):
    if lej is None:
        return (0, 0)
    la, lo = ll(lej)
    a = int(round(la * ESC - e[0])); b = int(round(lo * ESC - e[1]))
    if -127 <= a <= 127 and -127 <= b <= 127 and (a or b):
        return (a, b)
    return (0, 0)


if __name__ == '__main__':
    main()
