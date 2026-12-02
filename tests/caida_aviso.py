"""El aviso de caida (MainActivity.muestraCaida): la caida de verdad a pantalla
entera roja y la prueba en una tarjeta oscura, con las mismas dos acciones.

No se puede mostrar un Dialog sin Android, asi que se mira el texto de
produccion. Lo que no puede fallar: «Estoy bien» manda CAIDA_BIEN y el otro boton
CAIDA_ENVIA (nunca cruzados), ninguno se cierra con atras ni tocando fuera, la
cuenta sigue leyendo TrackingService.CAIDA_FIN, y cada variante lleva su texto:
la prueba dice que no se enviara nada y la de verdad avisa de que se enviara el
SMS y ofrece «Enviar S.O.S. ya».
"""
from pathlib import Path

src = Path('android/app/src/main/java/com/trabakutik/gps/MainActivity.java').read_text()


def cuerpo(firma):
    a = src.index(firma)
    i = src.index('{', a) + 1
    h = 1
    while h:
        h += (src[i] == '{') - (src[i] == '}')
        i += 1
    return src[a:i]


m = cuerpo(' void muestraCaida()')
assert 'final Runnable bien=()->{mandaCaida("CAIDA_BIEN");' in m, '«Estoy bien» manda CAIDA_BIEN'
assert 'final Runnable otro=()->{mandaCaida("CAIDA_ENVIA");' in m, 'el otro boton manda CAIDA_ENVIA'
assert m.count('mandaCaida("CAIDA_BIEN")') == 1 and m.count('mandaCaida("CAIDA_ENVIA")') == 1
assert 'setCancelable(false)' in m and 'setCanceledOnTouchOutside(false)' in m, 'no se cierra con atras ni fuera'
assert 'TrackingService.CAIDA_FIN' in m and 'CAIDA_PRUEBA' in m, 'sigue la cuenta del servicio y la marca de prueba'
prueba, real = m[m.index('if(prueba){'):m.index('}else{')], m[m.index('}else{'):m.index('caidaDialog.setCancelable')]
assert 'Es una prueba: al terminar no se enviará nada.' in prueba and 'Terminar prueba' in prueba and 'botonCaida("Estoy bien"' in prueba
assert 'bien))' in prueba and 'otro))' in prueba, 'la prueba conecta sus dos botones'
assert 'Enviar S.O.S. ya' in real and 'ESTOY BIEN' in real, 'la caida de verdad ofrece enviar el SOS ya'
assert 'se envía a tus contactos un SOS por SMS' in real, 'y avisa de lo que pasa si no respondes'
assert 'Theme_Black_NoTitleBar_Fullscreen' in real and 'Theme_Black_NoTitleBar_Fullscreen' not in prueba, 'pantalla entera solo la de verdad'
assert 'Es una prueba' not in real and 'se envía a tus contactos' not in prueba, 'cada texto en su variante'
assert 'bien))' in real and 'otro))' in real, 'la de verdad conecta sus dos botones'
assert 'setShowWhenLocked(false)' in m and 'caidaUi.removeCallbacksAndMessages(null)' in m, 'al cerrar se limpia todo'
assert 'ScrollView' in prueba and 'ScrollView' in real, 'las dos variantes se pueden desplazar: el boton nunca queda fuera'
assert 'TrackingService.CUENTA_MS' in m, 'el anillo se vacia sobre la cuenta real del servicio'
assert 'altoDp<640' in real, 'el numero enorme se encoge en pantallas bajas'
print('OK caida_aviso')
