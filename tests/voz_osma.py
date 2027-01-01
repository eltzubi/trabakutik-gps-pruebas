"""Revisión ampliada de voz de Osma. Se ejecuta desde la raíz con Python 3 y Java 21.

python3 tests/voz_osma.py --pro
python3 tests/voz_osma.py
Con --exportacion DIR se reutilizan los ficheros de --saca-giros de la variante indicada.
"""
import argparse
import json
from pathlib import Path
import subprocess
import sys
import tempfile

from cruces_simulador import comprueba_osma, interpola, lee

# Se repite cada paso sin cambiar el orden del trazado ni intercambiar la
# izquierda y la derecha. Solo cambia el sentido inicial del servicio.
LOTE = """package com.trabakutik.gps;
class PasosOsma {
 public static void main(String[] args) throws Exception {
  for (String ruta : args) {
   System.out.println("PASO");
   NativeTurnsTest.main(new String[]{ruta});
  }
 }
}
"""


def compila(tmp, pro):
    fuente = tmp / 'NativeTurnsTest.java'
    subprocess.run([sys.executable, 'scripts/test-native-turns.py', '--replay', '--saca',
                    str(fuente)] + (['--pro'] if pro else []), check=True)
    texto = fuente.read_text()
    inicio = '  c.hayReves=true;\n  try(Scanner input='
    if texto.count(inicio) != 1:
        raise RuntimeError('Ha cambiado el inicio de la repetición de giros')
    fuente.write_text(texto.replace(inicio, '''  c.hayReves=true;
  if(args[0].endsWith("-inverso.txt"))c.ponSentido(-1);
  try(Scanner input='''))
    lote = tmp / 'PasosOsma.java'
    lote.write_text(LOTE)
    subprocess.run(['javac', '-d', str(tmp), str(fuente), str(lote)], check=True)


def ventanas(tmp, datos, pasos):
    ficheros = {}
    for ruta, visitas in pasos.items():
        original = datos / (ruta + '.txt')
        puntos, dist, _ = lee(original)
        for metro, antes, despues, giro in visitas:
            for signo, sentido in [(1, 'publicado'), (-1, 'inverso')]:
                fichero = tmp / f'{ruta}-{metro}-{sentido}.txt'
                destino = despues if signo == 1 else antes
                esperado = giro['ida' if signo == 1 else 'vuelta'] if isinstance(giro, dict) else giro
                ficheros[fichero] = (ruta, metro, sentido, esperado, destino)
                with fichero.open('w', encoding='utf-8') as f:
                    f.write(original.read_text(encoding='utf-8'))
                    for s in range(165):
                        m = metro + signo * (s * 5 / 3.6 - 142)
                        print(s * 1000, *interpola(puntos, dist, m), 5, 5 / 3.6, file=f)
    return ficheros


def compara(tmp, ficheros):
    salida = subprocess.check_output(['java', '-cp', str(tmp), 'com.trabakutik.gps.PasosOsma',
                                      *map(str, ficheros)], text=True)
    bloques = salida.split('PASO\n')[1:]
    if len(bloques) != len(ficheros):
        raise AssertionError('No se han reproducido todos los pasos')
    fallos, pendientes = [], 0
    for (nombre, m, sentido, giro, destino), bloque in zip(ficheros.values(), bloques):
        frases = [linea.split('\t', 2)[2] for linea in bloque.splitlines()]
        ordenes = [x for x in frases if not x.startswith(('Ya estás en la ruta', 'Siguiente ', 'Vas en sentido inverso'))]
        sitio = f'{nombre} m {m} {sentido}'
        if giro == 'pendiente' and not ordenes:
            pendientes += 1
            print('PENDIENTE', sitio, 'sin indicación')
            continue
        entra = destino == 'pista'
        lado = 'derecha' if entra else 'izquierda'
        hito = '' if entra else 'Entramos de pista a asfalto. '
        esperadas = [] if giro is None else [f'{hito}En 30 metros, gira a la {lado}', f'Gira a la {lado} ahora']
        if ordenes != esperadas:
            fallos.append(f'{sitio} · se esperaba {esperadas}, se obtuvo {ordenes}')
    print(f'{len(bloques)} casos, {len(bloques) - pendientes - len(fallos)} coinciden, {pendientes} pendientes y {len(fallos)} diferencias adicionales')
    if fallos:
        raise AssertionError('\n'.join(fallos))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--pro', action='store_true')
    parser.add_argument('--exportacion', type=Path)
    args = parser.parse_args()
    with tempfile.TemporaryDirectory() as carpeta:
        tmp = Path(carpeta)
        datos = args.exportacion or tmp / 'rutas'
        if not args.exportacion:
            datos.mkdir()
            subprocess.run(['node', 'scripts/auditoria-avisos.cjs', '--saca-giros', str(datos)]
                           + (['--oficial'] if args.pro else []), check=True)
        comprueba_osma(datos)
        compila(tmp, args.pro)
        referencia = json.loads(Path('tests/referencia/pasos-osma.json').read_text(encoding='utf-8'))
        compara(tmp, ventanas(tmp, datos, referencia))
