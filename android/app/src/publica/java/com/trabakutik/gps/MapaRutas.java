package com.trabakutik.gps;

import android.content.Context;
import android.webkit.JavascriptInterface;

/** La publica no lleva el mapa sin conexion (ver src/pro/java). */
final class MapaRutas {
 void posicionLibre(double lat,double lon,double acc,double v,long edad){}
 void limpiaDesvio(){}
 void senalMala(){}
 String avisoDesvio(){return "";}
 String posicion(int dir,long t,double[] punto,double acc,double v,boolean fuera,boolean fiable,
                 double metro,java.util.List<double[]> ruta,double[] d,boolean vozLibre){return null;}
 static MapaRutas crea(Context c){return null;}
 @JavascriptInterface public String estado(){return "{}";}
}
