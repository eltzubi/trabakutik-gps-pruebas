package com.trabakutik.gps;

import java.util.LinkedHashSet;
import java.util.Set;

/** Que cuadros de Valhalla cubren un sitio. Sin nada de Android, para poder probarlo aqui.
 * Nivel 0: cuadros de 4 grados; nivel 1: de 1 grado; nivel 2: de 0,25 grados. */
final class CuadrosMapa {
 private static final double[] LADO={4,1,0.25};
 private static final int[] CIFRAS={6,6,9};

 static String nombre(int nivel,double lat,double lon){
  int columnas=(int)Math.round(360/LADO[nivel]);
  long id=(long)Math.floor((lat+90)/LADO[nivel])*columnas+(long)Math.floor((lon+180)/LADO[nivel]);
  String t=Long.toString(id);
  while(t.length()<CIFRAS[nivel])t="0"+t;
  StringBuilder s=new StringBuilder().append(nivel);
  for(int i=0;i<t.length();i+=3)s.append('/').append(t,i,i+3);
  return s.append(".gph").toString();
 }

 /** Los cuadros que tocan el rectangulo de radioKm alrededor del punto. */
 static Set<String> alrededor(double lat,double lon,double radioKm){
  Set<String> r=new LinkedHashSet<>();
  double dLat=radioKm/111.2,dLon=radioKm/(111.2*Math.max(0.2,Math.cos(Math.toRadians(lat))));
  for(int nivel=0;nivel<3;nivel++){
   double l=LADO[nivel];
   for(double y=Math.floor((lat-dLat)/l)*l;y<=lat+dLat;y+=l)
    for(double x=Math.floor((lon-dLon)/l)*l;x<=lon+dLon;x+=l)r.add(nombre(nivel,y+l/2,x+l/2));
  }
  return r;
 }
}
