package com.trabakutik.gps;

import java.util.ArrayList;

/**
 * CURVA GRANDE PARA FRENAR (solo la Pro, 27 dic 2026).
 *
 * El autor: «me interesa que avise los cruces y ramales sin equivocarse; las curvas, solo las grandes para la bici, para
 * que podamos cogerla frenando». Una curva sola (sin ningun camino al lado) se avisa solo si gira GRANDE grados o mas Y
 * se llega demasiado rapido para tomarla. El tamaño solo no valia: cinco de siete curvas que marco «sobraba» pasaban de
 * 90 grados. A pie no salta nunca, porque nadie anda a la velocidad a la que una curva pide frenar.
 *
 * Todo en segundos y con la velocidad del momento, como manda CLAUDE.md. Los metros de VENTANAS solo miden la FORMA de la
 * curva. Clase pura, sin Android, para probarla sola (tests/curva_bici.py).
 */
final class CurvaBici {
 static final double GRANDE=90;
 // Agarre que se da por bueno de lado, m/s²: pista con gravilla, no asfalto seco (que aguanta el triple).
 static final double LATERAL=2.0;
 // Frenada comoda, m/s²: sin bloquear la rueda.
 static final double FRENO=2.5;
 // Retraso del GPS, frase («Cuidado, curva a la derecha») y llevar los dedos al freno.
 static final double FRASE_S=4.5;
 // Mas cerca que esto ya estas dentro: decirlo solo distrae.
 static final double TARDE_S=1.5;
 // Por debajo no se avisa de ninguna: andando y corriendo cuesta arriba.
 static final double VEL_MINIMA=4;
 private static final double[] VENTANAS={8,14,20};
 private static final double CUERDA=12;
 private CurvaBici(){}

 private static double[] en(ArrayList<double[]> ruta,double[] d,int n,double m){
  m=Math.max(0,Math.min(d[n-1],m));
  int a=0,b=n-1;
  while(b-a>1){int c=(a+b)>>>1;if(d[c]<m)a=c;else b=c;}
  double l=d[b]-d[a],t=l>0?(m-d[a])/l:0;
  double[] p=ruta.get(a),q=ruta.get(b);
  return new double[]{p[0]+t*(q[0]-p[0]),p[1]+t*(q[1]-p[1])};
 }
 private static double rumbo(double[] a,double[] b){
  return Math.toDegrees(Math.atan2((b[1]-a[1])*Math.cos(Math.toRadians(a[0])),b[0]-a[0]));
 }
 /** {grados que gira, radio en metros} de la curva del punto i. Vale igual en los dos sentidos. */
 static double[] mide(ArrayList<double[]> ruta,double[] distancias,int i){
  int n=Math.min(ruta.size(),distancias.length);
  double grados=0,radio=Double.POSITIVE_INFINITY;
  if(n<3||i<1||i>=n-1)return new double[]{0,radio};
  double m=distancias[i];
  for(double w:VENTANAS){
   if(m-w-CUERDA<0||m+w+CUERDA>distancias[n-1])continue;
   double r=rumbo(en(ruta,distancias,n,m+w),en(ruta,distancias,n,m+w+CUERDA))
     -rumbo(en(ruta,distancias,n,m-w-CUERDA),en(ruta,distancias,n,m-w));
   double g=Math.abs(((r%360)+540)%360-180);
   if(g>=60)radio=Math.min(radio,(2*w+CUERDA)/Math.toRadians(g));
   grados=Math.max(grados,g);
  }
  return new double[]{grados,radio};
 }
 /** Velocidad a la que se toma sin apuros, m/s. */
 static double velocidad(double radio){return Math.sqrt(LATERAL*radio);}
 /** ¿Hay que decirla ahora? «falta» son los metros hasta el punto que mas gira; se cuenta hasta la ENTRADA. */
 static boolean avisa(double v,double grados,double radio,double falta){
  if(v<VEL_MINIMA||grados<GRANDE||!Double.isFinite(radio))return false;
  double buena=velocidad(radio);
  if(v<=buena)return false;
  double entrada=falta-Math.min(20,radio*Math.toRadians(grados)/2);
  return entrada>=v*TARDE_S&&entrada<=v*FRASE_S+(v*v-buena*buena)/(2*FRENO);
 }
}
