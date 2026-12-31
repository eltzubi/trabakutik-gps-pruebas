#!/usr/bin/env python3
"""La pagina y el servicio deciden IGUAL el fuera de ruta.

Son dos programas: la voz con la pantalla apagada la decide el servicio
(TrackingService.checkDeviation, Java) y lo que se ve en pantalla la pagina
(updateOffRoute, 07-servicio.js). Aqui se les da el MISMO recorrido inventado
-te alejas, vuelves a la franja, rebotas, vuelves, te alejas otra vez- y tienen
que pasar a «fuera» y volver a «en ruta» en el mismo instante. Lo pidio el
autor el 16 de noviembre de 2026, despues de que una revision con GPT viera
que la prueba anterior solo comparaba numeros escritos.
"""
import json, re, subprocess, tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
src = (ROOT / 'android/app/src/main/java/com/trabakutik/gps/TrackingService.java').read_text()

def metodo(firma):
    a = src.index(firma); i = src.index('{', a) + 1; n = 1
    while n:
        n += (src[i] == '{') - (src[i] == '}'); i += 1
    return src[a:i]

# (milisegundos, distancia al track en m, precision en m). Una lectura por segundo.
sec = []
t = 0
def tramo(segundos, d, acc=5):
    global t
    for _ in range(segundos):
        t += 1000; sec.append((t, d, acc))
tramo(5, 19, 4)  # caso de la captura: empieza ya fuera, sin entrada previa
tramo(5, 13, 4)  # primer regreso estable, sin acercarse a menos de 11 m
tramo(5, 5)       # en la ruta
tramo(7, 40)      # te alejas: a los 4 s, fuera
tramo(8, 30, 30)  # incertidumbre no anuncia un regreso a 30 m
tramo(12, 55)     # repeticion a 50 m, sin esperar un minuto
tramo(8, 15)      # vuelves a la franja (ni cerca ni lejos): a los 4 s, en ruta
tramo(7, 40)      # otra vez fuera
tramo(12, 55)     # la segunda salida tambien repite
tramo(1, 15)      # un rebote suelto a la franja...
tramo(1, 40)      # ...y otra vez lejos: no cuenta
tramo(7, 15)      # en la franja de nuevo: a los 4 s, en ruta
tramo(3, 5)       # cerca del todo
tramo(6, 30, 20)  # 30 m con 20 de precisión supera el margen de 27 m: confirma otra salida
tramo(6, 5)

