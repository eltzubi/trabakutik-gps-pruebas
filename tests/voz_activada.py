"""«Voz activada» al pasar a voz sin que el servicio este levantado.

Sin servicio (mirando el mapa, sin empezar) setAudioModo hacia `return` y
nadie hablaba: la pagina lo intentaba con la voz del WebView, que no suele
existir. Ahora MainActivity habla con su propia voz. Se mira el texto de
produccion: con servicio sigue yendo al servicio; sin el, a hablaPrueba; solo
«voz» habla; las demas la callan; y se libera al cerrar.
"""
from pathlib import Path
import re

src = Path('android/app/src/main/java/com/trabakutik/gps/MainActivity.java').read_text()


def cuerpo(firma):
    a = src.index(firma)
    i = src.index('{', a) + 1
    h = 1
    while h:
        h += (src[i] == '{') - (src[i] == '}')
        i += 1
    return src[a:i]


m = cuerpo('@JavascriptInterface public void setAudioModo')
assert 'if(TrackingService.ACTIVO)' in m or 'if(!TrackingService.ACTIVO){' in m, 'distingue servicio activo'
sin = m[m.index('if(!TrackingService.ACTIVO){'):m.index('try{startService')]
assert 'hablaPrueba(false)' in sin and 'return;' in sin, 'sin servicio, sincronizar NO habla: solo calla si deja de ser voz'
assert 'hablaPrueba(true)' not in sin, 'al sincronizar al arrancar no se dice «Voz activada»'
pv = cuerpo('@JavascriptInterface public void probarVoz')
assert 'hablaPrueba(true)' in pv and '"voz".equals(modo)' in pv and 'if(TrackingService.ACTIVO)return;' in pv, 'probarVoz habla solo en modo voz y sin servicio'
assert 'startService' in m and '"probar",true' in m, 'con servicio sigue yendo al servicio'
h = cuerpo('private void hablaPrueba(boolean hablar)')
assert h.count('Voz activada') == 2, 'la frase se dice al estar lista y si ya lo estaba'
assert 'vozPrueba.stop()' in h and 'if(!hablar)' in h, 'las demas modos la callan'
assert 'QUEUE_FLUSH' in h
assert 'vozPropia(){return true;}' in src, 'la pagina puede saber que hay voz propia'
d = cuerpo('@Override protected void onDestroy()')
assert 'vozPrueba.shutdown()' in d and 'super.onDestroy()' in d, 'se libera al cerrar'
print('OK voz_activada')
