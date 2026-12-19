package com.trabakutik.gps;

import android.content.Context;
import android.content.SharedPreferences;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Cola privada para que el WebView pueda procesar los cruces al volver a abrirse. */
final class ObservacionesCruces {
 static final int LIMITE = 500;
 private final SharedPreferences prefs;

 ObservacionesCruces(Context context) {
  prefs = context.getSharedPreferences("observaciones_cruces", Context.MODE_PRIVATE);
 }

 private JSONArray carga() {
  try { return new JSONArray(prefs.getString("cola", "[]")); }
  catch(JSONException e) { return new JSONArray(); }
 }

 // Solo la Pro registra aprendizaje (19 dic 2026: las dos salen del mismo codigo). En la publica, siempre apagado.
 static final boolean PERMITIDO = BuildConfig.PRO;

 boolean activo() { return PERMITIDO && prefs.getBoolean("activo", false); }

 boolean activa(boolean activo) {
  if(activo&&!PERMITIDO)return false;
  synchronized(ObservacionesCruces.class) {
   SharedPreferences.Editor cambio = prefs.edit().putBoolean("activo", activo);
   if(!activo) cambio.remove("cola");
   return cambio.commit();
  }
 }

 boolean borra() {
  synchronized(ObservacionesCruces.class) {
   return prefs.edit().remove("cola").commit();
  }
 }

 boolean guarda(JSONObject cruce, int ramal, int sentido, float precision, long tiempo) {
  synchronized(ObservacionesCruces.class) {
   JSONArray ramas=cruce.optJSONArray("ramales");
   if(!activo()||ramas==null||tiempo<=0||!Float.isFinite(precision)||precision<=0||precision>12
      ||!(ramal==1||ramal<=-2)||Math.abs((long)ramal)>=ramas.length())return false;
   try {
    JSONArray cola=carga(), nueva=new JSONArray();
    for(int i=Math.max(0,cola.length()-LIMITE+1);i<cola.length();i++)nueva.put(cola.getJSONObject(i));
    long seq=prefs.getLong("seq",0)+1;
    JSONObject evento=new JSONObject().put("seq",seq).put("entrada",cruce.getJSONArray("entrada"))
     .put("ramales",ramas).put("maniobra",cruce.getJSONObject("maniobra"))
     .put("confirmado",ramal).put("sentido",sentido).put("precision",precision)
     .put("t",tiempo).put("real",true).put("simulado",false);
    nueva.put(evento);
    return prefs.edit().putLong("seq",seq).putString("cola",nueva.toString()).commit();
   }catch(JSONException e){return false;}
  }
 }

 /** Un desvio con vuelta (ver DesvioConVuelta): va a la misma cola, con tipo «desvio». */
 boolean guardaDesvio(JSONObject desvio) {
  synchronized(ObservacionesCruces.class) {
   if(!activo()||desvio==null||!"desvio".equals(desvio.optString("tipo")))return false;
   try {
    JSONArray cola=carga(), nueva=new JSONArray();
    for(int i=Math.max(0,cola.length()-LIMITE+1);i<cola.length();i++)nueva.put(cola.getJSONObject(i));
    long seq=prefs.getLong("seq",0)+1;
    nueva.put(new JSONObject(desvio.toString()).put("seq",seq));
    return prefs.edit().putLong("seq",seq).putString("cola",nueva.toString()).commit();
   }catch(JSONException e){return false;}
  }
 }

 String pendientes() {
  synchronized(ObservacionesCruces.class) { return activo()?carga().toString():"[]"; }
 }

 void confirma(long hasta) {
  synchronized(ObservacionesCruces.class) {
   JSONArray cola=carga(), nueva=new JSONArray();
   for(int i=0;i<cola.length();i++){
    JSONObject evento=cola.optJSONObject(i);
    if(evento!=null&&evento.optLong("seq")>hasta)nueva.put(evento);
   }
   if(nueva.length()!=cola.length())prefs.edit().putString("cola",nueva.toString()).commit();
  }
 }
}