java = '''package com.trabakutik.gps;
import java.util.*;
public class FueraTest {
 static class SystemClock{static long reloj=0;static long elapsedRealtime(){return reloj;}}
 static class ToneGenerator{static final int TONE_PROP_ACK=2;}
 static class Location{double lat,lon;float acc;Location(double la,double lo,float a){lat=la;lon=lo;acc=a;}
  double getLatitude(){return lat;}double getLongitude(){return lon;}boolean hasAccuracy(){return true;}float getAccuracy(){return acc;}}
 boolean acercarAlTrack=false;boolean entradaAvisada=false;boolean navigating=true,offRoute=false,routeReached=false;long farSince=0,cercaDesde=0;
 ArrayList<double[]> route=new ArrayList<>();
 void updateNotice(){}void pitidos(int n,int s){}void pitidos(int n,int s,int t){}void mideDesvio(double d,double acc,long t){}ArrayList<String> dicho=new ArrayList<>();void habla(String s){dicho.add(s);}void tonoBien(){}
''' + metodo(' void protegeAvisoRuta()') + metodo(' void vuelveALaRuta()') + metodo(' String avisoSalida(Location l)') + metodo(' void checkDeviation(Location l,boolean ramalEquivocado)') + metodo(' double closest(double lat,double lon,double[] punto)') + metodo(' double closest(double lat,double lon)') + '''
 ''' + re.search(r' static final double FUERA_M=[^;]+;',src).group(0) + re.search(r' static final long RECUERDA_MS=[^;]+;',src).group(0) + '''
 long fueraDesde=0;boolean recordado=false;long ultimoDesvio=0;long avisoRutaHasta=0,lastImportantAudio=0;
 public static void main(String[] a){
  FueraTest c=new FueraTest();for(int m=0;m<=300;m+=10)c.route.add(new double[]{43.2+m/111195.0,-2.5});
  Scanner in=new Scanner(System.in);StringBuilder out=new StringBuilder();
  while(in.hasNextLong()){long t=in.nextLong();double d=in.nextDouble();float acc=(float)in.nextDouble();
   SystemClock.reloj=t;double lat=43.2+100/111195.0,lon=-2.5+d/(111195.0*Math.cos(Math.toRadians(lat)));
   c.checkDeviation(new Location(lat,lon,acc),false);out.append(t).append(' ').append(c.offRoute?1:0).append('\\n');}
  if(Collections.frequency(c.dicho,"Sigues fuera del recorrido")!=2)throw new AssertionError("dos salidas, dos recordatorios: "+c.dicho);
  if(Collections.frequency(c.dicho,"De nuevo en la ruta")!=4)throw new AssertionError("cada regreso avisa: "+c.dicho);
  System.out.print(out);
 }
}
'''
js = r'''
const {pieza}=require(process.argv[2]+'/tests/pieza.cjs');
let ahora=0;const sec=JSON.parse(process.argv[3]);
const c=pieza('07-servicio.js',{mode:'nav',routePoints:[[0,0],[0,1]],recording:true,navegaNativo:true,gpsApagadoPorTi:false,
 alerted:false,onRouteSeen:false,farSince:0,notice(){},Date:{now:()=>ahora}});
const out=[];for(const [t,d,acc] of sec){ahora=t;c.updateOffRoute(d,acc);out.push(t+' '+(c.alerted?1:0))}
process.stdout.write(out.join('\n')+'\n');
'''
with tempfile.TemporaryDirectory() as tmp:
    tmp = Path(tmp)
    (tmp / 'FueraTest.java').write_text(java)
    subprocess.run(['javac', '-d', str(tmp), str(tmp / 'FueraTest.java')], check=True, capture_output=True)
    entrada = ''.join(f'{t} {d} {a}\n' for t, d, a in sec)
    sj = subprocess.run(['java', '-cp', str(tmp), 'com.trabakutik.gps.FueraTest'], input=entrada, check=True, capture_output=True, text=True).stdout.split('\n')
    (tmp / 'p.cjs').write_text(js)
    sp = subprocess.run(['node', str(tmp / 'p.cjs'), str(ROOT), json.dumps(sec)], check=True, capture_output=True, text=True, cwd=str(ROOT)).stdout.split('\n')
    sj = [x for x in sj if x]; sp = [x for x in sp if x]
    assert len(sj) == len(sp) == len(sec), (len(sj), len(sp), len(sec))
    distintos = [(a, b) for a, b in zip(sj, sp) if a != b]
    assert not distintos, 'la pagina y el servicio no coinciden (t servicio / t pagina): %s' % distintos[:5]
    cambios = [x for i, x in enumerate(sj) if i == 0 or x.split()[1] != sj[i - 1].split()[1]]
    # fuera a los 4 s, vuelta a los 4 s en la franja, fuera otra vez, el rebote no cuenta, vuelta, mala señal fuera y vuelta
    assert len(cambios) == 9, cambios
    assert sj[3].endswith(' 0') and sj[4].endswith(' 1'), '19 m: avisa a los cuatro segundos, no antes'
    assert sj[8].endswith(' 1') and sj[9].endswith(' 0'), '13 m: regreso confirmado a los cuatro segundos'
    print('OK: pagina y servicio pasan a fuera y vuelven en el mismo segundo (%d lecturas, %d cambios)' % (len(sec), len(cambios) - 1))

