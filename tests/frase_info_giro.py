#!/usr/bin/env python3
"""Una frase que solo informa (la subida, la fuente) no se empieza si el aviso
de voz del siguiente giro va a sonar antes de que acabe.

El autor, 14 de diciembre de 2026: «a media frase del desnivel se ha pisado la
voz con la siguiente curva de herradura». Su diario del servicio: 13:18:00
«Subida en curso: quedan 4,8 kilometros y 277 metros de desnivel» y 13:18:05
«En 240 metros, curva de herradura a la izquierda». Se prueba con el metodo de
produccion (giroAntesDeAcabar) y sus avisos de verdad, a varias velocidades.
"""
import re, subprocess, tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
src = (ROOT / 'android/app/src/main/java/com/trabakutik/gps/TrackingService.java').read_text()

def metodo(firma):
    a = src.index(firma); i = src.index('{', a) + 1; n = 1
    while n:
        n += (src[i] == '{') - (src[i] == '}'); i += 1
    return src[a:i]

def const(nombre):
    return re.search(r' static final double ' + nombre + r'=[^;]+;', src).group(0)

java = '''import java.util.*;
public class FraseInfoTest {
 static class Metrics{double[] distance;}
 Metrics metrics=new Metrics();
 int sentido=1;boolean hayReves=false;double velocidadSuave=0;boolean pro=false;
 ArrayList<double[]> turns=new ArrayList<>(),turnsReves=new ArrayList<>();
''' + const('ENTRADA_M') + const('SEGUNDOS_FRASE_INFO') + '''
''' + metodo(' double entrada(double v)') + metodo(' double avisoLargo()') + metodo(' double avisoVoz()') + metodo(' boolean giroAntesDeAcabar(double along)') + '''
 static void exige(boolean b,String m){if(!b)throw new AssertionError(m);}
 public static void main(String[] a){
  FraseInfoTest c=new FraseInfoTest();
  // Un trazado recto de 3 km, un punto cada 10 m, y un giro en el metro 2000.
  c.metrics.distance=new double[301];for(int i=0;i<=300;i++)c.metrics.distance[i]=i*10;
  c.turns.add(new double[]{200,-1,3});
  // El caso del diario: en coche, a 12,7 m/s («en 240 metros» es su aviso de voz),
  // y el giro a 305 m cuando empezaba la subida (5 s antes de ese aviso).
  c.velocidadSuave=12.7;
  exige(c.giroAntesDeAcabar(2000-305),"coche: la subida no se empieza 5 s antes del aviso del giro");
  exige(!c.giroAntesDeAcabar(2000-700),"coche: con el giro a 700 m da tiempo de sobra");
  // Bajando en bici a 60 km/h (la velocidad esta tapada a 20 m/s).
  c.velocidadSuave=20;
  exige(c.giroAntesDeAcabar(2000-500),"bici rapida: 500 m son 25 s, pero el aviso de voz ya esta en 360");
  exige(!c.giroAntesDeAcabar(2000-700),"bici rapida: 700 m, da tiempo");
  // Andando: el aviso de voz va a unos 25 m y la frase son unos 10 m mas.
  c.velocidadSuave=1.2;
  exige(c.giroAntesDeAcabar(2000-35),"andando: a 35 m del giro no se empieza");
  exige(!c.giroAntesDeAcabar(2000-80),"andando: a 80 m del giro (mas de un minuto) si");
  // Un giro ya pasado no frena nada.
  exige(!c.giroAntesDeAcabar(2005),"un giro ya pasado no cuenta");
  // Al reves: el «delante» es hacia atras en la ruta, y con su propia lista.
  c.sentido=-1;c.hayReves=true;c.turnsReves.add(new double[]{100,1,1});
  exige(c.giroAntesDeAcabar(1000+30),"al reves: el giro del metro 1000 esta delante");
  exige(!c.giroAntesDeAcabar(1000-30),"al reves: ya pasado");
  exige(!c.giroAntesDeAcabar(2000+30),"al reves se usa la lista al reves, no la de ida");
  // Solo la Pro (-Ppro=true) reserva otra frase antes de una rotonda.
  c.pro=true;
  // La ventana de voz se adelanta si se acelera al acercarse a una rotonda.
  // Con 300 m por delante, en solo 5 s se recorren 65 m y el preaviso
  // pasa de 201 a 242 m. La frase del puerto aún estaría sonando.
  c.sentido=1;c.turns.clear();c.turns.add(new double[]{200,-1,5,4});
  c.velocidadSuave=10.5;
  exige(c.giroAntesDeAcabar(1700),"esperar antes de la rotonda aunque suba la velocidad");
  c.velocidadSuave=12.8;
  exige(c.avisoVoz()>=235,"se conserva el preaviso de la rotonda");
  exige(!c.giroAntesDeAcabar(2005),"la rotonda pasada no bloquea la subida");
  exige(!c.giroAntesDeAcabar(1350),"lejos de la rotonda cabe la frase");
  c.velocidadSuave=1.2;
  exige(!c.giroAntesDeAcabar(1920),"andando se sigue avisando con 80 m disponibles");
  c.sentido=-1;c.turnsReves.clear();c.turnsReves.add(new double[]{100,1,5,2});
  c.velocidadSuave=10.5;
  exige(c.giroAntesDeAcabar(1300),"la rotonda de vuelta también reserva la voz");
  c.pro=false;
  System.out.println("ok: la frase que informa espera a que pase el giro");
 }
}
'''
with tempfile.TemporaryDirectory() as tmp:
    f = Path(tmp) / 'FraseInfoTest.java'; f.write_text(java)
    subprocess.run(['javac', '-d', tmp, str(f)], check=True)
    subprocess.run(['java', '-cp', tmp, 'FraseInfoTest'], check=True)
