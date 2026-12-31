package com.trabakutik.gps;

import android.content.Context;
import android.net.ConnectivityManager;
import android.net.NetworkCapabilities;
import android.net.NetworkInfo;
import android.os.Build;
import android.webkit.JavascriptInterface;
import com.squareup.moshi.Moshi;
import com.squareup.moshi.kotlin.reflect.KotlinJsonAdapterFactory;
import com.valhalla.valhalla.Valhalla;
import java.io.*;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.*;
import java.util.zip.GZIPInputStream;
import org.json.JSONArray;
import org.json.JSONObject;

/** INDICACIONES CON MAPA (22 dic 2026, el autor: «meterlo en la Pro con el interruptor»). Baja los cuadros de
 * carreteras de 40 km alrededor (y los de la ruta) y pega el recorrido al mapa con Valhalla, ya sin conexion.
 * Al servidor solo se le piden cuadros: no recibe ni tu posicion ni tu recorrido. */
final class MapaRutas {
 private static final String BASE="https://github.com/eltzubi/trabakutik-gps-pruebas/releases/download/mapa/";
 private static final double RADIO_KM=40;
 private final Context contexto; private final File carpeta;
 private Valhalla motor; private volatile boolean descargando; private volatile String mensaje="";

 // Una instancia por aplicación para compartir los cuadros entre la pantalla y el servicio.
 private static MapaRutas instancia;
 static synchronized MapaRutas crea(Context c){
  if(instancia==null)instancia=new MapaRutas(c.getApplicationContext());
  return instancia;
 }
 private final ControlDesvio control;
 private final CaminoLibre libre;
 private volatile String motivo="",estadoLibre="";
 private volatile boolean sinCuadro,frenado;
 private final Object cola=new Object();
 private record Descarga(double lat,double lon,String puntos){}
 private Descarga pendiente;
 private String zona="";
 private long proximaRevision;
 private MapaRutas(Context c){
  contexto=c;carpeta=new File(c.getFilesDir(),"mapa");
  java.util.concurrent.Executor hilo=java.util.concurrent.Executors.newSingleThreadExecutor();
  control=new ControlDesvio(hilo,this::enlaces);
  libre=new CaminoLibre(hilo,this::camino);
 }
 private static long ahora(){return android.os.SystemClock.elapsedRealtime();}
 @JavascriptInterface public boolean permisoLibre(){
  return contexto.checkSelfPermission(android.Manifest.permission.ACCESS_FINE_LOCATION)==android.content.pm.PackageManager.PERMISSION_GRANTED;
 }
 @JavascriptInterface public String desvio(){
  String opciones=control.estado(ahora(),0);
  if(!"{}".equals(opciones))return opciones;
  return "{\"texto\":"+JSONObject.quote(estado(motivo))+",\"caminos\":[]}";
 }
 private String estado(String respaldo){
  if(frenado)return "Mapa detenido por un fallo anterior";
  if(sinCuadro)return descargando?"Preparando el mapa":"Sin mapa local de esta zona";
  return respaldo;
 }
 String avisoDesvio(){
  String texto=control.aviso(ahora(),0);
  return texto.isEmpty()?estado(motivo):texto;
 }
 void limpiaDesvio(){control.limpia();finLibre();motivo="";}
 void senalMala(){control.malaSenal();motivo="Esperando mejor señal GPS";}
 String posicion(int sentido,long t,double[] punto,double acc,double v,boolean fuera,boolean fiable,
                 double metro,List<double[]> ruta,double[] d,boolean vozLibre){
  if(fiable)aseguraZona(punto[0],punto[1],t);
  motivo=!fuera?"":!fiable||acc>16?"Esperando posición fiable":v<0.7?"Esperando movimiento":
    "Sin enlace confirmado";
  return control.automatica(sentido,t,punto,acc,v,fuera,fiable,metro,ruta,d,vozLibre);
 }

