"""Ejecuta el formato real del SOS manual en un teléfono con coma decimal."""
from pathlib import Path
import tempfile, subprocess

pkg = Path('android/app/src/main/java/com/trabakutik/gps')
with tempfile.TemporaryDirectory() as tmp:
    prueba = Path(tmp) / 'PruebaSos.java'
    prueba.write_text(r'''
package com.trabakutik.gps;
import java.util.*;
class PruebaSos {
 public static void main(String[] args) {
  Locale.setDefault(Locale.forLanguageTag("es-ES"));
  TimeZone.setDefault(TimeZone.getTimeZone("UTC"));
  String xy = SosManual.coordenadas(43.125,-2.5);
  if (!xy.equals("43.125000, -2.500000")) throw new AssertionError(xy);
  String texto = SosManual.mensaje(43.125,-2.5,5.6f,3600000);
  String esperado = "Necesito ayuda. Estoy aquí:\n"+xy+
    "\nPrecisión ±6 m · 01:00:00\nhttps://maps.google.com/?q=43.125000,-2.500000";
  if (!texto.equals(esperado)) throw new AssertionError(texto);
 }
}
''')
    subprocess.run(['javac','-encoding','UTF-8','-d',tmp,str(pkg/'SosManual.java'),str(prueba)],check=True)
    subprocess.run(['java','-cp',tmp,'com.trabakutik.gps.PruebaSos'],check=True)
print('OK coordenadas, enlace, precisión y hora de la posición')