# Ejecuta la funcion de voz real: el giro no corta el regreso, pero una
# nueva salida si tiene prioridad. Sin motor Android, con cola observable.
voz_java = '''package com.trabakutik.gps;
import java.util.*;
public class VozRutaTest {
 static class SystemClock{static long reloj=1000;static long elapsedRealtime(){return reloj;}}
 static class TextToSpeech{static final int QUEUE_ADD=1,QUEUE_FLUSH=0,SUCCESS=0,ERROR=-1;ArrayList<Integer> colas=new ArrayList<>();int resultado=0;int speak(String t,int q,Object b,String id){colas.add(q);return resultado;}}
 String vozEstado="ok";ArrayList<String> diario=new ArrayList<>();String reintento=null,ultimaFraseId=null,ultimaFraseTexto=null;int reinicios=0;
 void apuntaDiario(String l){diario.add(l);}
 void guardaReintento(String t){reintento=t;}
 boolean vozFallida(){return false;}
 void reiniciaVoz(String m){reinicios++;}
 String avisoRutaPendiente=null;boolean navigating=true;boolean vozLista=true;TextToSpeech voz=new TextToSpeech();long avisoRutaHasta=5000;
 boolean pro=false,sentidoFuera=true;
 String modo="voz";String modoAudio(){return modo;}
 void protegeAvisoRuta(){avisoRutaHasta=SystemClock.reloj+4000;}
 String idFraseVoz(){return "prueba";}
''' + metodo(' boolean habla(String texto)') + metodo(' void entregaAvisoRutaPendiente()') + '''
 public static void main(String[] args){
  VozRutaTest atajo=new VozRutaTest();atajo.pro=true;
  atajo.habla("Al llegar a la ruta, gira a la derecha");atajo.habla("De nuevo en la ruta");
  atajo.habla("Atención, fuera del recorrido");
  if(!atajo.voz.colas.equals(Arrays.asList(1,1,0)))throw new AssertionError("no cortar el lado del atajo "+atajo.voz.colas);
  VozRutaTest v=new VozRutaTest();
  v.habla("De nuevo en la ruta");v.habla("Gira a la derecha");
  v.habla("Atención, fuera del recorrido");
  SystemClock.reloj=6000;v.habla("Gira a la izquierda");
  if(!v.voz.colas.equals(Arrays.asList(0,1,0,0)))throw new AssertionError(v.voz.colas);
  v.voz.colas.clear();v.vozLista=false;
  v.habla("Atención, fuera del recorrido");v.habla("De nuevo en la ruta");
  if(!"De nuevo en la ruta".equals(v.avisoRutaPendiente))throw new AssertionError("solo el ultimo estado");
  v.vozLista=true;v.entregaAvisoRutaPendiente();
  if(v.avisoRutaPendiente!=null||!v.voz.colas.equals(Arrays.asList(0)))throw new AssertionError("se entrega una sola vez al preparar la voz");
  v.entregaAvisoRutaPendiente();if(v.voz.colas.size()!=1)throw new AssertionError("no repetir");
  v.avisoRutaPendiente="Atención, fuera del recorrido";v.navigating=false;v.entregaAvisoRutaPendiente();
  if(v.voz.colas.size()!=1||v.avisoRutaPendiente!=null)throw new AssertionError("parar cancela");
  v.navigating=true;v.modo="silencio";v.avisoRutaPendiente="De nuevo en la ruta";v.entregaAvisoRutaPendiente();
  if(v.voz.colas.size()!=1)throw new AssertionError("silencio cancela");
  // Si el motor falla al hablar: se guarda la frase de giro, se reinicia la voz y se apunta.
  v.modo="voz";v.voz.resultado=-1;v.habla("Gira a la derecha");
  if(!"Gira a la derecha".equals(v.reintento)||v.reinicios!=1)throw new AssertionError("fallo de speak: reintento y reinicio");
  if(v.diario.stream().noneMatch(x->x.startsWith("FALLO al hablar")))throw new AssertionError("fallo apuntado");
  v.voz.resultado=0;v.habla("Gira a la izquierda");
  if(!v.diario.get(v.diario.size()-1).equals("dicho: Gira a la izquierda"))throw new AssertionError("dicho apuntado");
 }
}
'''
with tempfile.TemporaryDirectory() as tmp:
    f=Path(tmp)/'VozRutaTest.java';f.write_text(voz_java)
    c=subprocess.run(['javac','-d',tmp,str(f)],capture_output=True,text=True)
    assert c.returncode==0,c.stderr
    subprocess.run(['java','-cp',tmp,'com.trabakutik.gps.VozRutaTest'],check=True,capture_output=True)
