"""Comprueba el ciclo real de MainActivity con dobles de Android."""
import pathlib
import subprocess
import tempfile

source = pathlib.Path("android/app/src/main/java/com/trabakutik/gps/MainActivity.java").read_text()
start = source.index(" boolean appEnSegundoPlano=")
methods = source[start:source.index(" void showScreen(", start)]
harness = """
import java.util.function.Consumer;
class Activity {
 protected void onResume(){} protected void onStop(){}
 boolean isFinishing(){return false;} boolean isDestroyed(){return false;}
}
class TrackingService { static boolean ACTIVO=false; static volatile long CAIDA_FIN=0; }
class Handler { int posts=0; void post(Runnable r){posts++;} }
class WebView {
 int paused=0,resumed=0,timersPaused=0,timersResumed=0; Consumer<String> callback;
 void evaluateJavascript(String code,Consumer<String> cb){callback=cb;}
 void onPause(){paused++;} void onResume(){resumed++;}
 void pauseTimers(){timersPaused++;} void resumeTimers(){timersResumed++;}
 void postDelayed(Runnable r,int delay){}
 void respond(String result){Consumer<String> cb=callback;callback=null;cb.accept(result);}
}
public class BackgroundLifecycleTest extends Activity {
 WebView web=new WebView(),webRoutes=new WebView();
 boolean showingGps=true; final java.util.Set<String> accionesGpsPendientes=new java.util.LinkedHashSet<>();
 int sosStops=0,sosStarts=0;
 static class SosDialog { boolean dismissed=false; void dismiss(){dismissed=true;} }
 SosDialog sosDialog;
 void stopSosLocation(){sosStops++;}
 void startSosLocation(){sosStarts++;}
 static long reloj=1_000_000L;
 static class SystemClock { static long elapsedRealtime(){return reloj;} }
 void restoreGpsWeb(){}
 Handler caidaUi=new Handler(); void muestraCaida(){}
""" + methods + """
 static void check(boolean value){if(!value)throw new AssertionError();}
 static void check(boolean value,String s){if(!value)throw new AssertionError(s);}
 public static void main(String[] args){
  // EL SOS QUE SE QUEDO ESPERANDO. En algunos moviles la pantalla del
  // permiso manda la app a segundo plano y la respuesta llega antes de que
  // vuelva al frente: ahi se apunta y se retoma al volver. Pero solo si
  // vuelve pronto, que un SOS saltando media hora despues asusta mas que
  // ayuda.
  BackgroundLifecycleTest sos=new BackgroundLifecycleTest();
  sos.sosPendienteDesde=reloj;
  sos.onResume();
  check(sos.sosStarts==1,"al volver al frente se retoma el SOS pendiente");
  check(sos.sosPendienteDesde==0,"y se borra el apunte");
  sos.onResume();
  check(sos.sosStarts==1,"no se repite en la siguiente vuelta");
  BackgroundLifecycleTest tarde=new BackgroundLifecycleTest();
  tarde.sosPendienteDesde=reloj;
  reloj+=61_000L;
  tarde.onResume();
  check(tarde.sosStarts==0,"pasado un minuto ya no se retoma");
  reloj-=61_000L;

  BackgroundLifecycleTest idle=new BackgroundLifecycleTest();
  idle.sosDialog=new SosDialog();
  idle.onStop();idle.web.respond("1");
  check(idle.sosStops==1&&idle.sosDialog.dismissed);
  check(idle.web.paused==1&&idle.webRoutes.paused==1&&idle.web.timersPaused==1);
  idle.onResume();
  check(idle.web.resumed==1&&idle.webRoutes.resumed==1&&idle.web.timersResumed==1);
  idle.onResume();check(idle.web.timersResumed==2);
  for(String result:new String[]{"0","null"}){
   BackgroundLifecycleTest busy=new BackgroundLifecycleTest();
   busy.onStop();busy.web.respond(result);check(busy.web.timersPaused==0);
  }
  BackgroundLifecycleTest visible=new BackgroundLifecycleTest();
  visible.onStop();visible.onResume();visible.web.respond("1");
  check(visible.web.timersPaused==0);
  BackgroundLifecycleTest cycles=new BackgroundLifecycleTest();
  cycles.onStop();Consumer<String> old=cycles.web.callback;
  cycles.onResume();cycles.onStop();old.accept("1");
  check(cycles.web.timersPaused==0);
  cycles.web.respond("1");check(cycles.web.timersPaused==1);
  // CON LA SALIDA EN MARCHA Y LA PANTALLA APAGADA, LA PAGINA SE DUERME.
  // Antes no se preguntaba siquiera: con el servicio activo se volvia sin
  // tocar nada, y el mapa seguia moviendose y bajando teselas para nadie con
  // la pantalla apagada. Ahora se duerme SI la salida la lleva el servicio
  // (respuesta 2); el GPS, la voz y el GPX son suyos.
  TrackingService.ACTIVO=true;
  BackgroundLifecycleTest active=new BackgroundLifecycleTest();
  active.onStop();check(active.web.callback!=null,"con el servicio activo tambien se pregunta");
  active.web.respond("2");
  check(active.web.timersPaused==1&&active.web.paused==1&&active.webRoutes.paused==1,
        "la salida la lleva el servicio: la pagina se duerme");
  check(active.sosStops==1);
  // Pero si la pagina dice que la salida la lleva ella, no se la toca.
  BackgroundLifecycleTest suya=new BackgroundLifecycleTest();
  suya.onStop();suya.web.respond("0");
  check(suya.web.timersPaused==0,"si la salida la lleva la pagina, no se duerme");
  // Y «parada» con el servicio ya activo tampoco vale: algo arranco entre
  // la pregunta y la respuesta.
  BackgroundLifecycleTest tarde2=new BackgroundLifecycleTest();
  tarde2.onStop();tarde2.web.respond("1");
  check(tarde2.web.timersPaused==0,"respuesta vieja con el servicio en marcha");
  TrackingService.ACTIVO=false;
  // Al reves: dice «la lleva el servicio» pero el servicio ya ha parado.
  BackgroundLifecycleTest muerto=new BackgroundLifecycleTest();
  muerto.onStop();muerto.web.respond("2");
  check(muerto.web.timersPaused==0,"sin servicio no se duerme por el 2");
  BackgroundLifecycleTest race=new BackgroundLifecycleTest();
  race.onStop();TrackingService.ACTIVO=true;race.web.respond("1");
  check(race.web.timersPaused==0);TrackingService.ACTIVO=false;
  BackgroundLifecycleTest pending=new BackgroundLifecycleTest();
  pending.accionesGpsPendientes.add("START");pending.onStop();check(pending.web.callback==null);
  BackgroundLifecycleTest permissionRace=new BackgroundLifecycleTest();
  permissionRace.onStop();permissionRace.accionesGpsPendientes.add("NAVIGATE");
  permissionRace.web.respond("1");check(permissionRace.web.timersPaused==0);
  System.out.println("OK: reposo, reanudacion, salida del servicio dormida, permisos y respuestas tardias");
 }
}
"""
with tempfile.TemporaryDirectory(prefix="trabakutik-lifecycle-") as tmp:
    file = pathlib.Path(tmp) / "BackgroundLifecycleTest.java"
    file.write_text(harness)
    subprocess.run(["java", "-m", "jdk.compiler/com.sun.tools.javac.Main", str(file)], check=True)
    subprocess.run(["java", "-cp", tmp, "BackgroundLifecycleTest"], check=True)