# SIN POSICION PRECISA, EL SOS DA LA MEJOR QUE HAYA (26 dic 2026). A los 20 s solo decia «Vuelve a intentarlo»: bajo
# arboles o en un barranco, con ±50 m, se guardaba para si una posicion que servia. Se corre el codigo de la pantalla.
actividad = (pkg/'MainActivity.java').read_text()
inicio = actividad.index(' private final Handler sosHandler=')
flujo = actividad[inicio:actividad.index(' private void confirmSosLocation(', inicio)]
arnes = r'''
package com.trabakutik.gps;
import java.util.*;
class Manifest{static class permission{static final String ACCESS_FINE_LOCATION="F",ACCESS_COARSE_LOCATION="C";}}
class PackageManager{static final int PERMISSION_GRANTED=0;}
class SystemClock{static long ms=100_000_000L;static long elapsedRealtimeNanos(){return ms*1_000_000L;}}
class Looper{static Looper getMainLooper(){return null;}}
class Bundle{}
class AlertDialog{}
class Toast{static final int LENGTH_LONG=1,LENGTH_SHORT=0;static List<String> dichos=new ArrayList<>();static Toast makeText(Object c,String m,int l){dichos.add(m);return new Toast();}void show(){}}
class Handler{Runnable plazo;Handler(Looper l){}void postDelayed(Runnable r,long ms){plazo=r;}void removeCallbacks(Runnable r){plazo=null;}}
class Location{
 double lat=43,lon=-2;float acc;long nanos;boolean conError=true;
 Location(float a,long edadMs){acc=a;nanos=(SystemClock.ms-edadMs)*1_000_000L;}
 boolean hasAccuracy(){return conError;}float getAccuracy(){return acc;}long getElapsedRealtimeNanos(){return nanos;}
 double getLatitude(){return lat;}double getLongitude(){return lon;}
}
interface LocationListener{void onLocationChanged(Location l);void onStatusChanged(String p,int s,Bundle b);void onProviderEnabled(String p);void onProviderDisabled(String p);}
class LocationManager{
 static final String GPS_PROVIDER="gps",NETWORK_PROVIDER="network";Map<String,Location> ultimas=new HashMap<>();LocationListener oyente;
 boolean isProviderEnabled(String p){return true;}Location getLastKnownLocation(String p){return ultimas.get(p);}
 void requestLocationUpdates(String p,long t,float d,LocationListener l,Looper x){oyente=l;}void removeUpdates(LocationListener l){oyente=null;}
}
class FlujoSos{
 static final String LOCATION_SERVICE="l";static final int SOS_LOCATION_PERMISSION=102;
 boolean appEnSegundoPlano=false;LocationManager lm=new LocationManager();Location dada;
 boolean isFinishing(){return false;}boolean isDestroyed(){return false;}int checkSelfPermission(String p){return 0;}
 void requestPermissions(String[] p,int c){}Object getSystemService(String s){return lm;}
 void confirmSosLocation(Location l){dada=l;}
'''+flujo+r'''
 static void es(boolean v,String caso){if(!v)throw new AssertionError(caso);}
 void vence(){SystemClock.ms+=20_000;Runnable r=sosHandler.plazo;es(r!=null,"hay plazo puesto");r.run();es(lm.oyente==null,"se suelta el GPS");}
 public static void main(String[] z){
  FlujoSos s=new FlujoSos();Location buena=new Location(12,2000);s.lm.ultimas.put("gps",buena);s.startSosLocation();
  es(s.dada==buena,"una precisa y reciente se da al momento");
  s=new FlujoSos();s.startSosLocation();Location regular=new Location(50,0);s.lm.oyente.onLocationChanged(regular);
  es(s.dada==null,"con ±50 m se sigue buscando una mejor");s.vence();es(s.dada==regular,"al acabar el plazo se da la de ±50 m");
  s=new FlujoSos();s.startSosLocation();s.lm.oyente.onLocationChanged(new Location(60,0));Location llega=new Location(10,0);
  s.lm.oyente.onLocationChanged(llega);es(s.dada==llega&&s.sosHandler.plazo==null,"si llega la precisa, esa y sin esperar");
  s=new FlujoSos();s.startSosLocation();Location mejor=new Location(45,0);s.lm.oyente.onLocationChanged(mejor);
  s.lm.oyente.onLocationChanged(new Location(1500,0));s.vence();es(s.dada==mejor,"una de antena no pisa a una mejor");
  s=new FlujoSos();Location vieja=new Location(8,12*60_000);s.lm.ultimas.put("gps",vieja);s.startSosLocation();
  es(s.dada==null,"la de hace 12 min no se da sin buscar antes");s.vence();es(s.dada==vieja,"si no llega otra, se da la de hace 12 min");
  s=new FlujoSos();s.lm.ultimas.put("gps",new Location(8,100*60_000));s.startSosLocation();Location ahora=new Location(900,0);
  s.lm.oyente.onLocationChanged(ahora);s.vence();es(s.dada==ahora,"la de ahora con ±900 m vale mas que la de hace 100 min");
  s=new FlujoSos();s.lm.ultimas.put("gps",new Location(8,15*3600_000));s.startSosLocation();
  Location mala=new Location(20,0);mala.lat=95;s.lm.oyente.onLocationChanged(mala);Location sinError=new Location(0,0);sinError.conError=false;
  s.lm.oyente.onLocationChanged(sinError);Toast.dichos.clear();s.vence();
  es(s.dada==null&&Toast.dichos.size()==1,"ni la de ayer, ni una imposible, ni una sin error conocido: se dice que no hay");
  s=new FlujoSos();s.startSosLocation();s.lm.oyente.onLocationChanged(new Location(50,0));s.stopSosLocation();
  es(s.sosHandler.plazo==null,"al salir de la app se cancela");s.startSosLocation();s.vence();es(s.dada==null,"y no se arrastra la posicion del intento anterior");
  TimeZone.setDefault(TimeZone.getTimeZone("UTC"));
  String precisa=SosManual.mensaje(43.125,-2.5,12f,3600000L,2000L);
  es(precisa.equals(SosManual.mensaje(43.125,-2.5,12f,3600000L)),"la precisa y reciente se escribe como siempre");
  String t=SosManual.mensaje(43.125,-2.5,50f,3600000L,3000L);
  es(t.contains("Estoy cerca de aquí")&&t.contains("APROXIMADA")&&t.contains("±50 m")&&!t.contains("ANTERIOR"),t);
  t=SosManual.mensaje(43.125,-2.5,8f,3600000L,12*60_000L);
  es(t.contains("ANTERIOR")&&t.contains("01:00:00")&&t.contains("01:12:00")&&!t.contains("APROXIMADA"),t);
  es(t.endsWith("https://maps.google.com/?q=43.125000,-2.500000"),t);
 }
}
'''
with tempfile.TemporaryDirectory() as tmp:
    f = Path(tmp)/'FlujoSos.java'
    f.write_text(arnes)
    subprocess.run(['javac','-encoding','UTF-8','-d',tmp,str(pkg/'SosManual.java'),str(f)],check=True)
    subprocess.run(['java','-cp',tmp,'com.trabakutik.gps.FlujoSos'],check=True)
print('OK sin posición precisa el SOS da la mejor que haya, y dice su margen y su hora')