 // La página y la grabación son fuentes excluyentes. No se crea una grabación para seguir el mapa.
 @JavascriptInterface public void posicionLibre(double lat,double lon,double acc,double v,long edad){
  if(!(Math.abs(lat)<=90&&Math.abs(lon)<=180&&acc>0&&acc<=16&&edad>=0&&edad<=3000)){
   libre.limpia();estadoLibre="Esperando posición fiable";return;
  }
  long t=ahora();
  aseguraZona(lat,lon,t);
  estadoLibre=v<0.7?"Posición GPS":"Identificando camino";
  libre.posicion(t,new double[]{lat,lon},acc,v);
 }
 @JavascriptInterface public String viaLibre(){
  String nombre=libre.nombre(ahora());
  return nombre.isEmpty()?estado(estadoLibre):nombre;
 }
 @JavascriptInterface public void finLibre(){libre.limpia();estadoLibre="";}
 private void aseguraZona(double lat,double lon,long t){
  synchronized(cola){
   if(t<proximaRevision)return;
   proximaRevision=t+60000;
   String nueva=CuadrosMapa.nombre(2,lat,lon);
   if(nueva.equals(zona)&&"Mapa al día".equals(mensaje))return;
   if(descargando)return;
   zona=nueva;
   prepara(lat,lon,"[]");
  }
 }
 private final CaminosDesvio.Motor adaptador=new CaminosDesvio.Motor(){
  public String traza(String json){return motor.traceAttributesRaw(json);}
  public String calcula(String json){return motor.routeRaw(json);}
 };
 private interface Consulta<T>{T ejecuta()throws Exception;}
 private synchronized <T> T consulta(GuiaDinamica.Solicitud q,Consulta<T> busca,T vacio)throws Exception{
  double[] p=q.ultimo();
  File cuadro=new File(new File(carpeta,"cuadros"),CuadrosMapa.nombre(2,p[0],p[1]));
  sinCuadro=!cuadro.isFile();
  if(sinCuadro)return vacio;
  File senal=new File(carpeta,"probando");
  frenado=!senal.createNewFile();
  if(frenado)return vacio;
  try{abre();return busca.ejecuta();}finally{senal.delete();}
 }
 private List<GuiaDinamica.Opcion> enlaces(GuiaDinamica.Solicitud q)throws Exception{
  return consulta(q,()->CaminosDesvio.busca(q,adaptador),Collections.emptyList());
 }
 private CaminoLibre.Via camino(GuiaDinamica.Solicitud q)throws Exception{
  return consulta(q,()->CaminosDesvio.camino(q,adaptador),null);
 }

 @JavascriptInterface public String estado(){
  try{
   int[] n={0};long[] bytes={0};cuenta(new File(carpeta,"cuadros"),n,bytes);
   return new JSONObject().put("descargando",descargando).put("cuadros",n[0]).put("mb",Math.round(bytes[0]/1e5)/10.0)
     .put("mensaje",mensaje).toString();
  }catch(Exception e){return "{}";}
 }

 /** puntos: [[lat,lon],…] de la ruta (puede ir vacio). Baja en segundo plano lo que falte. */
 @JavascriptInterface public void prepara(double lat,double lon,String puntos){
  synchronized(cola){
   pendiente=new Descarga(lat,lon,puntos);
   if(descargando)return;
   descargando=true;
  }
  new Thread(this::descargas,"Mapa local").start();
 }
 // Si la ruta cambia durante la descarga, preparar la última en cuanto termine.
 private void descargas(){
  while(true){
   Descarga tarea;
   synchronized(cola){
    tarea=pendiente;pendiente=null;
    if(tarea==null){descargando=false;return;}
   }
   try{
    Set<String> quiero=new LinkedHashSet<>();
    double lat=tarea.lat(),lon=tarea.lon();
    if(Math.abs(lat)>0.001||Math.abs(lon)>0.001)quiero.addAll(CuadrosMapa.alrededor(lat,lon,RADIO_KM));
    String puntos=tarea.puntos();
    JSONArray p=new JSONArray(puntos==null||puntos.isEmpty()?"[]":puntos);
    for(int i=0;i<p.length();i++)quiero.addAll(CuadrosMapa.alrededor(p.getJSONArray(i).getDouble(0),p.getJSONArray(i).getDouble(1),1));
    baja(quiero);
   }catch(Exception e){mensaje="No se pudo bajar el mapa";}
  }
 }

