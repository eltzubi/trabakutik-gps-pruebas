#!/usr/bin/env python3
"""«Continúa por este camino» (28 dic 2026): un aviso puede llevar una frase UNICA, sin lado. Solo la Pro.

El autor, sobre Oiz km 24,92: «simplemente di continúa por este camino». Se prueba el metodo de produccion
(fraseUnica) con y sin la bandera de la Pro: en la publica no cambia nada.
"""
import subprocess, tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
src = (ROOT / 'android/app/src/main/java/com/trabakutik/gps/TrackingService.java').read_text()

def metodo(firma):
    a = src.index(firma); i = src.index('{', a) + 1; n = 1
    while n:
        n += (src[i] == '{') - (src[i] == '}'); i += 1
    return src[a:i]

java = '''import java.util.*;
public class FraseUnicaTest {
 final boolean pro;
 final Map<double[],String> frasesDeGiro=new IdentityHashMap<>();
 FraseUnicaTest(boolean pro){this.pro=pro;}
''' + metodo(' String fraseUnica(double[] giro,String fase,double ahead)') + '''
 static void exige(boolean b,String m){if(!b)throw new AssertionError(m);}
 public static void main(String[] a){
  double[] g=new double[]{10,-1,6},otro=new double[]{20,1,1};
  FraseUnicaTest p=new FraseUnicaTest(true);
  p.frasesDeGiro.put(g,"Continúa por este camino");
  exige("Continúa por este camino".equals(p.fraseUnica(g,"3",8)),"ahora: sin distancia y con mayuscula");
  exige("En 40 metros, continúa por este camino".equals(p.fraseUnica(g,"1",43)),"antes: con la distancia redondeada a 10");
  exige("En 5 metros, continúa por este camino".equals(p.fraseUnica(g,"v",2)),"nunca menos de 5 metros");
  exige(p.fraseUnica(otro,"3",8)==null,"un aviso sin frase dice lo de siempre");
  FraseUnicaTest pub=new FraseUnicaTest(false);
  pub.frasesDeGiro.put(g,"Continúa por este camino");
  exige(pub.fraseUnica(g,"3",8)==null,"la publica no la dice aunque la reciba");
  double[] frente={323,0,7};
  pub.frasesDeGiro.put(frente,"Continúa por este camino");
  exige("Continúa por este camino".equals(pub.fraseUnica(frente,"3",8)),"Urdaixa también en la pública");
  System.out.println("ok: frase de frente compartida y frase lateral reservada a PRO");
 }
}
'''
with tempfile.TemporaryDirectory() as tmp:
    f = Path(tmp) / 'FraseUnicaTest.java'
    f.write_text(java)
    subprocess.run(['javac', '-encoding', 'UTF-8', '-d', tmp, str(f)], check=True)
    subprocess.run(['java', '-Dfile.encoding=UTF-8', '-cp', tmp, 'FraseUnicaTest'], check=True)
