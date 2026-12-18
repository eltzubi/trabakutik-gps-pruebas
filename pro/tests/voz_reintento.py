"""Si la voz falla, el servicio la reinicia y lo apunta (2 dic 2026).

El autor perdio una rotonda en el terreno que en el ordenador siempre avisa.
La hipotesis: el motor de voz fallo un instante y habla() se lo trago todo.
Se mira el texto de produccion: habla() mira el resultado de speak(), apunta
cada frase en el diario, reinicia la voz (con tope de uno cada 5 s) y repite
la frase de giro al estar lista; onError hace lo mismo; el diario viaja a la
pagina por el estado.
"""
from pathlib import Path

base = Path('android/app/src/main/java/com/trabakutik/gps/')
svc = (base / 'TrackingService.java').read_text()
act = (base / 'MainActivity.java').read_text()


def cuerpo(src, firma):
    a = src.index(firma)
    i = src.index('{', a) + 1
    h = 1
    while h:
        h += (src[i] == '{') - (src[i] == '}')
        i += 1
    return src[a:i]


h = cuerpo(svc, 'boolean habla(String texto)')
assert 'int r;' in h and 'r=voz.speak(' in h and 'r!=TextToSpeech.SUCCESS' in h, 'mira lo que devuelve speak()'
assert 'reiniciaVoz(' in h and 'guardaReintento(texto)' in h, 'si falla, reinicia y guarda la frase'
assert 'NO dicho (voz no lista' in h and 'dicho: ' in h and 'no dicho (modo' in h, 'apunta lo dicho y lo no dicho con el motivo'
assert 'vozFallida()' in h, 'una voz aun preparandose no se reinicia'

r = cuerpo(svc, 'void reiniciaVoz(String motivo)')
assert '<5000' in r and '!ACTIVO' in r, 'tope de uno cada 5 s y no al cerrar el servicio'
assert 'voz.shutdown()' in r and 'arrancaVoz()' in r and 'voz=null' in r

f = cuerpo(svc, 'boolean vozFallida()')
assert 'voz==null' in f and '"iniciando"' in f, 'preparandose no es fallida'

e = cuerpo(svc, 'void entregaReintento()')
assert 'navigating' in e and 'reintentoHasta' in e, 'solo repite lo reciente y navegando'
assert 'guardaReintento' in cuerpo(svc, 'void guardaReintento') or '10000' in svc

a = cuerpo(svc, 'void arrancaVoz()')
assert 'entregaReintento();' in a, 'al estar lista, repite la frase pendiente'
assert '@Override public void onError(String id){' in svc
oe = svc[svc.index('@Override public void onError(String id){'):]
oe = oe[:oe.index('@Override public void onStop')]
assert 'reiniciaVoz("error al hablar")' in oe and 'guardaReintento(ultimaFraseTexto)' in oe

d = cuerpo(svc, 'void apuntaDiario(String linea)')
assert 'size()>40' in d and '"diario"' in d, 'anillo de 40 lineas guardado para la pagina'
assert 'o.put("diario"' in act, 'el estado lleva el diario a la pagina'
print('OK voz_reintento')
