#!/usr/bin/env python3
"""Pro, 17 dic 2026: sin barra arriba. «Web» es una pestaña del navegador y, en
la web, se vuelve con el cajón «Navegador» de su barra (portada en el móvil) o
con el botón flotante «← Navegador» abajo a la izquierda (resto de páginas).

Sin el SDK de Android no se puede arrancar la actividad: se comprueba el código
de MainActivity.java, que es donde se rompería sin que lo viera nadie.
"""
import re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
s = (ROOT / 'android/app/src/main/java/com/trabakutik/gps/MainActivity.java').read_text(encoding='utf8')
fallos = []
def exige(cond, msg):
    if not cond: fallos.append(msg)

exige('root.addView(bar' not in s, 'vuelve a haber barra arriba (root.addView(bar…))')
exige('pages.addView(switchPage,sitioBoton)' in s, 'el botón flotante no está dentro de las páginas')
exige('Gravity.BOTTOM|android.view.Gravity.START' in s, 'el botón flotante ya no va abajo a la izquierda')
exige('navigationBars()' in s, 'el botón no se aparta de la barra de navegación de Android')
exige('void verInformeCierres()' in s, 'falta el informe de cierres (pulsación larga en la versión)')
m = re.search(r'void colocaBotonVolver\(\)\{(.*?)\n \}', s, re.S)
exige(m and 'showingGps||barraWebPropia' in m.group(1), 'el flotante no se esconde cuando la web lleva su cajón')
exige(re.search(r'@JavascriptInterface public void volverAlNavegador\(\)', s), 'falta el puente volverAlNavegador')
exige(re.search(r'@JavascriptInterface public void barraPropia\(boolean si\)', s), 'falta el puente barraPropia')
m = re.search(r'public void onPageStarted\(WebView view,String url,android\.graphics\.Bitmap icono\)\{(.*?)\n   \}', s, re.S)
exige(m and 'barraWebPropia=false' in m.group(1), 'una página nueva no olvida el cajón de la anterior')
exige(s.count('colocaBotonVolver();') >= 3, 'showScreen/onPageStarted/barraPropia no recolocan el botón')

if fallos:
    print('FALLA barra_web:\n  ' + '\n  '.join(fallos)); sys.exit(1)
print('barra_web: OK')
