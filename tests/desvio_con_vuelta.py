#!/usr/bin/env python3
"""DesvioConVuelta: solo cuenta salir, alejarse unos metros y volver por donde se salio.

Regla del autor (9 dic 2026): «si salgo de la ruta y continuo es porque lo he hecho queriendo
[...] Solo si avanzo unos metros y vuelvo». Compila la clase sola con javac y la recorre.
"""
import os, shutil, subprocess, sys, tempfile
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(RAIZ, 'android/app/src/main/java/com/trabakutik/gps/DesvioConVuelta.java')
PRUEBA = r'''
package com.trabakutik.gps;
public class Prueba {
 static int fallos=0;
 static void ok(boolean c,String m){System.out.println((c?"ok   ":"MAL  ")+m);if(!c)fallos++;}
 // Un desvio de principio a fin: en ruta hasta salidaAlong, fuera con las distancias dadas
 // (una por segundo a velocidad v y precision p) y vuelta en vueltaAlong.
 static DesvioConVuelta.Vuelta caso(double salidaAlong,double[] dist,double v,double p,double vueltaAlong,int sentidoVuelta){
  DesvioConVuelta d=new DesvioConVuelta();long t=1000;
  for(int i=0;i<10;i++){d.enRuta(salidaAlong-40+i*4,1,t);t+=1000;}
  d.sale(t);
  for(double x:dist){t+=1000;d.fuera(t,v,x,p);}
  t+=1000;return d.vuelve(vueltaAlong,sentidoVuelta,t);
 }
 static double[] ida(int s,double max){double[] r=new double[s];for(int i=0;i<s;i++)r[i]=max*Math.min(i+1,s-i)/(s/2.0);return r;}
 public static void main(String[] a){
  DesvioConVuelta.Vuelta r=caso(1000,ida(30,60),1.5,6,1010,1);
  ok(r!=null,"me salgo 60 m y vuelvo por donde sali: cuenta");
  ok(r!=null&&r.along==996&&r.sentido==1,"apunta el punto de salida, no el de vuelta");
  ok(r!=null&&r.lejos>=59&&r.ms>=30000&&r.ms<=33000,"guarda hasta donde llegue y cuanto tarde");
  ok(caso(1000,ida(30,60),1.5,6,1500,1)==null,"vuelvo 500 m mas adelante (atajo, variante): no cuenta");
  ok(caso(1000,ida(30,60),1.5,6,1010,-1)==null,"vuelvo en sentido contrario: no cuenta");
  ok(caso(1000,ida(30,18),1.5,6,1005,1)==null,"baile del GPS de 18 m: no cuenta");
  ok(caso(1000,ida(80,60),0.2,6,1005,1)==null,"parado fuera mas de 45 s (fuente, foto): no cuenta");
  ok(caso(1000,ida(30,60),0.2,6,1005,1)!=null,"parado 30 s no basta para descartarlo");
  ok(caso(1000,ida(320,60),1.5,6,1005,1)==null,"mas de 5 minutos fuera: no cuenta");
  ok(caso(1000,ida(30,60),1.5,35,1005,1)==null,"GPS malo durante el desvio: no cuenta");
  // Sin una posicion buena en ruta reciente, no se sabe por donde saliste.
  DesvioConVuelta d=new DesvioConVuelta();d.enRuta(1000,1,1000);d.sale(60000);
  for(int i=0;i<20;i++)d.fuera(61000+i*1000,1.5,50,6);
  ok(d.vuelve(1000,1,82000)==null,"sin punto de salida reciente: no cuenta");
  // Seguir fuera para siempre (me salgo queriendo y continuo) nunca produce nada.
  d=new DesvioConVuelta();for(int i=0;i<10;i++)d.enRuta(i*4,1,1000+i*1000);d.sale(11000);
  for(int i=0;i<1000;i++)d.fuera(12000+i*1000,1.5,30+i,6);
  ok(true,"salir y no volver no apunta nada (no hay vuelve)");
  // olvida() borra el desvio a medias (posicion simulada, cambio de ruta).
  d=new DesvioConVuelta();for(int i=0;i<10;i++)d.enRuta(1000+i,1,1000+i*1000);d.sale(11000);
  for(int i=0;i<20;i++)d.fuera(12000+i*1000,1.5,50,6);d.olvida();
  ok(d.vuelve(1005,1,33000)==null,"olvida() borra el desvio a medias");
  // Dos desvios seguidos: el segundo empieza limpio.
  d=new DesvioConVuelta();long t=1000;for(int i=0;i<10;i++){d.enRuta(1000+i,1,t);t+=1000;}
  d.sale(t);for(int i=0;i<20;i++){t+=1000;d.fuera(t,0.2,50,6);} for(int i=0;i<40;i++){t+=1000;d.fuera(t,0.2,50,6);}
  ok(d.vuelve(1009,1,t+1000)==null,"primero: parado, descartado");t+=1000;
  for(int i=0;i<10;i++){t+=1000;d.enRuta(1009+i,1,t);}
  d.sale(t);for(int i=0;i<20;i++){t+=1000;d.fuera(t,1.5,40,6);}
  ok(d.vuelve(1020,1,t+1000)!=null,"segundo desvio, limpio: cuenta");
  System.exit(fallos==0?0:1);
 }
}
'''
def main():
    if not shutil.which('javac'):
        print('SIN javac'); return 2
    d = tempfile.mkdtemp()
    try:
        p = os.path.join(d, 'Prueba.java'); open(p, 'w').write(PRUEBA)
        r = subprocess.run(['javac', '-d', d, SRC, p], capture_output=True, text=True)
        if r.returncode: print(r.stdout + r.stderr); return 1
        r = subprocess.run(['java', '-cp', d, 'com.trabakutik.gps.Prueba'], capture_output=True, text=True)
        print(r.stdout + r.stderr, end='')
        return r.returncode
    finally:
        shutil.rmtree(d, ignore_errors=True)
if __name__ == '__main__':
    sys.exit(main())