# EMPEZAR SIN TODOS LOS PERMISOS (26 dic 2026). La pagina manda NAVIGATE y START seguidas. Android solo admite una
# peticion de permisos a la vez: a la segunda contesta en el acto con una respuesta vacia. La accion pendiente se
# guardaba en una sola variable, START pisaba a NAVIGATE y la salida grababa sin guiar, sin decirlo.
import re
inicio = source.index(" void requestStartupLocation(){")
permisos = source[inicio:source.index(" private static final int SOS_LOCATION_PERMISSION=", inicio)]
inicio = source.index(" @Override public void onRequestPermissionsResult(")
respuesta = source[inicio:source.index(" void saveTrack(){", inicio)]
sueltos = "\n".join(re.search(patron, source, re.M).group(0) for patron in
                    (r"^ void startNavigationService\(\)\{.*$", r"^ void stopNativeRecording\(\)\{.*$"))
harness = """
import java.util.*;
class Manifest{static class permission{static final String ACCESS_FINE_LOCATION="FINA",ACCESS_COARSE_LOCATION="APROX",POST_NOTIFICATIONS="AVISOS";}}
class Build{static class VERSION{static int SDK_INT=34;}}
class PackageManager{static final int PERMISSION_GRANTED=0;}
class SystemClock{static long elapsedRealtime(){return 1;}}
class TrackingService{static boolean ACTIVO=false;}
class Intent{String a;Intent(Object c,Class<?> k){} Intent setAction(String x){a=x;return this;}}
class Toast{static final int LENGTH_LONG=1;static Toast makeText(Object c,String m,int l){return new Toast();}void show(){}}
class Prefs{Prefs edit(){return this;} Prefs putBoolean(String k,boolean v){return this;} void apply(){}}
class Actividad{
 static final int MODE_PRIVATE=0;
 final Set<String> concedidos=new HashSet<>();final List<String> servicio=new ArrayList<>();
 boolean enCurso=false;int codigo,dialogos=0;String[] pide;
 int checkSelfPermission(String p){return concedidos.contains(p)?0:-1;}
 // Como Activity.requestPermissions de AOSP con mHasCurrentPermissionsRequest.
 void requestPermissions(String[] p,int c){
  if(enCurso){onRequestPermissionsResult(c,new String[0],new int[0]);return;}
  enCurso=true;codigo=c;pide=p;dialogos++;
 }
 void contesta(boolean si){enCurso=false;if(si)concedidos.addAll(Arrays.asList(pide));onRequestPermissionsResult(codigo,pide,new int[pide.length]);}
 public void onRequestPermissionsResult(int code,String[] p,int[] r){}
 void startForegroundService(Intent i){servicio.add(i.a);}
 void startService(Intent i){servicio.add(i.a);}
 Prefs getPreferences(int m){return new Prefs();}
}
public class PermisosEmpezarTest extends Actividad{
 static final int SOS_LOCATION_PERMISSION=102;boolean appEnSegundoPlano=false;long sosPendienteDesde=0;void startSosLocation(){}
""" + sueltos + "\n" + permisos + respuesta + """
 static PermisosEmpezarTest con(String... p){PermisosEmpezarTest t=new PermisosEmpezarTest();t.concedidos.addAll(Arrays.asList(p));return t;}
 void empezar(){startNavigationService();startTrack();}
 static void es(PermisosEmpezarTest t,String caso,String... espera){
  if(!t.servicio.equals(Arrays.asList(espera)))throw new AssertionError(caso+": el servicio recibe "+t.servicio+" y no "+Arrays.asList(espera));
 }
 public static void main(String[] z){
  PermisosEmpezarTest t=con("FINA","AVISOS");t.empezar();es(t,"todo concedido","NAVIGATE","START");
  for(boolean si:new boolean[]{true,false}){
   t=con("FINA");t.empezar();t.contesta(si);es(t,"faltan los avisos, y los "+(si?"permite":"deniega"),"NAVIGATE","START");
   if(t.dialogos!=1)throw new AssertionError("un solo dialogo: "+t.dialogos);
  }
  t=con();t.empezar();t.contesta(true);es(t,"ubicacion concedida, avisos por contestar");t.contesta(true);
  es(t,"falta todo y lo permite","NAVIGATE","START");
  t=con();t.empezar();t.contesta(false);es(t,"sin ubicacion no arranca nada");
  t.concedidos.addAll(Arrays.asList("FINA","AVISOS"));t.startTrack();es(t,"lo denegado no queda pendiente para la siguiente","START");
  t=con("FINA");t.startTrack();t.contesta(true);es(t,"grabar sin ruta","START");
  t=con("FINA");t.empezar();t.empezar();t.contesta(true);es(t,"Empezar dos veces no repite ordenes","NAVIGATE","START");
  t=con("FINA");t.empezar();t.stopNativeRecording();t.contesta(true);es(t,"parar antes de contestar cancela la grabacion","NAVIGATE");
  t=con();t.requestStartupLocation();t.contesta(true);t.contesta(true);es(t,"la configuracion inicial no arranca el GPS");
  System.out.println("OK: Empezar sin todos los permisos guia y graba, y lo cancelado no arranca");
 }
}
"""
with tempfile.TemporaryDirectory(prefix="trabakutik-permisos-") as tmp:
    file = pathlib.Path(tmp) / "PermisosEmpezarTest.java"
    file.write_text(harness)
    subprocess.run(["java", "-m", "jdk.compiler/com.sun.tools.javac.Main", str(file)], check=True)
    subprocess.run(["java", "-cp", tmp, "PermisosEmpezarTest"], check=True)
