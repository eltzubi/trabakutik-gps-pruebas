package com.trabakutik.gps;

import android.content.Context;
import android.webkit.JavascriptInterface;

/** La publica no lleva el mapa sin conexion (ver src/pro/java). */
final class MapaRutas {
 static MapaRutas crea(Context c){return null;}
 @JavascriptInterface public String estado(){return "{}";}
}