 private void baja(Set<String> quiero)throws Exception{
  ConnectivityManager red=(ConnectivityManager)contexto.getSystemService(Context.CONNECTIVITY_SERVICE);
  // Con wifi o con datos (22 dic 2026, el autor: «que baje el mapa también con datos, salvo itinerancia»).
  if(red==null||red.getActiveNetwork()==null){mensaje="Sin conexión: el mapa se baja cuando la haya";return;}
  if(itinerancia(red)){mensaje="En itinerancia no se baja el mapa";return;}
  File cuadros=new File(carpeta,"cuadros"),marcas=new File(carpeta,"marcas");
  JSONObject indice=new JSONObject(new String(trae(BASE+"indice.json"),StandardCharsets.UTF_8)).getJSONObject("cuadros");
  List<String> faltan=new ArrayList<>();long total=0;
  for(String c:quiero){
   JSONArray dato=indice.optJSONArray(c);
   if(dato==null)continue;
   File marca=new File(marcas,c.replace('/','-'));
   if(new File(cuadros,c).isFile()&&marca.isFile()&&dato.getString(1).equals(lee(marca)))continue;
   faltan.add(c);total+=dato.getLong(0);
  }
  int hechos=0;
  for(String c:faltan){
   mensaje="Bajando el mapa: "+(++hechos)+" de "+faltan.size()+" ("+Math.round(total/1e6)+" MB)";
   byte[] comprimido=trae(BASE+c.replace('/','-')+".gz");
   String huella=indice.getJSONArray(c).getString(1);
   if(!huella(comprimido).equals(huella))throw new IOException("cuadro dañado");
   File destino=new File(cuadros,c),parte=new File(cuadros,c+".parte");
   destino.getParentFile().mkdirs();marcas.mkdirs();
   try(InputStream in=new GZIPInputStream(new ByteArrayInputStream(comprimido));OutputStream out=new FileOutputStream(parte)){copia(in,out);}
   synchronized(this){
    cierra();
    if(!parte.renameTo(destino))throw new IOException("no se pudo guardar");
   }
   try(OutputStream out=new FileOutputStream(new File(marcas,c.replace('/','-')))){out.write(huella.getBytes(StandardCharsets.UTF_8));}
  }
  mensaje=indice.length()==0?"No hay mapa publicado":"Mapa al día";
 }

 @SuppressWarnings("deprecation")
 private static boolean itinerancia(ConnectivityManager red){
  if(Build.VERSION.SDK_INT>=28){
   NetworkCapabilities c=red.getNetworkCapabilities(red.getActiveNetwork());
   return c!=null&&!c.hasCapability(NetworkCapabilities.NET_CAPABILITY_NOT_ROAMING);
  }
  NetworkInfo n=red.getActiveNetworkInfo();
  return n!=null&&n.isRoaming();
 }