print('OK: el giro se encola tras el regreso y una nueva salida tiene prioridad')

# Misma traza para Java y la página. Los dos ramales de salida se separan
# poco al principio. El tercero es perpendicular.
ramas = [[0, 0], [30, 0], [30, 12], [0, -30]]
def recorrido(xs):
    return [[x / 111195, y / 111195, p] for x, y, p in xs]
trayectos = [
    recorrido([(-8, 0, 6), (0, 0, 6), (6, 2.4, 6), (12, 4.8, 6), (20, 8, 6)]),
    recorrido([(-8, 0, 3), (0, 0, 3), (5, 0, 3), (18, 0, 3), (24, 0, 3), (30, 0, 3)]),
    recorrido([(-8, 0, 3), (0, 0, 3), (5, 2, 3), (18, 7.2, 3), (24, 9.6, 3), (30, 12, 3)]),
]
ramas = [[x / 111195, y / 111195] for x, y in ramas]
js = """
const {ConfirmaRamalWeb}=require('./src/js/08-cruces.js');
const [ramales,trazas]=JSON.parse(process.argv[1]);
console.log(JSON.stringify(trazas.map(traza=>{
 const c=new ConfirmaRamalWeb();
 return traza.map(([lat,lon,p],i)=>Math.sign(c.muestra(i===0?{ramales}:null,1,lat,lon,p,1000*(i+1))));
})));
"""
web = json.loads(subprocess.check_output(['node','-e',js,json.dumps([ramas,trayectos])],cwd=ROOT))
def java_arreglo(rows):
    return '{' + ','.join('{' + ','.join(map(str,row)) + '}' for row in rows) + '}'
lang = '''
package com.trabakutik.gps;
class PruebaRamal {
 public static void main(String[] args) {
  double[][] ramas = RAMAS;
  double[][][] trazas = TRAZAS;
  for(double[][] traza:trazas){
   ConfirmaRamal c=new ConfirmaRamal();
   for(int i=0;i<traza.length;i++){
    double[] p=traza[i];
    System.out.print(Integer.signum(c.muestra(i==0?new ConfirmaRamal.Cruce(0,ramas):null,1,p[0],p[1],p[2],1000*(i+1)))+" ");
   }
   System.out.println();
  }
 }
}
'''.replace('RAMAS',java_arreglo(ramas)).replace('TRAZAS','{'+','.join(map(java_arreglo,trayectos))+'}')
with tempfile.TemporaryDirectory() as tmp:
    f=Path(tmp,'PruebaRamal.java'); f.write_text(lang)
    detector=ROOT/'android/app/src/main/java/com/trabakutik/gps/ConfirmaRamal.java'
    subprocess.run(['javac','-d',tmp,str(detector),str(f)],check=True)
    salida=subprocess.check_output(['java','-cp',tmp,'com.trabakutik.gps.PruebaRamal'],text=True)
android = [list(map(int, row.split())) for row in salida.splitlines()]
assert web == android, (web, android)
assert web[0] == [0]*5, web
assert web[1] == [0,0,0,0,1,1] and web[2] == [0,0,0,0,-1,-1], web
print('OK: los ramales paralelos esperan precisión y rumbo en la página y el servicio')
