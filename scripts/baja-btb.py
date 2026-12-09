#!/usr/bin/env python3
"""Baja los caminos de la cartografia 1:5000 de la Diputacion de Bizkaia (BTB) para la zona.

    python3 scripts/baja-btb.py [carpeta]      # por defecto .cache-btb/ (fuera de git)

Capas: ejes de caminos (con el inventario de pistas forestales: VFP principal, VFS
secundaria), sendas, ejes de carretera, ejes urbanos y bidegorris. Servicio WFS publico de
la Diputacion, licencia CC BY 4.0 («Diputacion Foral de Bizkaia»). El servidor da como
mucho 500 elementos por peticion: un cuadrado que llega a 500 se parte en cuatro.
Solo cubre Bizkaia; lo que cae en Gipuzkoa sale vacio.
"""
import json, os, sys, time, urllib.parse, urllib.request
W = ("https://geo.bizkaia.eus/arcgisserverinspire/services/Kartografia_Cartografia/"
     "Kartografia_BTB_Cartografia_5000/MapServer/WFSServer")
CAPAS = {
    'cam': "Bide_Ardatzak___Ejes_Caminos__E__1_5.000_-_1_20.000_",
    'sen': "Bidexka___Senda__E__1_1_-_1_10.000_",
    'car': "Errepide_ardatzak___Ejes_de_Carretera__E__1_5.000_-_1_40.000_",
    'urb': "Hiri_Ardatzak___Ejes_Urbanos__E__1_5.000_-_1_20.000_",
    'bic': "Bidegorri___Carril_Bici__E__1_1_-_1_10.000_",
}
CAJA = (43.10, -2.72, 43.42, -2.34)   # la de cruces-zona.json
PASO = 0.04
TOPE = 500

def pide(capa, s, w, n, e):
    q = urllib.parse.urlencode({'service': 'WFS', 'version': '2.0.0', 'request': 'GetFeature',
        'typeNames': 'Kartografia_BTB_Cartografia_5000:' + capa,
        'bbox': f"{s},{w},{n},{e},urn:ogc:def:crs:EPSG::4326",
        'srsName': 'urn:ogc:def:crs:EPSG::4326', 'outputFormat': 'GEOJSON'})
    for i in range(4):
        try:
            return json.loads(urllib.request.urlopen(W + '?' + q, timeout=120).read())['features']
        except Exception as ex:
            err = ex; time.sleep(3 * (i + 1))
    raise SystemExit(f'fallo en {capa} {s},{w}: {err}')

def todo(capa, s, w, n, e, prof=0):
    fs = pide(capa, s, w, n, e)
    if len(fs) < TOPE or prof > 6:
        return fs
    ms, mw = (s + n) / 2, (w + e) / 2
    out = {}
    for q in ((s, w, ms, mw), (s, mw, ms, e), (ms, w, n, mw), (ms, mw, n, e)):
        for f in todo(capa, *q, prof + 1):
            out[f['properties'].get('GmlID')] = f
    return list(out.values())

def main():
    dest = sys.argv[1] if len(sys.argv) > 1 else '.cache-btb'
    os.makedirs(dest, exist_ok=True)
    s0, w0, n0, e0 = CAJA
    i = 0
    while s0 + i * PASO < n0:
        j = 0
        while w0 + j * PASO < e0:
            s, w = round(s0 + i * PASO, 4), round(w0 + j * PASO, 4)
            for k, capa in CAPAS.items():
                f = os.path.join(dest, f'{k}_{i}_{j}.json')
                if os.path.exists(f):
                    continue
                fs = todo(capa, s, w, min(s + PASO, n0), min(w + PASO, e0))
                tmp = f + '.tmp'
                json.dump({'type': 'FeatureCollection', 'features': fs}, open(tmp, 'w'))
                os.replace(tmp, f)
                time.sleep(0.2)
            j += 1
        i += 1
        print('fila', i, flush=True)

if __name__ == '__main__':
    main()