 /** puntos: [[lat,lon],…]. Devuelve {"ruta":…,"vias":…} de Valhalla, o {"error":…}. */
 @JavascriptInterface public synchronized String sigue(String puntos){
  // EL FRENO. Un fallo dentro de la libreria nativa cierra la app entera y no se puede capturar. Se deja una señal
  // antes de llamarla: si sigue ahi la proxima vez, la ultima llamada no volvio y no se repite, para que la app no
  // se cierre una y otra vez al abrir la ruta. Encender de nuevo el interruptor la quita.
  File senal=new File(carpeta,"probando");
  if(senal.exists()){mensaje="El mapa cerró la app la última vez. Apaga y enciende para reintentar";return "{\"error\":\"freno\"}";}
  try{
   JSONArray p=new JSONArray(puntos),forma=new JSONArray();
   if(p.length()<2)return "{\"error\":\"pocos puntos\"}";
   for(int i=0;i<p.length();i++)forma.put(new JSONObject().put("lat",p.getJSONArray(i).getDouble(0)).put("lon",p.getJSONArray(i).getDouble(1)));
   JSONObject pide=new JSONObject().put("shape",forma).put("costing","auto").put("shape_match","map_snap")
     .put("trace_options",new JSONObject().put("search_radius",40).put("gps_accuracy",10));
   carpeta.mkdirs();senal.createNewFile();
   abre();
   String ruta=motor.traceRouteRaw(pide.toString());
   pide.put("filters",new JSONObject().put("action","include").put("attributes",new JSONArray(
     Arrays.asList("edge.road_class","edge.use","edge.begin_shape_index","edge.end_shape_index","shape"))));
   String vias=motor.traceAttributesRaw(pide.toString());
   return "{\"ruta\":"+ruta+",\"vias\":"+vias+"}";
  }catch(Throwable e){
   // Tambien los errores de la libreria nativa: si falla, la pagina se queda con los avisos de siempre.
   return "{\"error\":"+JSONObject.quote(String.valueOf(e.getMessage()))+"}";
  }finally{senal.delete();}
 }

 @JavascriptInterface public synchronized void reintenta(){new File(carpeta,"probando").delete();frenado=false;mensaje="";}

 private void abre()throws Exception{
  if(motor!=null)return;
  File cuadros=new File(carpeta,"cuadros");
  if(!cuadros.isDirectory())throw new IOException("aún no hay mapa");
  String config;
  try(InputStream in=contexto.getAssets().open("valhalla.json");ByteArrayOutputStream out=new ByteArrayOutputStream()){
   copia(in,out);config=out.toString("UTF-8");
  }
  File f=new File(carpeta,"valhalla.json");
  try(OutputStream out=new FileOutputStream(f)){out.write(config.replace("__CUADROS__",cuadros.getAbsolutePath()).getBytes(StandardCharsets.UTF_8));}
  motor=new Valhalla(f.getAbsolutePath(),new Moshi.Builder().add(new KotlinJsonAdapterFactory()).build());
 }
 private void cierra(){if(motor!=null){try{motor.close();}catch(Exception ignorada){}motor=null;}}

 private static byte[] trae(String direccion)throws IOException{
  HttpURLConnection c=(HttpURLConnection)new URL(direccion).openConnection();
  c.setConnectTimeout(15000);c.setReadTimeout(30000);
  try{
   if(c.getResponseCode()!=200)throw new IOException("HTTP "+c.getResponseCode());
   try(InputStream in=c.getInputStream();ByteArrayOutputStream out=new ByteArrayOutputStream()){copia(in,out);return out.toByteArray();}
  }finally{c.disconnect();}
 }
 private static void copia(InputStream in,OutputStream out)throws IOException{byte[] b=new byte[65536];for(int n;(n=in.read(b))>0;)out.write(b,0,n);}
 private static String lee(File f)throws IOException{
  try(InputStream in=new FileInputStream(f);ByteArrayOutputStream out=new ByteArrayOutputStream()){copia(in,out);return out.toString("UTF-8");}
 }
 private static String huella(byte[] b)throws Exception{
  StringBuilder s=new StringBuilder();
  for(byte x:MessageDigest.getInstance("SHA-256").digest(b))s.append(String.format("%02x",x&255));
  return s.substring(0,16);
 }
 private static void cuenta(File f,int[] n,long[] bytes){
  File[] hijos=f.listFiles();
  if(hijos!=null)for(File h:hijos)cuenta(h,n,bytes);
  else if(f.getName().endsWith(".gph")){n[0]++;bytes[0]+=f.length();}
 }
}
