package com.trabakutik.gps;
import android.Manifest;
import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.location.*;
import android.os.*;
import java.io.*;
import java.text.SimpleDateFormat;
import java.util.*;
import org.json.*;
import android.media.*;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
public class TrackingService extends Service implements LocationListener {
 LocationManager manager;PowerManager.WakeLock gpsWakeLock;LocationListener red=null;File file;boolean entradaAvisada=false;boolean recording=false,navigating=false,active=false,routeReached=false,offRoute=false;int points=0;long lastRecordedTime=0;double lastRecordedLat=Double.NaN,lastRecordedLon=Double.NaN;long farSince=0,lastNotice=0;double velocidadSuave=0;final ArrayList<double[]> route=new ArrayList<>();final ArrayList<double[]> turns=new ArrayList<>();final ArrayList<double[]> turnsReves=new ArrayList<>();boolean hayReves=false;final HashSet<String> warnedTurns=new HashSet<>();String upcomingTurn="";int sentido=1;double alongPrevio=Double.NaN,alongAcum=0;long cercaDesde=0;boolean pausado=false,forzarCorte=false;long ultimoFixGpsElapsed=0;String ultimoEstadoAviso="";boolean sinGpsAvisado=false;final Handler pitidoHandler=new Handler(Looper.getMainLooper());ToneGenerator tonoEnCurso=null;String errorGrabacion="",errorRuta="";TextToSpeech voz=null;boolean vozLista=false;String audioModo="voz";String vozEstado="iniciando";final Handler avisoHandler=new Handler(Looper.getMainLooper());
 final NavigationMetrics metrics=new NavigationMetrics();
 // LA PRO (com.trabakutik.gps.pro) sale de este mismo codigo con -Ppro=true (19 dic 2026). Todo lo que solo hace
 // la Pro va detras de «pro»: con pro=false la publica hace exactamente lo de antes.
 final boolean pro=BuildConfig.PRO;
 MapaRutas mapaDesvio;
 boolean desvioConMapa=false;
 void limpiaDesvio(){if(mapaDesvio!=null)mapaDesvio.limpiaDesvio();desvioConMapa=false;}
 List<NavigationMetrics.Water> waterPoints;
 int metricsRouteKey;
 long lastImportantAudio=Long.MIN_VALUE/2;
 double climbRejoinAlong=Double.NaN;
 int climbRejoinDirection;
 long climbRejoinTime;
 final String channel="trabakutik-grabacion";
 /** Hay un servicio vivo en este proceso. Es estatica a proposito: si Android
  *  mata el proceso, vuelve sola a false, que es lo que hace falta para saber
  *  que una grabacion quedo a medias. */
 public static volatile boolean ACTIVO=false;
 // El fichero que se esta grabando ahora (solo el nombre), para que «Mis
 // rutas» no deje borrarlo. null si no se graba.
 public static volatile String GRABANDO=null;
 /** Cierra un GPX que se quedo sin «</trkseg></trk></gpx>».
  *  beginRecording() escribe la cabecera y el cierre solo se escribe en
  *  endRecording(), asi que si Android mata el proceso mientras se graba
  *  -- que es justo lo que avisan los dialogos de bateria de Samsung-- el
  *  fichero queda abierto. Y saveTrack() lo exportaba copiando bytes tal
  *  cual, de modo que el GPX que se llevaba el usuario no lo abria casi
  *  ningun programa. Los puntos no se pierden: solo falta cerrarlo.
  *  Devuelve true si ha tenido que arreglarlo. */
 public static boolean cierraGpxSiQuedoAbierto(File f){
  if(f==null||!f.isFile()||f.length()==0)return false;
  try(RandomAccessFile raf=new RandomAccessFile(f,"rw")){
   int cola=(int)Math.min(raf.length(),512);
   raf.seek(raf.length()-cola);
   byte[] buf=new byte[cola];raf.readFully(buf);
   String fin=new String(buf,java.nio.charset.StandardCharsets.UTF_8);
   if(fin.contains("</gpx>"))return false;
   // Si el proceso murio a mitad de una linea, esa linea no es XML valido:
   // se corta por el ultimo salto de linea completo. Sin ninguno, no se
   // recorta nada y se cierra tal cual.
   int corte=fin.lastIndexOf('\n');
   long largo=raf.length()-cola+(corte>=0?corte+1:cola);
   raf.setLength(largo);raf.seek(largo);
   raf.write("</trkseg></trk></gpx>\n".getBytes(java.nio.charset.StandardCharsets.UTF_8));
   return true;
  }catch(Exception e){android.util.Log.w("TrabakutikGPS","No se pudo cerrar un GPX a medias",e);return false;}
 }
 /** Cierra todas las grabaciones que quedaron abiertas. Devuelve cuantas. */
 public static int reparaGrabaciones(Context c){
  File[] all=new File(c.getFilesDir(),"grabaciones").listFiles((d,n)->n.endsWith(".gpx"));
  if(all==null)return 0;
  int n=0;for(File f:all)if(cierraGpxSiQuedoAbierto(f))n++;
  return n;
 }
 @Override public void onCreate(){super.onCreate();if(pro)mapaDesvio=MapaRutas.crea(this);frenoSaltos=getSharedPreferences("tracking_live",MODE_PRIVATE).getBoolean("frenoSaltos",true);observacionesCruces=new ObservacionesCruces(this);manager=(LocationManager)getSystemService(LOCATION_SERVICE);audioModo=getSharedPreferences("tracking_live",MODE_PRIVATE).getString("audioModo","voz");arrancaVoz();((NotificationManager)getSystemService(NOTIFICATION_SERVICE)).createNotificationChannel(new NotificationChannel(channel,"Grabación de rutas",NotificationManager.IMPORTANCE_LOW));avisoHandler.postDelayed(refrescaAviso,5000);}
 final Runnable refrescaAviso=new Runnable(){
  @Override public void run(){
   if(!active)return;
   String estado=estadoGps();if(!estado.equals(ultimoEstadoAviso))updateNotice();
   avisaSinGps();
   if(recording&&!pausado)apuntaBateria(false);
   avisoHandler.postDelayed(this,5000);
  }
 };
 // QUEDARSE SIN SATELITES SE DICE EN ALTO. Antes solo cambiaba el texto de la
 // notificacion, y con el movil en el bolsillo no te enterabas de que habias
 // dejado de estar guiado: seguias andando creyendo que la aplicacion te iba
 // a avisar del siguiente cruce. Lo pidio el autor despues de cortar los
 // satelites a proposito y no oir nada.
 //
 // Solo se avisa de una PERDIDA, no del arranque: al encender todavia no hay
 // posicion y decir «sin señal» ahi seria mentira y ademas asustaria. Por eso
 // hace falta haber tenido al menos un punto (ultimoFixGpsElapsed>0). La
 // ubicacion apagada si se dice desde el primer momento: eso no se arregla
 // esperando.
 // Tres casos que salieron en el repaso completo (13 de noviembre de 2026):
 //  - Si ya se habia avisado «sin señal» y DESPUES se apagaba la ubicacion,
 //    no se decia nada: el aviso era un solo si/no. Ahora se recuerda si lo
 //    avisado fue la ubicacion apagada, y pasar a ella se dice.
 //  - Si el GPS no llegaba NUNCA a dar la primera posicion, no se decia en
 //    alto: el aviso pedia haber tenido una. Ahora, pasado SIN_PRIMER_FIX_MS
 //    desde que arranca el GPS, tambien se avisa; y al llegar, «recuperada».
 //  - loadRoute y STOP_NAVIGATION ponian el aviso a cero, asi que si llegaba
 //    el trazado fino estando sin señal se volvia a gritar «sin señal». El
 //    estado de la señal no depende de la ruta: ya no se toca alli.
 static final long SIN_PRIMER_FIX_MS=60000;
 long gpsArrancadoElapsed=0;
 boolean avisadaApagada=false;
 void avisaSinGps(){
  boolean apagada=!ubicacionActivada();
  // Encender la ubicacion no es recuperar la señal: hasta que entra la
  // primera posicion no hay nada recuperado. Sin esto, con la ubicacion
  // apagada al empezar, al encenderla se decia «Señal GPS recuperada» con el
  // GPS todavia buscando satelites, y ya no se volvia a decir al llegar.
  boolean nuncaLlega=gpsArrancadoElapsed>0
    &&SystemClock.elapsedRealtime()-gpsArrancadoElapsed>=SIN_PRIMER_FIX_MS;
  boolean sinGps=apagada||(ultimoFixGpsElapsed>0?!gpsReciente():(sinGpsAvisado||nuncaLlega));
  boolean pasaAApagada=sinGps&&sinGpsAvisado&&apagada&&!avisadaApagada;
  if(sinGps==sinGpsAvisado&&!pasaAApagada)return;
  sinGpsAvisado=sinGps;
  if(!sinGps){avisadaApagada=false;tonoBien();habla("Señal GPS recuperada");return;}
  avisadaApagada=apagada;
  // Dos pitidos lentos: los giros van de uno a tres seguidos y el de fuera
  // de ruta son cuatro rapidos, asi que este no se confunde con ninguno.
  pitidos(2,700);
  habla(apagada?"Atención, la ubicación del teléfono está apagada"
               :"Atención, sin señal GPS");
 }
 // La voz vive AQUI y no en la pagina. La pagina se duerme con la pantalla
 // apagada —es la misma razon por la que los pitidos se mudaron al servicio—
 // y con el movil en el bolsillo la voz no sonaba justo cuando hace falta.
 String avisoRutaPendiente=null;
 void entregaAvisoRutaPendiente(){
  String pendiente=avisoRutaPendiente;avisoRutaPendiente=null;
  if(pendiente!=null&&navigating&&"voz".equals(modoAudio())){protegeAvisoRuta();habla(pendiente);}
 }
 void arrancaVoz(){
  try{
   voz=new TextToSpeech(this,estado->{
    // Antes esto se tragaba el resultado de setLanguage y fallaba en
    // silencio: el autor oia los pitidos y la voz no, sin saber por que.
    // Ahora el motivo se guarda y la pagina lo puede enseñar.
    if(estado!=TextToSpeech.SUCCESS){apuntaVoz("No hay motor de voz instalado");return;}
    try{
     int r=voz.setLanguage(new Locale("es","ES"));
     if(r==TextToSpeech.LANG_MISSING_DATA){apuntaVoz("Falta descargar la voz en castellano");return;}
     if(r==TextToSpeech.LANG_NOT_SUPPORTED){
      int r2=voz.setLanguage(new Locale("es"));
      if(r2==TextToSpeech.LANG_MISSING_DATA||r2==TextToSpeech.LANG_NOT_SUPPORTED){
       apuntaVoz("El motor de voz no tiene castellano");return;}
     }
     AudioAttributes atributos=new AudioAttributes.Builder()
       .setUsage(AudioAttributes.USAGE_ASSISTANCE_NAVIGATION_GUIDANCE)
       .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build();
     voz.setAudioAttributes(atributos);
     preparaFocoVoz(atributos);
     vozLista=true;apuntaVoz("ok");entregaAvisoRutaPendiente();entregaReintento();
    }catch(Exception e){apuntaVoz("No se pudo preparar la voz");}
   });
  }catch(Exception e){apuntaVoz("No hay motor de voz instalado");}
 }
 private AudioManager audioVoz;
 private AudioFocusRequest focoVoz;
 private String fraseConFoco;
 private long serieVoz, generacionVoz;
 private final Runnable limiteFocoVoz=this::sueltaFocoVoz;

 private void preparaFocoVoz(AudioAttributes atributos){
  audioVoz=(AudioManager)getSystemService(AUDIO_SERVICE);
  if(audioVoz==null)return;
  focoVoz=new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK)
    .setAudioAttributes(atributos)
    .setOnAudioFocusChangeListener(cambio->{if(cambio==AudioManager.AUDIOFOCUS_LOSS)sueltaFocoVoz();},avisoHandler).build();
  voz.setOnUtteranceProgressListener(new UtteranceProgressListener(){
   @Override public void onStart(String id){avisoHandler.post(()->iniciaFocoVoz(id));}
   @Override public void onDone(String id){termina(id,false);}
   @Override public void onError(String id){
    termina(id,false);
    avisoHandler.post(()->{
     apuntaDiario("onError de la voz");
     if(id!=null&&id.equals(ultimaFraseId)&&ultimaFraseTexto!=null)guardaReintento(ultimaFraseTexto);
     reiniciaVoz("error al hablar");
    });
   }
   // onStop también se recibe si se vació la cola antes de empezar a hablar.
   @Override public void onStop(String id,boolean interrumpida){termina(id,true);}
   private void termina(String id,boolean parada){
    avisoHandler.post(()->{
     terminaFocoVoz(id);
     // Solo la Pro: una subida cortada por un giro se vuelve a decir. callaYa cambia la generación al
     // silenciar o cerrar el navegador.
     boolean recuperar=pro&&parada&&navigating&&id!=null&&id.startsWith("voz-"+generacionVoz+"-")&&"voz".equals(modoAudio());
     if(pro&&metrics.finishNotice(id,recuperar))apuntaDiario("Subida interrumpida. Se recalculará al quedar libre la voz");
    });
   }
  });
 }

 private String idFraseVoz(){return "voz-"+generacionVoz+"-"+(++serieVoz);}

 private void iniciaFocoVoz(String id){
  // Las pausas entre avisos también emiten callbacks de TextToSpeech.
  if(focoVoz==null||id==null||!id.startsWith("voz-"+generacionVoz+"-"))return;
  if(fraseConFoco==null){
   try{
    if(audioVoz.requestAudioFocus(focoVoz)!=AudioManager.AUDIOFOCUS_REQUEST_GRANTED)return;
   }catch(RuntimeException e){return;}
  }
  fraseConFoco=id;
  avisoHandler.removeCallbacks(limiteFocoVoz);
  avisoHandler.postDelayed(limiteFocoVoz,20000);
 }

 private void terminaFocoVoz(String id){
  if(fraseConFoco!=null&&fraseConFoco.equals(id))sueltaFocoVoz();
 }

 private void sueltaFocoVoz(){
  avisoHandler.removeCallbacks(limiteFocoVoz);
  if(fraseConFoco==null)return;
  fraseConFoco=null;
  try{audioVoz.abandonAudioFocusRequest(focoVoz);}catch(RuntimeException ignored){}
 }
 void apuntaVoz(String motivo){
  vozEstado=motivo;
  try{getSharedPreferences("tracking_live",MODE_PRIVATE).edit().putString("vozEstado",motivo).apply();}
  catch(Exception ignored){}
 }
 // Para que al tocar el boton se oiga algo y no haya que adivinar.
 void pruebaVoz(){
  if(vozLista)habla("Voz activada");
  else apuntaVoz(vozEstado==null||"ok".equals(vozEstado)?"La voz aún se está preparando":vozEstado);
 }
 // DIARIO DE AVISOS (2 de diciembre de 2026). El autor perdio una rotonda en el
 // terreno que en el ordenador siempre avisa: sin saber si el aviso no se
 // decidio o si la voz callo. Ahora cada frase queda apuntada -dicha o no, y
 // por que- y viaja con las marcas ✋ para poder mirarlo despues.
 // La pantalla mantiene sus 40 líneas. El diagnóstico PRO conserva la salida
 // completa en almacenamiento privado hasta la siguiente navegación.
 private File diarioSalida;
 void iniciaDiarioSalida(){
  synchronized(diario){
   diarioSalida=new File(getFilesDir(),"diario-salida.txt");
   try(FileOutputStream inicio=new FileOutputStream(diarioSalida)){
    inicio.write((new Date()+"\n").getBytes(java.nio.charset.StandardCharsets.UTF_8));
   }catch(IOException e){diarioSalida=null;}
  }
 }
 private final ArrayDeque<String> diario=new ArrayDeque<>();
 void apuntaDiario(String linea){
  String t=new SimpleDateFormat("HH:mm:ss",Locale.US).format(new Date())+" "+linea;
  synchronized(diario){
   if(pro&&diarioSalida!=null&&!simulando&&navigating){
    try(FileOutputStream out=new FileOutputStream(diarioSalida,true)){
     out.write((t+"\n").getBytes(java.nio.charset.StandardCharsets.UTF_8));
    }catch(IOException e){diarioSalida=null;}
   }
   diario.addLast(t);
   while(diario.size()>40)diario.removeFirst();
   try{getSharedPreferences("tracking_live",MODE_PRIVATE).edit().putString("diario",android.text.TextUtils.join("\n",diario)).apply();}
   catch(Exception ignored){}
  }
 }
 // Si el motor de voz falla (no arranca, speak() devuelve error, onError) se
 // vuelve a crear y la frase de giro se repite al estar lista, siempre que
 // no hayan pasado mas de 10 s: pasado ese tiempo ya seria un aviso viejo.
 private long vozReinicioMs=0,reintentoHasta=0;
 private String fraseReintento=null,ultimaFraseId=null,ultimaFraseTexto=null;
 void guardaReintento(String texto){fraseReintento=texto;reintentoHasta=SystemClock.elapsedRealtime()+10000;}
 void entregaReintento(){
  String f=fraseReintento;fraseReintento=null;
  if(f!=null&&navigating&&SystemClock.elapsedRealtime()<reintentoHasta){apuntaDiario("repetida tras reiniciar la voz");habla(f);}
 }
 boolean vozFallida(){return voz==null||(!vozLista&&!"iniciando".equals(vozEstado)&&!"ok".equals(vozEstado));}
 void reiniciaVoz(String motivo){
  long ahora=SystemClock.elapsedRealtime();
  if(!ACTIVO||(vozReinicioMs!=0&&ahora-vozReinicioMs<5000))return;
  vozReinicioMs=ahora;
  apuntaDiario("voz reiniciada: "+motivo);
  vozLista=false;vozEstado="iniciando";
  try{if(voz!=null){voz.stop();voz.shutdown();}}catch(Exception ignored){}
  voz=null;
  arrancaVoz();
 }
 boolean habla(String texto){
  if(texto==null)return false;
  if(!"voz".equals(modoAudio())){apuntaDiario("no dicho (modo "+modoAudio()+"): "+texto);return false;}
  // Normalmente manda el aviso nuevo. Tras entrar, salir o volver, el giro
  // se encola: no corta el estado de ruta ni se pierde la indicacion.
  boolean estadoRuta=texto.equals("Ya estás en la ruta")||texto.equals("De nuevo en la ruta")||texto.equals("Atención, fuera del recorrido")||texto.equals("Sigues fuera del recorrido")||texto.endsWith(" está la salida de la ruta")||texto.endsWith(" está la nueva ruta");
  // El primer fix puede llegar antes de que Android prepare la voz.
  // Solo se conserva el ultimo estado: nunca se reproduce una salida vieja.
  if(!vozLista||voz==null){
   apuntaDiario("NO dicho (voz no lista: "+vozEstado+"): "+texto);
   if(estadoRuta)avisoRutaPendiente=texto;else guardaReintento(texto);
   if(vozFallida())reiniciaVoz("no estaba lista");
   return false;
  }
  if(estadoRuta)avisoRutaPendiente=null;
  // El regreso suele llegar mientras se esta diciendo el lado de la entrada.
  boolean trasEntrada=pro&&sentidoFuera&&texto.equals("De nuevo en la ruta")&&ultimaFraseTexto!=null
    &&ultimaFraseTexto.startsWith("Al llegar a la ruta, gira a la ");
  int cola=trasEntrada||(!estadoRuta&&SystemClock.elapsedRealtime()<avisoRutaHasta)?TextToSpeech.QUEUE_ADD:TextToSpeech.QUEUE_FLUSH;
  String id=idFraseVoz();
  int r;
  try{r=voz.speak(texto,cola,null,id);}catch(Exception e){r=TextToSpeech.ERROR;}
  if(r!=TextToSpeech.SUCCESS){
   apuntaDiario("FALLO al hablar (speak="+r+"): "+texto);
   if(estadoRuta)avisoRutaPendiente=texto;else guardaReintento(texto);
   reiniciaVoz("speak devolvio "+r);
   return false;
  }
  ultimaFraseId=id;ultimaFraseTexto=texto;
  apuntaDiario("dicho: "+texto);
  return true;
 }
 void hablaGiro(String instruccion,String siguiente){
  if(!ventanasSim.isEmpty()){
   protegeAvisoRuta();
   habla(instruccion);
   if("voz".equals(modoAudio())&&vozLista)esperaVozSim=SystemClock.elapsedRealtime();
   return;
  }
  boolean dicho=habla(instruccion);
  // La Pro no encola la maniobra siguiente si la primera no se pudo decir.
  if(pro&&!dicho)return;
  if(siguiente.isEmpty()||!"voz".equals(modoAudio())||!vozLista||voz==null)return;
  try{
   int cola=TextToSpeech.QUEUE_ADD;
   if(voz.playSilentUtterance(2500,cola,"pausa-siguiente-giro")==TextToSpeech.SUCCESS)
    voz.speak(siguiente,cola,null,idFraseVoz());
  }catch(Exception ignored){}
 }
 // CALLAR AHORA MISMO, no «a partir de ahora». Antes el modo se miraba solo
 // al empezar a hablar o a pitar, asi que al poner silencio la frase que ya
 // estaba sonando terminaba de decirse y los pitidos de esa tanda seguian
 // saliendo uno detras de otro.
 void callaYa(){
  avisoRutaPendiente=null;
  generacionVoz++;
  sueltaFocoVoz();
  try{if(voz!=null)voz.stop();}catch(Exception ignored){}
  pitidoHandler.removeCallbacksAndMessages(null);
  // Los pitidos pendientes se han quedado sin reloj, asi que el que iba a
  // soltar el tono tampoco va a correr: hay que soltarlo aqui o se queda
  // cogido.
  sueltaTono();
 }
 void sueltaTono(){
  ToneGenerator t=tonoEnCurso;tonoEnCurso=null;
  if(t!=null)try{t.release();}catch(Exception ignored){}
 }
 // --- LO QUE GASTA LA BATERIA, MEDIDO ---
 // El autor pregunto cuanto gasta la aplicacion. A ojo no se contesta: se
 // apunta. Mientras graba, una linea cada cinco minutos en bateria.tsv
 // -minutos, nivel, metros, posiciones, si estaba cargando- y al parar, el
 // resumen de la salida. Primero medir; bajar el gasto pidiendo posiciones
 // mas despacio, despues, y con el numero delante.
 static final long BATERIA_CADA_MS=300000;
 static final long BATERIA_TOPE_FICHERO=100000;
 static final int GASTO_SIN_LEER=999;
 long bateriaDesde=0,bateriaApunte=0;
 int bateriaInicio=-1,bateriaFixes=0,bateriaNivel=-1;
 double bateriaMetros=0;
 boolean bateriaCargando=false;
 String gastoUltimo="";
 // MEDIR ANTES DE TOCAR EL UMBRAL. El 22 de noviembre de 2026 salio la idea
 // -de una habilidad de navegacion de robots- de ensanchar el umbral de
 // fuera de ruta con 3 veces la precision en vez de con precision+7. Se
 // simulo sobre las 75 rutas publicadas del autor, 368 horas por caso: sin
 // sesgo del GPS, la regla de ahora no da NI UN falso aviso y la de 3 sigma
 // solo detecta mas tarde (con 40 m de precision, 152 m en vez de 72, y en
 // 54 de 225 salidas no avisa nunca). Con sesgo, se da la vuelta: la de
 // ahora daria 7 a 10 falsos por hora y la de 3 sigma ninguno.
 //
 // O sea que decide un numero que NO tenemos: cuanto se desvia de verdad el
 // GPS del autor respecto a lo que el mismo declara. El GPX no guarda la
 // precision de cada punto, asi que no se puede sacar de las salidas viejas.
 // Esto lo apunta: por cada salida, que habria hecho cada una de las tres
 // reglas con las posiciones de verdad. No cambia ninguna decision; solo
 // cuenta. Con una caminata suya bajo arbolado, la pregunta se cierra con
 // sus metros y no con un modelo.
 int[] desvioAvisos=new int[3];long[] desvioDesde=new long[3];boolean[] desvioFuera=new boolean[3];
 long desvioLecturas=0,desvioUltima=0;double desvioAccSuma=0,desvioAccMax=0,desvioDmax=0;
 static double umbralDesvio(int regla,double acc){
  return regla==0?Math.max(FUERA_M,acc+7):regla==1?Math.max(FUERA_M,2*acc):Math.max(FUERA_M,3*acc);
 }
 void olvidaDesvio(){
  desvioAvisos=new int[3];desvioDesde=new long[3];desvioFuera=new boolean[3];
  desvioLecturas=0;desvioUltima=0;desvioAccSuma=0;desvioAccMax=0;desvioDmax=0;
 }
 /** Una posicion buena: se apunta y se mira que haria cada regla. */
 void mideDesvio(double d,double acc,long ahora){
  // Un hueco de señal no son cuatro segundos fuera, igual que en checkDeviation.
  if(desvioUltima>0&&(ahora<desvioUltima||ahora-desvioUltima>10000)){
   desvioDesde=new long[3];desvioFuera=new boolean[3];
  }
  desvioUltima=ahora;
  desvioLecturas++;desvioAccSuma+=acc;
  if(acc>desvioAccMax)desvioAccMax=acc;
  if(d>desvioDmax)desvioDmax=d;
  for(int i=0;i<3;i++){
   if(d>umbralDesvio(i,acc)){
    if(desvioDesde[i]==0)desvioDesde[i]=ahora;
    else if(!desvioFuera[i]&&ahora-desvioDesde[i]>=4000){desvioFuera[i]=true;desvioAvisos[i]++;}
   }else{desvioDesde[i]=0;desvioFuera[i]=false;}
  }
 }
 /** Lo que se añade al resumen de la salida. Sin Android, para probarlo. */
 static String textoDesvio(long lecturas,double accSuma,double accMax,double dmax,int[] avisos){
  if(lecturas<60)return "";          // sin ruta o salida de un minuto: no dice nada
  StringBuilder t=new StringBuilder(" · precisión media ");
  t.append(Math.round(accSuma/lecturas)).append(" m (máx ").append(Math.round(accMax))
   .append(") · lo más lejos de la ruta ").append(Math.round(dmax)).append(" m")
   .append(" · desvíos ").append(avisos[0]).append("/").append(avisos[1]).append("/").append(avisos[2])
   .append(" (ahora, ×2, ×3)");
  return t.toString();
 }
 int nivelBateria(){return nivelBateria(this);}
 static int nivelBateria(Context context){
  try{
   BatteryManager bm=(BatteryManager)context.getSystemService(BATTERY_SERVICE);
   if(bm!=null){int n=bm.getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY);if(n>=0&&n<=100)return n;}
  }catch(Exception e){android.util.Log.w("TrabakutikGPS","Sin lectura de bateria",e);}
  return -1;
 }
 boolean cargando(){
  try{BatteryManager bm=(BatteryManager)getSystemService(BATTERY_SERVICE);return bm!=null&&bm.isCharging();}
  catch(Exception e){return false;}
 }
 // EL BAROMETRO, mientras se graba: lo subido y lo bajado de TU salida,
 // tambien fuera de la ruta (AlturaBarometrica). Se pide una lectura por
 // segundo con hasta 10 s de lote, que el chip las junta y gasta casi nada.
 // Sin barometro no pasa nada: la pagina cuenta con el perfil de la ruta.
 final AvisoLlegada llegada=new AvisoLlegada();
 // El tiempo en movimiento de la salida (TiempoEnMarcha), para el panel de abajo.
 final TiempoEnMarcha enMarcha=new TiempoEnMarcha();
 // LA ALTITUD DEL GPS, SOBRE EL NIVEL DEL MAR (17 nov 2026). El autor, a
 // 157 m de la ruta y con satelites: «no me marca la altitud». La ficha la
 // sacaba solo del perfil de la ruta. getAltitude() es sobre el ELIPSOIDE,
 // no sobre el mar: aqui da unos 50 m de mas. Android 14 trae un modelo del
 // geoide sin conexion (AltitudeConverter); la conversion lee ese modelo y
 // puede tardar, asi que va en su propio hilo y la pagina recibe la ultima.
 // En un Android anterior no se da: mejor «—» que 50 m de error.
 final java.util.concurrent.ExecutorService hiloAltura=java.util.concurrent.Executors.newSingleThreadExecutor();
 Object conversorAltura=null;
 // Revision con GPT: la altura sobre el mar, su error, su hora y la
 // ondulacion del geoide (elipsoide menos mar) van JUNTOS en un objeto que no
 // cambia -antes, sueltos, podian mezclar una altura nueva con el error de la
 // anterior-; como mucho UNA conversion en marcha -antes se encolaba una por
 // posicion, sin limite-; y si el conversor falla, o en 30 s no ha dado
 // ninguna, el GPX se graba como antes en vez de quedarse sin alturas.
 static final class Altura{final double mar,ondulacion;final float error;final long tiempo;Altura(double m,double o,float e,long t){mar=m;ondulacion=o;error=e;tiempo=t;}}
 volatile Altura ultimaAltura=null;
 volatile boolean conversorRoto=false;
 // 0 sin decidir, 1 corregido, 2 en bruto: el del GPX de la grabacion en curso.
 final java.util.concurrent.atomic.AtomicInteger modoEle=new java.util.concurrent.atomic.AtomicInteger(0);
 long primerIntentoAltura=0;
 final java.util.concurrent.atomic.AtomicBoolean convirtiendo=new java.util.concurrent.atomic.AtomicBoolean(false);
 // EL <ele> DEL GPX, SOBRE EL NIVEL DEL MAR (17 nov 2026). Antes se escribia
 // getAltitude(), sobre el elipsoide: las grabaciones salian unos 50 m altas
 // (un pico de 800 se veia de 850 en Wikiloc o Strava). La ondulacion cambia
 // unos metros en decenas de km: se resta la de la ultima conversion. Hasta
 // tenerla (el primer segundo), el punto va sin altura antes que con una
 // equivocada. En un Android anterior al 14, o con el conversor roto, como
 // siempre: no hay modelo del geoide y no se inventa una cifra.
 String eleGpx(Location l){
  if(!l.hasAltitude())return "";
  if(Build.VERSION.SDK_INT<34)return String.valueOf(l.getAltitude());
  // EL MODO SE DECIDE UNA VEZ POR GRABACION (revision con GPT, rondas 2 y 3):
  // o todo el GPX corregido o todo en bruto, sin escalones de 50 m. Corregido
  // en cuanto hay una ondulacion (y se sigue usando la ultima aunque fallen
  // las siguientes: cambia unos metros en decenas de km); en bruto si el
  // conversor falla o tarda mas de 30 s antes de dar la primera. Una
  // conversion que llegue despues de decidir «en bruto» ya no lo cambia.
  Altura a=ultimaAltura;
  if(modoEle.get()==0){
   if(a!=null)modoEle.compareAndSet(0,1);
   else if(conversorRoto)modoEle.compareAndSet(0,2);
  }
  int m=modoEle.get();
  if(m==2)return String.valueOf(l.getAltitude());
  if(m==1&&a!=null)return String.format(java.util.Locale.ROOT,"%.1f",l.getAltitude()-a.ondulacion);
  return "";   // aun sin decidir (el primer segundo): sin altura antes que equivocada
 }
 void convierteAltura(Location l){
  if(!l.hasAltitude()||Build.VERSION.SDK_INT<34||(conversorRoto&&ultimaAltura==null))return;
  if(primerIntentoAltura==0)primerIntentoAltura=SystemClock.elapsedRealtime();
  if(ultimaAltura==null&&SystemClock.elapsedRealtime()-primerIntentoAltura>30_000L){conversorRoto=true;return;}
  if(!convirtiendo.compareAndSet(false,true))return;
  final Location copia=new Location(l);
  try{hiloAltura.execute(()->{
   try{
    if(conversorAltura==null)conversorAltura=new android.location.altitude.AltitudeConverter();
    ((android.location.altitude.AltitudeConverter)conversorAltura).addMslAltitudeToLocation(TrackingService.this,copia);
    if(copia.hasMslAltitude()){
     double mar=copia.getMslAltitudeMeters();
     float err=copia.hasMslAltitudeAccuracy()?copia.getMslAltitudeAccuracyMeters():(copia.hasVerticalAccuracy()?copia.getVerticalAccuracyMeters():-1f);
     ultimaAltura=new Altura(mar,copia.getAltitude()-mar,err,copia.getTime());
    }
   }catch(Throwable t){if(ultimaAltura==null)conversorRoto=true;}
   finally{convirtiendo.set(false);}
  });}catch(Exception e){convirtiendo.set(false);}
 }
 final AlturaBarometrica baro=new AlturaBarometrica();
 SensorManager baroSm=null;long baroGuardado=0,baroUltimaHora=0;
 final SensorEventListener oyenteBaro=new SensorEventListener(){
  @Override public void onSensorChanged(SensorEvent e){
   if(e==null||e.values==null||e.values.length<1)return;
   // La hora de la lectura va en el reloj desde el arranque, el mismo que
   // SystemClock.elapsedRealtime(): asi la pausa se compara bien.
   baro.muestra(e.values[0],e.timestamp/1_000_000L);
   baroUltimaHora=System.currentTimeMillis();
   long ahora=SystemClock.elapsedRealtime();
   if(ahora-baroGuardado>=5000){baroGuardado=ahora;guardaBaro();}
  }
  @Override public void onAccuracyChanged(Sensor s,int a){}
 };
 void guardaBaro(){
  try{getSharedPreferences("tracking_live",MODE_PRIVATE).edit()
    .putBoolean("baro",baroSm!=null&&baro.muestras>0)
    .putFloat("baroSube",(float)baro.sube).putFloat("baroBaja",(float)baro.baja)
    // La hora de la ultima lectura: si deja de llegar, la pagina lo marca.
    .putLong("baroT",baroUltimaHora).apply();}
  catch(Exception ignored){}
 }
 void arrancaBaro(){
  paraBaro();
  baro.reinicia();baroGuardado=0;baroUltimaHora=0;
  try{
   SensorManager sm=(SensorManager)getSystemService(SENSOR_SERVICE);
   Sensor s=sm==null?null:sm.getDefaultSensor(Sensor.TYPE_PRESSURE);
   if(s!=null&&sm.registerListener(oyenteBaro,s,1_000_000,10_000_000))baroSm=sm;
  }catch(Exception e){android.util.Log.w("TrabakutikGPS","Sin barometro",e);baroSm=null;}
  guardaBaro();
 }
 void paraBaro(){
  if(baroSm==null)return;
  try{baroSm.unregisterListener(oyenteBaro);}catch(Exception ignored){}
  guardaBaro();
  baroSm=null;
 }
 void arrancaBateria(){
  bateriaDesde=SystemClock.elapsedRealtime();bateriaApunte=0;bateriaFixes=0;bateriaMetros=0;
  bateriaInicio=nivelBateria();bateriaNivel=bateriaInicio;bateriaCargando=cargando();gastoUltimo="";
  olvidaDesvio();
  File f=new File(getFilesDir(),"bateria.tsv");
  // El fichero es un cuaderno, no un registro eterno: si se pasa de 100 kB
  // se tira lo viejo. Son unas 5.000 lineas, muchas salidas.
  if(f.length()>BATERIA_TOPE_FICHERO)f.delete();
  escribeBateria("# "+new SimpleDateFormat("yyyy-MM-dd HH:mm",Locale.ROOT).format(new Date())
    +" empieza con "+bateriaInicio+" %");
  apuntaBateria(true);
 }
 void escribeBateria(String linea){
  try(FileWriter w=new FileWriter(new File(getFilesDir(),"bateria.tsv"),true)){w.write(linea+"\n");}
  catch(Exception e){android.util.Log.w("TrabakutikGPS","No se pudo apuntar la bateria",e);}
 }
 /** Una linea del cuaderno. Con «ya» no espera a que toquen los cinco minutos. */
 void apuntaBateria(boolean ya){
  if(bateriaDesde==0)return;
  long ahora=SystemClock.elapsedRealtime();
  if(!ya&&bateriaApunte>0&&ahora-bateriaApunte<BATERIA_CADA_MS)return;
  bateriaApunte=ahora;
  int nivel=nivelBateria();
  if(nivel>=0)bateriaNivel=nivel;
  if(cargando())bateriaCargando=true;
  escribeBateria((ahora-bateriaDesde)/60000+"\t"+nivel+"\t"+Math.round(bateriaMetros)
    +"\t"+bateriaFixes+"\t"+(bateriaCargando?1:0));
 }
 /** El resumen que lee el autor al parar. Sin Android, para poder probarlo. */
 static String textoGasto(long ms,int gastado,double metros,int fixes,boolean cargando){
  long min=Math.max(0,Math.round(ms/60000.0));
  StringBuilder t=new StringBuilder(min>=60?(min/60)+" h "+(min%60)+" min":min+" min");
  if(metros>=1000)t.append(" · ").append(unDecimal(metros/1000)).append(" km");
  else if(metros>0)t.append(" · ").append(Math.round(metros/10)*10).append(" m");
  if(gastado==GASTO_SIN_LEER)t.append(" · no se pudo leer la batería");
  // Si el nivel ha subido, o el telefono iba al cargador, el numero no mide
  // lo que gasta la aplicacion. Mejor decirlo que dar un gasto falso.
  else if(cargando||gastado<0)t.append(" · ibas cargando, el gasto no vale");
  else {
   t.append(" · ").append(gastado).append(" % de batería");
   // Con poco rato, el % por hora es un invento: a 10 minutos, un solo
   // punto de bateria son 6 %/h o 0 %/h segun cuando lo marque el telefono.
   if(min>=15)t.append(" · ").append(unDecimal(gastado*60.0/min)).append(" % por hora");
  }
  if(fixes>0&&min>0)t.append(" · ").append(Math.round(fixes/(double)min)).append(" posiciones/min");
  return t.toString();
 }
 static String unDecimal(double v){return String.format(Locale.ROOT,"%.1f",v).replace('.',',');}
 // DOS GIROS MUY SEGUIDOS SE DICEN JUNTOS. Si el siguiente esta a menos de
 // seguido(), al decir este se añade «y enseguida a la izquierda»: si no, el
 // segundo llegaba cuando ya estabas en el, o se te pasaba. Lo hace Locus
 // («dos giros a la vez») y lo piden los estudios de navegacion a pie. Lo
 // decidio el autor el 15 de noviembre de 2026.
 //
 // ERAN 30 METROS FIJOS, Y POR ESO SE AMONTONABAN LAS PALABRAS. Mientras no
 // has pasado el primer cruce manda el primero, asi que el segundo no se
 // elige hasta que llevas un quinto del hueco: con 40 m de hueco a 40 km/h
 // eso deja al segundo a 32 m, ya dentro del aviso corto, y se quedaba SIN
 // su frase de voz -solo «gira a la derecha ahora», dos segundos antes-.
 // Simulado con el banco de repeticion: a 11 m/s y 40 m de hueco salian
 // «ahora» del primero y «ahora» del segundo con cuatro segundos entre
 // medias y ni una frase con antelacion para el segundo. El autor: «este
 // cruce deberia haberme dicho gira mano derecha, pero se amontonan los
 // cruces si hay poca distancia».
 // En tiempo: seis segundos de marcha, de 25 a 150 m. Andando son los 25 del
 // suelo, en bici 30 -lo mismo que antes-, a 40 km/h 66 y a 60 km/h 100.
 // LOS AVISOS SE MIDEN DESDE DONDE EMPIEZA LA MANIOBRA, NO DESDE SU PUNTO.
 // El punto de un cruce es donde el track dobla; la maniobra empieza unos
 // metros antes. Con las curvas ya se arreglo el 23 de noviembre de 2026 y
 // con los cruces faltaba: el autor, el 24, «cuando me indica gira ahora me
 // da la sensacion de que llega 3 o 4 segundos mas tarde, me lo indican en
 // plena curva; me gustaria que indicara antes de entrar, cuatro o cinco
 // segundos antes». Y hay otra cosa que no se estaba contando: la FRASE
 // tarda unos dos segundos en decirse y la palabra «ahora» va al final, asi
 // que disparando a dos segundos la palabra cae encima del cruce. Por eso el
 // ultimo aviso sube de 2 a 3 segundos y el segundo pitido de 3 a 5, para
 // que quepa.
 static final double ENTRADA_M=12;
 // LA ENTRADA TAMBIEN ES TIEMPO, NO DOCE METROS SIEMPRE. Doce metros son
 // un segundo en coche y DIEZ SEGUNDOS andando: sumados a los cuatro
 // segundos del «ahora» daban catorce segundos de adelanto a pie. El autor,
 // el 30 de noviembre de 2026: «me da que esta marcando demasiado... gira
 // ahora, cuando se olvide sera el primer aviso a esa distancia; que voy
 // andando». Medido con su propia ruta eibar-elgeta a 1,2 m/s: el primer
 // aviso caia a 34-35 m -veintiocho segundos- y el «ahora» a 19-20 m, que
 // son diecisiete. Dos segundos y cuatro decimas de marcha, con tope en los
 // doce metros de siempre: 2,9 m andando y 12 de 5 m/s (18 km/h) para
 // arriba, asi que en bici y en coche no cambia ni un metro.
 double entrada(double v){return Math.min(ENTRADA_M,v*2.4);}
 static final double SEGUIDO_MIN=25,SEGUIDO_MAX=150;
 double desentenderse(){double v=velocidadSuave>0?velocidadSuave:1.2;return Math.min(1200,Math.max(120,v*60));}
 double seguido(){double v=velocidadSuave>0?velocidadSuave:1.2;return Math.min(SEGUIDO_MAX,Math.max(SEGUIDO_MIN,v*6));}
 // Cual es el giro que va pegado a este, o -1. Hace falta el numero y no
 // solo la frase: al decir «y enseguida a la derecha» ese giro YA esta
 // anunciado, y su propia frase de voz sobra.
 int seguidoDe(ArrayList<double[]> turns,int actual){
  if(actual<0||actual>=turns.size())return -1;
  double aqui=metrics.distance[(int)turns.get(actual)[0]];
  int sig=-1;double mejor=Double.POSITIVE_INFINITY;
  for(int k=0;k<turns.size();k++){
   if(k==actual)continue;
   int i=(int)turns.get(k)[0];if(i<0||i>=metrics.distance.length)continue;
   if(i==indiceEntrada)continue;
   double hasta=(metrics.distance[i]-aqui)*sentido;
   if(hasta>0.5&&hasta<mejor){mejor=hasta;sig=k;}
  }
  return sig<0||mejor>seguido()?-1:sig;
 }
 String giroSeguido(ArrayList<double[]> turns,int actual,boolean usaReves){
  if(pro)return giroSeguidoPro(turns,actual,usaReves);
  if(actual>=0&&actual<turns.size()&&turns.get(actual).length>2&&turns.get(actual)[2]==5)return "";
  int sig=seguidoDe(turns,actual);
  if(sig<0||(turns.get(sig).length>2&&turns.get(sig)[2]==5))return "";
  int d=(int)turns.get(sig)[1],lado=usaReves?d:d*sentido;
  if(lado==0)return "";
  return " y enseguida a la "+(lado<0?"izquierda":"derecha");
 }
 // Solo la Pro: tras una rotonda se encadena el giro siguiente, y antes de una rotonda se adelanta su salida.
 String giroSeguidoPro(ArrayList<double[]> turns,int actual,boolean usaReves){
  int sig=seguidoDe(turns,actual);
  if(sig<0)return "";
  double[] giro=turns.get(sig);
  if(giro.length>2&&giro[2]==5){
   // La salida numerada solo es válida en el sentido de la lista.
   int salida=giro.length>3&&(usaReves||sentido>0)?(int)giro[3]:0;
   if(salida<1||salida>=ORDINALES.length)return "";
   return " y enseguida, en la rotonda, toma la "+ORDINALES[salida]+" salida";
  }
  int d=(int)giro[1],lado=usaReves?d:d*sentido;
  if(lado==0)return "";
  return " y enseguida a la "+(lado<0?"izquierda":"derecha");
 }
 String siguienteManiobra(ArrayList<double[]> turns,int actual,boolean usaReves,double along){
  double origen=metrics.distance[(int)turns.get(actual)[0]];
  double distancia=Double.POSITIVE_INFINITY;
  int tipoSiguiente=0;
  for(double[] giro:turns){
   int tipo=giro.length<3?1:(int)giro[2];
   if(tipo==5&&giro.length>4&&giro[4]==1&&(giro[3]==0||(sentido<0&&!usaReves)))continue;
   if((int)giro[0]==indiceEntrada)continue;
   double progreso=metrics.distance[(int)giro[0]];
   if((progreso-origen)*sentido<=0.5)continue;
   double quedan=(progreso-along)*sentido;
   if(quedan>0.5&&quedan<distancia){distancia=quedan;tipoSiguiente=tipo;}
  }
  // «SIGUIENTE CRUCE A X METROS» SOLO CUANDO DE VERDAD PUEDES DESENTENDERTE.
  // Va pegado al «... ahora» del cruce que estas tomando, asi que cada vez
  // que suena son dos frases seguidas. Cronometrado el 24 de noviembre de
  // 2026 sobre una ruta del autor de 37,9 km: de 181 frases, 53 llegaban a
  // menos de DOS SEGUNDOS de la anterior, y casi todas eran esta. Un tercio
  // de todo lo que habla el navegador, para contar algo que se va a avisar
  // solo. El autor lleva dias diciendolo: «se amontonan las palabras».
  //
  // Para que valga la pena interrumpir, lo que viene tiene que estar lo
  // bastante lejos como para dejar de estar pendiente: un minuto de marcha,
  // entre 120 m andando y 1,2 km. Y nunca por debajo de avisoVoz(), que es
  // lo que se anuncia solo. Andando 120 m, en bici 300, a 40 km/h 660 y a
  // 60 km/h un kilometro.
  if(!Double.isFinite(distancia)
     ||distancia<=Math.max(Math.max(seguido(),avisoVoz()),desentenderse()))return "";
  String maniobra=tipoSiguiente==5?"Siguiente rotonda":tipoSiguiente==0||tipoSiguiente==3?"Siguiente curva":"Siguiente cruce";
  long metros=Math.max(1,Math.round(distancia/10)*10);
  if(metros<1000)return maniobra+" a "+metros+(metros==1?" metro":" metros");
  double km=Math.round(metros/100.0)/10.0;
  String cantidad=km==Math.floor(km)?Long.toString((long)km):Double.toString(km).replace('.',',');
  return maniobra+" a "+cantidad+(km==1?" kilómetro":" kilómetros");
 }
 static final String[] ORDINALES={"","primera","segunda","tercera","cuarta","quinta","sexta","séptima","octava"};
 // EL SUJETO DICE QUIEN GIRA (30 de noviembre de 2026). «Gira a la izquierda»
 // es que giras TU: hay un cruce y hay donde equivocarse. «El camino gira a la
 // izquierda» es que gira el camino y no hay nada que elegir. Es lo que hacen
 // los navegadores de coche -«la carretera gira a la derecha»- y lo entiende
 // cualquiera sin pensarlo, porque lo dice la gramatica y no una palabra
 // tecnica. Lo pidio el autor: «palabras que suenen mas a navegacion, pero que
 // se entiendan igual de bien».
 // Y con eso, tres frases cambian y las demas se quedan:
 //  - sin cruce, la curva: «El camino gira a la X» en vez de «Sigue por este
 //    camino, que curva a la X». Medido: 2,0 s en vez de 2,9.
 //  - con cruce y otra rama de frente (tipo 6): «sigue el camino a la X».
 //    Antes sonaba EXACTAMENTE IGUAL que la anterior, y no son lo mismo: aqui
 //    hay otro camino que sigue recto y el tuyo es el que dobla.
 //  - el cruce pierde el «en el cruce», que ya no hace falta para
 //    distinguirlo: la curva se identifica sola por su propia frase. El texto
 //    ESCRITO ya lo habia quitado -ver textoDeGiro en 09-navegacion.js, «la
 //    palabra cruce ya no se dice, que en una curva con una entrada al lado
 //    confundia»-; esto termina lo mismo en la voz.
 // Por que no al reves, «En el cruce, gira a la izquierda»: medido, el lado se
 // oiria 0,7 s MAS TARDE (a los 2,0 s en vez de a los 1,3). Lo que importa es
 // cuando oyes «izquierda», no donde acaba la frase. Quitando la cola se gana
 // sin retrasarlo: 1,8 s en total en vez de 2,5, y el lado a los mismos 1,3.
 String fraseGiro(int lado,int tipo,String fase,double ahead,int salida){
  // Lo que pidio el autor fue que le avisaran de los CRUCES, asi que la voz
  // dice si es un cruce o una curva. Y «cambio de sentido» en un sendero
  // suena a «date la vuelta», que no es lo que pasa en una herradura.
  // tipo: 0 curva de herradura, 1 cruce, 2 cruce donde hay que seguir por un
  // lado sin apenas girar. El 2 lo manda la pagina desde noviembre de 2026,
  // cuando los cruces pasaron a traer los rumbos de sus ramas: ahi el giro
  // son pocos grados y decir «cruce a la derecha» enganaria, porque lo que
  // hay que hacer es no seguir la via que se va por el otro lado.
  // tipo 3 y 4: curva de herradura con su lado, suelta o en un cruce. Antes
  // una herradura llegaba sin lado y en un cruce se decia «cruce, da la
  // vuelta»: en plena revuelta de carretera suena a volver atras. Lo conto el
  // autor: «me decia una vuelta en plena curva».
  // tipo 6: SIGUE LA MISMA VIA, que tuerce en un cruce; «salida» trae la
  // clase de via (1 carretera, 2 calle, 3 camino).
  // tipo 5: ROTONDA. La pagina la cuenta como un solo cruce (lo que importa
  // es por donde entras y por donde sales) y aqui se dice como lo pidio el
  // autor el 15 de noviembre de 2026: «sal a la derecha». Cruzarla recto no
  // llega nunca: ahi no se dice nada. Va antes que la herradura, que tambien
  // es «tipo>=3».
  if(tipo==5){
   // Con el numero de la salida, «toma la segunda salida» (lo pidio el autor
   // el 16 de noviembre de 2026: la segunda, yendo recto, no se decia).
   String r=salida>=1&&salida<ORDINALES.length?"en la rotonda, toma la "+ORDINALES[salida]+" salida"
    :lado==0?"en la rotonda, da la vuelta":"en la rotonda, sal a la "+(lado<0?"izquierda":"derecha");
   if("3".equals(fase))return Character.toUpperCase(r.charAt(0))+r.substring(1)+" ahora";
   return "En "+Math.max(5,(int)(Math.round(ahead/10.0)*10))+" metros, "+r;
  }
  if(tipo==7)return "3".equals(fase)?"Sigue de frente":"En "+Math.max(5,Math.round(ahead/10)*10)+" metros, sigue de frente";
  if(tipo==6&&lado!=0){
   String h="sigue el camino a la "+(lado<0?"izquierda":"derecha");
   if("3".equals(fase))return Character.toUpperCase(h.charAt(0))+h.substring(1);
   return "En "+Math.max(5,(int)(Math.round(ahead/10.0)*10))+" metros, "+h;
  }
  if((tipo==3||tipo==4)&&lado!=0){
   String h="curva de herradura a la "+(lado<0?"izquierda":"derecha");
   if("3".equals(fase))return Character.toUpperCase(h.charAt(0))+h.substring(1)+" ahora";
   return "En "+Math.max(5,(int)(Math.round(ahead/10.0)*10))+" metros, "+h;
  }
  // Sin lado, desde noviembre de 2026, solo llega una IDA Y VUELTA por el
  // mismo camino: ahi si hay que dar la vuelta.
  boolean esCruce=tipo!=0;
  String hacia=tipo==2
   // «SIGUE RECTO POR LA DERECHA» y no «sigue por la derecha»: el autor lo
   // oyo 45 m antes de una carretera que salia a la derecha (hacia Mallabia) y
   // se podia entender como «gira ahi». Con «recto» queda claro que no hay
   // giro, solo coger el ramal de ese lado. Lo propuso el 16 nov 2026.
   // Sin «recto» si la tuya no es la mas recta (salida==1): el autor, con una
   // carretera recta a la derecha que no era la suya, «lo de recto sobra».
   ?(salida==2?"desvíate ligeramente a la "+(lado<0?"izquierda":"derecha")
    :salida==3?"mantente a la "+(lado<0?"izquierda":"derecha")
    :salida==1?(lado<0?"sigue por la izquierda":"sigue por la derecha")
    :(lado<0?"sigue recto por la izquierda":"sigue recto por la derecha"))
   :lado==0
   ?"da la vuelta"
   :esCruce?(lado<0?"gira a la izquierda":"gira a la derecha")
           :(lado<0?"curva cerrada a la izquierda":"curva cerrada a la derecha");
  if("3".equals(fase))return Character.toUpperCase(hacia.charAt(0))+hacia.substring(1)+" ahora";
  // La distancia de VERDAD, no el umbral: decia «en 200 metros» estando a 170.
  return "En "+Math.max(5,(int)(Math.round(ahead/10.0)*10))+" metros, "+hacia;
 }
 // Sin numero de salida: lo de siempre.
 String fraseGiro(int lado,int tipo,String fase,double ahead){return fraseGiro(lado,tipo,fase,ahead,0);}
 // La frase unica de un aviso (en la pública, solo para el tipo 7): «Continúa por este camino» ahora, «En 40 metros, continúa por este camino» antes.
 String fraseUnica(double[] giro,String fase,double ahead){
  String f=(pro||(giro.length>2&&giro[2]==7))?frasesDeGiro.get(giro):null;
  if(f==null||f.isEmpty())return null;
  if("3".equals(fase))return Character.toUpperCase(f.charAt(0))+f.substring(1);
  return "En "+Math.max(5,(int)(Math.round(ahead/10.0)*10))+" metros, "+Character.toLowerCase(f.charAt(0))+f.substring(1);
 }
 boolean ubicacionActivada(){
  try{return manager.isProviderEnabled(LocationManager.GPS_PROVIDER)||manager.isProviderEnabled(LocationManager.NETWORK_PROVIDER);}
  catch(Exception ignored){return false;}
 }
 boolean gpsReciente(){return ultimoFixGpsElapsed>0&&SystemClock.elapsedRealtime()-ultimoFixGpsElapsed<25000;}
 String estadoGps(){
  // Un fallo guardando va el primero: es el unico que te hace perder la
  // salida entera, y antes no se decia en ninguna parte.
  // Cada aviso, solo mientras tenga sentido: sin esto, un fallo al grabar
  // seguia en pantalla despues de parar, y el de la ruta salia aunque
  // estuvieras solo grabando sin navegar.
  if(recording&&!errorGrabacion.isEmpty())return errorGrabacion;
  if(navigating&&!errorRuta.isEmpty())return errorRuta;
  if(!ubicacionActivada())return "Activa la ubicación del teléfono";
  if(!gpsReciente())return "Esperando señal GPS";
  if(offRoute&&mapaDesvio!=null){
   String pista=mapaDesvio.avisoDesvio();
   if(!pista.isEmpty())return "FUERA DE RUTA · "+pista;
  }
  if(offRoute)return "FUERA DE RUTA · vuelve a la línea azul";
  if(!upcomingTurn.isEmpty())return upcomingTurn;
  return route.size()>1?"Siguiendo ruta · GPS activo":points+" puntos registrados · GPS activo";
 }
 @Override public IBinder onBind(Intent i){return null;}
 Notification notification(){
 Intent openIntent=new Intent(this,MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP|Intent.FLAG_ACTIVITY_CLEAR_TOP);
 PendingIntent open=PendingIntent.getActivity(this,2,openIntent,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
 Intent intent=new Intent(this,TrackingService.class).setAction("STOP");PendingIntent stop=PendingIntent.getService(this,1,intent,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
 String estado=estadoGps();ultimoEstadoAviso=estado;
 return new Notification.Builder(this,channel).setSmallIcon(android.R.drawable.ic_menu_mylocation).setContentIntent(open).setContentTitle(recording?(pausado?"Trabakutik GPS · grabación en pausa":"Trabakutik GPS grabando"):navigating?"Trabakutik GPS navegando":pro?"Trabakutik":"Trabakutik GPS").setContentText(estado).setOngoing(true).addAction(android.R.drawable.ic_media_pause,"Parar",stop).build();}
 @Override public int onStartCommand(Intent i,int flags,int id){
  String action=i==null?null:i.getAction();
  if(action==null){finish();return START_NOT_STICKY;}
  if("STOP".equals(action)){finish();return START_NOT_STICKY;}
  if("STOP_NAVIGATION".equals(action)){
   paraSimulacion();
   acercarAlTrack=false;
   limpiaDesvio();navigating=false;avisoRutaPendiente=null;entradaAvisada=false;routeReached=false;offRoute=false;farSince=0;cercaDesde=0;ultimoDesvio=0;fueraDesde=0;recordado=false;olvidaSentido();
   turns.clear();curvas.clear();curvasReves.clear();warnedTurns.clear();upcomingTurn="";route.clear();
   publicaEstado();
   if(!recording){finish();return START_NOT_STICKY;}
   updateNotice();return START_NOT_STICKY;
  }
  // La pausa detiene SOLO anotar puntos. El GPS, los giros y el fuera de
  // ruta siguen: lo que se para es la grabacion, no la orientacion.
  if("AUDIO".equals(action)){
   String m=i.getStringExtra("modo");
   if("voz".equals(m)||"pitidos".equals(m)||"silencio".equals(m)){
    audioModo=m;
    getSharedPreferences("tracking_live",MODE_PRIVATE).edit().putString("audioModo",m).apply();
    if(!"voz".equals(m))callaYa();
    if("voz".equals(m)&&i.getBooleanExtra("probar",false))pruebaVoz();
   }
   return START_NOT_STICKY;
  }
  if("SIMULA".equals(action)){arrancaSimulacion(i.getFloatExtra("kmh",18f),i.getDoubleExtra("desde",0),i.getBooleanExtra("reves",false));return START_NOT_STICKY;}
  if("SIMULA_GIROS".equals(action)){arrancaSimulacion(i.getFloatExtra("kmh",18f),0,i.getBooleanExtra("reves",false),true,i.getIntExtra("indice",-1));return START_NOT_STICKY;}
  if("PARA_SIMULA".equals(action)){paraSimulacion();return START_NOT_STICKY;}
  if("PAUSE".equals(action)){pausado=true;enMarcha.pausa();baro.pausa(SystemClock.elapsedRealtime());metrics.pausePace();if(active)updateNotice();return START_NOT_STICKY;}
  if("RESUME".equals(action)){
   filtroGrabacion.reinicia();
   pausado=false;forzarCorte=true;    // que el descanso no salga como una recta
   baro.sigue(SystemClock.elapsedRealtime()); // lo medido en pausa no cuenta
   if(active)updateNotice();return START_NOT_STICKY;
  }
  if("STOP_RECORD".equals(action)){
   pausado=false;forzarCorte=false;
   endRecording();
   if(!navigating){finish();return START_NOT_STICKY;}
   updateNotice();return START_NOT_STICKY;
  }
  if("TURNS".equals(action)){loadTurns();publicaEstado();if(active)updateNotice();return START_NOT_STICKY;}
  // +1 si vas como la ruta esta grabada, -1 si la haces al reves. AHORA LO
  // DECIDE EL SERVICIO, en decideSentido; esto es solo lo que opina la
  // pagina, que viene bien cuando estas mirando el movil -decide con la
  // primera posicion, sin esperar los 30 m- y no estorba cuando no: las dos
  // cuentas son la misma y salen igual. Ponerlo por aqui no reinicia el
  // avance a proposito: si la pagina se equivoca, el servicio la corrige.
  if("SENTIDO".equals(action)){
   if(ventanasSim.isEmpty())ponSentido(i.getIntExtra("sentido",1)<0?-1:1);
   if(active)updateNotice();
   return START_NOT_STICKY;
  }
  if("ROUTE".equals(action)){
   acercarAlTrack=i.getBooleanExtra("acercarAlTrack",false);
   if(!ventanasSim.isEmpty()&&getSharedPreferences("ruta_activa",MODE_PRIVATE).getInt("clave",0)==metricsRouteKey)
    return START_NOT_STICKY;
   // Ruta nueva: el sentido de la anterior no vale. Sin esto, el servicio se
   // quedaba con el «al reves» de la ruta de antes y cantaba izquierda por
   // derecha en la nueva. Solo se reiniciaba al PARAR la navegacion.
   if(!conservaRutaPro()){olvidaSentido();loadRoute();}
   loadTurns();
   if(route.size()<2)navigating=false;
   publicaEstado();
   if(!navigating&&!recording){finish();return START_NOT_STICKY;}
   if(active)updateNotice();
   return START_NOT_STICKY;
  }
  if("NAVIGATE".equals(action)){
   boolean misma=active&&conservaRutaPro();
   if(pro&&!navigating)iniciaDiarioSalida();
   navigating=true;
   if(!active)start(false);
   else{if(misma)loadTurns();else loadRoute();updateNotice();}
   publicaEstado();
  }else if("START".equals(action)){
   // Grabar con el simulacro puesto grabaria un recorrido inventado: simulando,
   // las posiciones reales no entran. Se para antes de nada (2 dic 2026).
   paraSimulacion();
   if(!active)start(true);
   else if(!recording){try{beginRecording();}catch(IOException ex){android.util.Log.e("TrabakutikGPS","No se pudo empezar grabacion",ex);}}
  }
  return START_NOT_STICKY;
 }

 void start(boolean withRecording){
  if(checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION)!=PackageManager.PERMISSION_GRANTED){stopSelf();return;}
  try {
   loadRoute();active=true;ACTIVO=true;
   startForeground(12,notification());
   PowerManager pm=(PowerManager)getSystemService(POWER_SERVICE);
   gpsWakeLock=pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK,"TrabakutikGPS:Location");
   // Con tope. Un acquire() sin plazo que no llegue a soltarse —porque el
   // proceso muera antes de finish()— deja el movil sin dormir hasta que lo
   // reinicies. Doce horas pasan cualquier salida y siguen siendo un techo.
   gpsWakeLock.acquire(12L*60*60*1000L);
   if(withRecording)beginRecording();
   // Antes: 1500 ms Y 2 m de desplazamiento. El filtro de 2 m era el que
  // mandaba andando -2 m a 4 km/h son 1,7 s, y cuesta arriba 2,5- y parado
  // no llegaba NINGUNA posicion. Lo pregunto el autor: «por que no graba
  // cada segundo?». Ahora una por segundo y sin filtro de distancia; lo que
  // se GUARDA se filtra mas abajo, al escribir.
  manager.requestLocationUpdates(LocationManager.GPS_PROVIDER,1000,0,this,Looper.getMainLooper());
  gpsArrancadoElapsed=SystemClock.elapsedRealtime();
   pideRed();
  }catch(Exception ex){finish();}
 }
 /** La red —antenas y wifi— solo esta para no quedarse a ciegas mientras el
  *  GPS engancha los satelites, que bajo arboles o metido en un valle tarda
  *  lo suyo. En cuanto entra el primer punto del GPS deja de hacer falta: en
  *  el monte no afina nada y mantiene la busqueda de wifi y de cobertura
  *  encendida toda la salida. Lleva oyente propio porque removeUpdates quita
  *  de golpe todo lo de un oyente, y el GPS tiene que seguir.
  */
 void pideRed(){
  if(red!=null)return;
  red=new LocationListener(){
   @Override public void onLocationChanged(Location l){TrackingService.this.onLocationChanged(l);}
   @Override public void onStatusChanged(String p,int s,Bundle extras){}
   @Override public void onProviderEnabled(String p){updateNotice();}
   @Override public void onProviderDisabled(String p){updateNotice();}
  };
  // Sin permiso, requestLocationUpdates lanza SecurityException. Antes se
  // tragaba la excepcion con «red» ya asignada, asi que esta funcion no
  // volvia a intentarlo nunca: la posicion por red se quedaba muerta para
  // siempre aunque luego concedieras el permiso.
  if(checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION)!=PackageManager.PERMISSION_GRANTED
    && checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION)!=PackageManager.PERMISSION_GRANTED){
   android.util.Log.w("TrabakutikGPS","Sin permiso para la ubicación por red");
   red=null;
   return;
  }
  try{manager.requestLocationUpdates(LocationManager.NETWORK_PROVIDER,2000,5,red,Looper.getMainLooper());}
  catch(SecurityException ex){
   android.util.Log.w("TrabakutikGPS","Permiso de ubicación revocado al registrar red",ex);
   red=null;
  }catch(IllegalArgumentException ex){
   android.util.Log.w("TrabakutikGPS","Proveedor de ubicación por red no disponible",ex);
   red=null;
  }
 }
 void sueltaRed(){
  if(red==null)return;
  try{manager.removeUpdates(red);}catch(Exception ignored){}
  red=null;
 }
 final FiltroDeriva reposoPro=new FiltroDeriva();
 final FiltroDeriva filtroGrabacion=new FiltroDeriva();
 void beginRecording() throws IOException {
  File dir=new File(getFilesDir(),"grabaciones");dir.mkdirs();
  String name=new SimpleDateFormat("yyyyMMdd-HHmmss",Locale.ROOT).format(new Date());
  // Dos grabaciones en el mismo segundo iban al mismo fichero y la segunda
  // borraba la primera. Como OsmAnd y OpenTracks: si ya existe, _2, _3...
  file=new File(dir,"trabakutik-"+name+".gpx");
  for(int n=2;file.exists();n++)file=new File(dir,"trabakutik-"+name+"_"+n+".gpx");
  GRABANDO=file.getName();
  errorGrabacion="";
  try(FileWriter w=new FileWriter(file)){w.write("<?xml version=\"1.0\" encoding=\"UTF-8\"?><gpx version=\"1.1\" creator=\"Trabakutik Android\" xmlns=\"http://www.topografix.com/GPX/1/1\"><trk><name>Grabacion</name><trkseg>\n");}
  filtroGrabacion.reinicia();
  lastRecordedTime=0;lastRecordedLat=Double.NaN;lastRecordedLon=Double.NaN;points=0;
  try(FileOutputStream reset=new FileOutputStream(new File(getFilesDir(),"trazado-vivo.tsv"),false)){}
  recording=true;enMarcha.reinicia();modoEle.set(0);getSharedPreferences("tracking_live",MODE_PRIVATE).edit().putBoolean("recording",true).putLong("tiempoMov",0).remove("gasto").apply();
  arrancaBateria();
  arrancaBaro();
  updateNotice();
 }
 boolean acercarAlTrack=false;
 // Un refresco de cruces puede reenviar el mismo trazado. Conservar también
 // el sentido, las subidas ya dichas y el único reintento por interrupción.
 String rutaLeida;
 boolean conservaRutaPro(){
  if(!pro||!navigating||simulando||route.size()<2||rutaLeida==null)return false;
  File archivo=new File(getFilesDir(),"ruta-activa.json");
  long n=archivo.length();
  if(n<=0||n>2000000)return false;
  try(java.io.DataInputStream in=new java.io.DataInputStream(new FileInputStream(archivo))){
   byte[] b=new byte[(int)n];in.readFully(b);
   return in.read()==-1&&rutaLeida.equals(new String(b,java.nio.charset.StandardCharsets.UTF_8));
  }catch(IOException e){return false;}
 }
 void loadRoute(){
  limpiaDesvio();
  rutaLeida=null;
  if(!ventanasSim.isEmpty())paraSimulacion();
  entradaAvisada=false;
  climbRejoinAlong=Double.NaN;
  inicioCurva=Double.NaN;
  avisoRutaPendiente=null;route.clear();routeReached=false;offRoute=false;farSince=0;cercaDesde=0;ultimoDesvio=0;fueraDesde=0;recordado=false;errorRuta="";llegada.reinicia();
  metrics.configure(route,Collections.emptyList());
  metricsRouteKey=0;
  getSharedPreferences("tracking_live",MODE_PRIVATE).edit().remove("metrics").apply();
  File f=new File(getFilesDir(),"ruta-activa.json");
  if(!f.exists()){loadTurns();return;}
  // Los dos topes de antes -2 MB de fichero y 15.000 puntos- recortaban la
  // ruta sin decir nada: te ibas al monte navegando media ruta y creyendo
  // que la llevabas entera. Mejor no navegar que navegar a medias.
  if(f.length()>2000000){
   android.util.Log.e("TrabakutikGPS","Ruta de "+f.length()+" bytes, por encima del limite");
   errorRuta="Ruta demasiado grande para navegar";loadTurns();return;
  }
  try {
   byte[] raw=new byte[(int)f.length()];
   try(FileInputStream in=new FileInputStream(f)){int n=0,k;while(n<raw.length&&(k=in.read(raw,n,raw.length-n))>0)n+=k;}
   String routeJson=new String(raw,java.nio.charset.StandardCharsets.UTF_8);
   if(pro)rutaLeida=routeJson;
   JSONArray pts=new JSONArray(routeJson);
   metricsRouteKey=routeJson.hashCode();
   if(pts.length()>15000)throw new IllegalArgumentException("Ruta con mas de 15000 puntos");
   for(int i=0;i<pts.length();i++){
    JSONArray p=pts.optJSONArray(i);if(p==null||p.length()<2)continue;
    double lat=p.optDouble(0,Double.NaN),lon=p.optDouble(1,Double.NaN);
    if(Double.isFinite(lat)&&Double.isFinite(lon)&&Math.abs(lat)<=90&&Math.abs(lon)<=180)
     route.add(new double[]{lat,lon,p.optDouble(2,Double.NaN)});
   }
  }catch(Exception ex){
   route.clear();
   android.util.Log.e("TrabakutikGPS","Ruta ilegible o incompleta",ex);
   errorRuta="No se pudo leer la ruta para navegar";
  }
  if(route.size()>1)metrics.configure(route,waterPoints());
  loadTurns();
 }
 List<NavigationMetrics.Water> waterPoints(){
  if(waterPoints!=null)return waterPoints;
  waterPoints=new ArrayList<>();
  // Catálogo de Trabakutik.com (Rutas-Mallabia, data/fuentes.json).
  try(InputStream input=getAssets().open("fuentes-gps.json");
      ByteArrayOutputStream bytes=new ByteArrayOutputStream()){
   byte[] buffer=new byte[4096];int read;
   while((read=input.read(buffer))!=-1)bytes.write(buffer,0,read);
   JSONArray rows=new JSONArray(new String(bytes.toByteArray(),java.nio.charset.StandardCharsets.UTF_8));
   for(int i=0;i<rows.length();i++){
    JSONArray point=rows.getJSONArray(i);
    waterPoints.add(new NavigationMetrics.Water(point.getString(1),point.getDouble(2),point.getDouble(3),point.getBoolean(4)));
   }
  }catch(IOException|JSONException e){android.util.Log.w("TrabakutikGPS","No se pudieron cargar las fuentes",e);}
  return waterPoints;
 }
 /** Tope de giros por ruta. Lo usa tambien el puente (setJunctions). */
 static final int GIROS_MAX=2000,GIROS_MAX_BYTES=200000;
 /** Lo que el puente escribe en giros-activos.json: la lista tal cual si
  *  cabe, y si no una vacia. Nunca «nada», que dejaba la de la ruta anterior. */
 static String girosQueCaben(String json,int cuantos){
  return cuantos<=GIROS_MAX&&json.length()<=GIROS_MAX_BYTES?json:"[]";
 }
 final ConfirmaRamal confirmaRamal=new ConfirmaRamal();
 private ObservacionesCruces observacionesCruces;
 private final ConfirmaRamal confirmaObservacion=new ConfirmaRamal();
 private final Map<ConfirmaRamal.Cruce,JSONObject> crucesObservables=new IdentityHashMap<>();
 private final Map<ConfirmaRamal.Cruce,Long> ultimasObservaciones=new IdentityHashMap<>();

 // Solo la Pro: el anillo de cada rotonda conocida (ver ToleranciaRotonda).
 final Map<double[],double[]> anillosDeGiro=new IdentityHashMap<>();
 final Map<double[],String> hitosDeGiro=new IdentityHashMap<>();
 // «Continúa por este camino» (tipo 7 en ambas versiones): la frase UNICA de un aviso, sin lado. La manda la pagina con «fr».
 final Map<double[],String> frasesDeGiro=new IdentityHashMap<>();
 final Map<Integer,ConfirmaRamal.Cruce> ramalesIda=new LinkedHashMap<>(),ramalesVuelta=new LinkedHashMap<>();
 ConfirmaRamal.Cruce cruceProximo(double along){
  Map<Integer,ConfirmaRamal.Cruce> candidatos=sentido>0?ramalesIda:ramalesVuelta;
  ConfirmaRamal.Cruce mejor=null;
  double distancia=21;
  for(ConfirmaRamal.Cruce c:candidatos.values()){
   double quedan=(c.km()-along)*sentido;
   if(quedan>=0&&quedan<distancia){distancia=quedan;mejor=c;}
  }
  return mejor;
 }
 void cargaRamales(JSONObject giro,int indice,ArrayList<double[]> lista){
  JSONArray datos=giro.optJSONArray("br");
  if(datos==null||datos.length()<3||datos.length()>12||indice>=metrics.distance.length)return;
  double[][] puntos=new double[datos.length()][2];
  for(int i=0;i<datos.length();i++){
   JSONArray punto=datos.optJSONArray(i);if(punto==null)return;
   double lat=punto.optDouble(0,Double.NaN),lon=punto.optDouble(1,Double.NaN);
   if(!Double.isFinite(lat)||Math.abs(lat)>90||!Double.isFinite(lon)||Math.abs(lon)>180)return;
   if(i>0&&NavigationMetrics.meters(puntos[0][0],puntos[0][1],lat,lon)>60)return;
   puntos[i][0]=lat;puntos[i][1]=lon;
  }
  ConfirmaRamal.Cruce cruce=new ConfirmaRamal.Cruce(metrics.distance[indice],puntos);
  (lista==turns?ramalesIda:ramalesVuelta).put(indice,cruce);
  JSONArray entrada=giro.optJSONArray("be");
  if(observacionesCruces==null||entrada==null||entrada.length()!=2)return;
  double lat=entrada.optDouble(0,Double.NaN),lon=entrada.optDouble(1,Double.NaN);
  if(!Double.isFinite(lat)||Math.abs(lat)>90||!Double.isFinite(lon)||Math.abs(lon)>180
     ||NavigationMetrics.meters(puntos[0][0],puntos[0][1],lat,lon)>60)return;
  try{
   int dir=giro.optInt("dir"),tipo=giro.optInt("t");
   JSONObject maniobra=new JSONObject().put("direction",dir<0?"izquierda":dir>0?"derecha":"")
    .put("cruce",tipo!=0).put("mantente",tipo==2).put("rotonda",giro.optInt("ro")==1)
    .put("deFrente",giro.optInt("df")==1);
   crucesObservables.put(cruce,new JSONObject().put("entrada",entrada).put("ramales",datos).put("maniobra",maniobra));
  }catch(JSONException ignored){}
 }
 // DESVIO CON VUELTA (solo en la APK de aprendizaje y con el aprendizaje activo): te sales, avanzas
 // unos metros y vuelves por donde dejaste la ruta. Es el unico fuera de ruta que cuenta como fallo
 // del navegador -salir y seguir es queriendo-; ver DesvioConVuelta. Se guarda en la cola de
 // ObservacionesCruces y la pagina lo pasa a la lista de marcas como «falto un aviso» automatica.
 private final DesvioConVuelta desvio=new DesvioConVuelta();
 private void notaDesvio(Location l,NavigationMetrics.Projection p,boolean wasOff){
  if(observacionesCruces==null)return;
  boolean simulada=simulando||(android.os.Build.VERSION.SDK_INT>=31?l.isMock():l.isFromMockProvider());
  if(!observacionesCruces.activo()||simulada||!LocationManager.GPS_PROVIDER.equals(l.getProvider())){desvio.olvida();return;}
  long ahora=l.getElapsedRealtimeNanos()/1_000_000L;
  boolean sobreRuta=!p.ambiguous()&&p.distance()<=FUERA_M&&l.getAccuracy()<=35;
  if(offRoute){
   if(!wasOff)desvio.sale(ahora);
   desvio.fuera(ahora,l.hasSpeed()?l.getSpeed():Double.NaN,p.distance(),l.getAccuracy());
  }else if(wasOff){
   DesvioConVuelta.Vuelta v=desvio.vuelve(sobreRuta?p.along():Double.NaN,sentido,ahora);
   if(v!=null)guardaDesvio(l,v);
  }else if(sobreRuta)desvio.enRuta(p.along(),sentido,ahora);
 }
 private void guardaDesvio(Location l,DesvioConVuelta.Vuelta v){
  int n=Math.min(route.size(),metrics.distance.length);
  if(n<2)return;
  int a=0,b=n-1;
  while(a<b){int m=(a+b)>>>1;if(metrics.distance[m]<v.along)a=m+1;else b=m;}
  double[] punto=route.get(a);
  // El aviso que habia donde saliste (el mas cercano a 40 m), para saber si falto o confundio.
  ArrayList<double[]> lista=v.sentido<0&&hayReves?turnsReves:turns;
  double[] cerca=null;double dCerca=Double.MAX_VALUE;
  for(double[] giro:lista){
   int i=(int)giro[0];
   if(i<0||i>=metrics.distance.length)continue;
   double d=(metrics.distance[i]-v.along)*v.sentido;
   if(Math.abs(d)<=40&&Math.abs(d)<Math.abs(dCerca)){cerca=giro;dCerca=d;}
  }
  SharedPreferences rutaActiva=getSharedPreferences("ruta_activa",MODE_PRIVATE);
  String nombre=rutaActiva.getInt("clave",0)==metricsRouteKey?rutaActiva.getString("nombre",""):"";
  try{
   JSONObject e=new JSONObject().put("tipo","desvio").put("ruta",nombre)
    .put("km",Math.round(v.along)/1000.0).put("sentido",v.sentido)
    .put("segundos",Math.round(v.ms/1000.0)).put("lejos",Math.round(v.lejos))
    .put("lat",Math.round(punto[0]*1e5)/1e5).put("lon",Math.round(punto[1]*1e5)/1e5)
    .put("t",l.getTime());
   if(cerca!=null)e.put("aviso",new JSONObject().put("lado",cerca[1]<0?"izquierda":"derecha").put("d",Math.round(dCerca)));
   observacionesCruces.guardaDesvio(e);
  }catch(JSONException ignored){}
 }
 private void observaCruceConfirmado(Location l,ConfirmaRamal.Cruce candidato){
  if(observacionesCruces==null)return;
  boolean simulada=simulando||(android.os.Build.VERSION.SDK_INT>=31?l.isMock():l.isFromMockProvider());
  if(!observacionesCruces.activo()||simulada||!LocationManager.GPS_PROVIDER.equals(l.getProvider())
     ||!l.hasAccuracy()||l.getAccuracy()<=0||l.getAccuracy()>12){
   confirmaObservacion.reinicia();
   return;
  }
  int ramal=confirmaObservacion.muestra(candidato,sentido,l.getLatitude(),l.getLongitude(),
   l.getAccuracy(),l.getElapsedRealtimeNanos()/1_000_000L);
  if(ramal==0)return;
  ConfirmaRamal.Cruce cruce=confirmaObservacion.cruceConfirmado();
  JSONObject datos=crucesObservables.get(cruce);
  if(datos==null)return;
  long ahora=l.getTime(),anterior=ultimasObservaciones.getOrDefault(cruce,0L);
  if(ahora<=0||(anterior>0&&ahora-anterior<120_000))return;
  if(observacionesCruces.guarda(datos,ramal,sentido,l.getAccuracy(),ahora))ultimasObservaciones.put(cruce,ahora);
 }

 void loadTurns(){
  confirmaRamal.reinicia();confirmaObservacion.reinicia();ramalesIda.clear();ramalesVuelta.clear();hitosDeGiro.clear();frasesDeGiro.clear();anillosDeGiro.clear();crucesObservables.clear();ultimasObservaciones.clear();
  turns.clear();turnsReves.clear();curvas.clear();curvasReves.clear();warnedTurns.clear();upcomingTurn="";
  leeGiros(new File(getFilesDir(),"giros-activos.json"),turns);
  // Los calculados al reves (la pagina nueva los manda aparte): yendo al
  // reves se usan estos, ya con su lado, en vez de darle la vuelta a los de
  // la ida. En un cruce darle la vuelta al lado no vale: al reves llegas por
  // otra rama.
  File reves=new File(getFilesDir(),"giros-reves.json");
  // Que el fichero este, aunque sea vacio, es que se calcularon: al reves
  // puede no hacer falta ningun aviso, y entonces no se usan los de la ida.
  hayReves=reves.exists();
  leeGiros(reves,turnsReves);
 }
 void leeGiros(File f,ArrayList<double[]> turns){
  if(!f.exists())return;
  try{
   byte[] raw=new byte[(int)Math.min(f.length(),GIROS_MAX_BYTES)];
   try(FileInputStream in=new FileInputStream(f)){int n=0,k;while(n<raw.length&&(k=in.read(raw,n,raw.length-n))>0)n+=k;}
   JSONArray list=new JSONArray(new String(raw,java.nio.charset.StandardCharsets.UTF_8));
   for(int i=0;i<list.length()&&i<GIROS_MAX;i++){
    JSONObject p=list.optJSONObject(i);if(p==null)continue;
    int at=p.optInt("i",-1),direction=p.optInt("dir",0);
    // "t": 1 si es un CRUCE de verdad -nodo de OpenStreetMap con tres ramas o
    // mas-, 0 si es una curva de herradura y 2 si es un cruce en el que hay
    // que seguir por un lado sin apenas girar. No se dicen igual. Un APK
    // viejo guardaba ficheros sin "t"; por defecto cruce, que es el caso
    // normal. Un valor que no conozcamos se trata como cruce, nunca se tira
    // el giro: perder el matiz es barato, perder el aviso no.
    int tipo=p.optInt("t",1);
    if(tipo<0||tipo>2)tipo=1;
    // «h»:1, curva de herradura con su lado (la pagina desde noviembre de
    // 2026): se guarda como tipo 3 si es suelta y 4 si cae en un cruce.
    if(p.optInt("h",0)==1)tipo=tipo==0?3:4;
    // «ro»:1, rotonda (la pagina desde el 15 de noviembre de 2026): tipo 5.
    // Una APK anterior no lo conoce y dice «cruce a la derecha», el lado bueno.
    if(p.optInt("ro",0)==1)tipo=5;
    // «rs»: el NUMERO DE LA SALIDA de la rotonda (la pagina desde el 16 de
    // noviembre de 2026). Va en la cuarta casilla del giro; 0 = sin numero.
    int salida=tipo==5?p.optInt("rs",0):0;
    if(salida<0||salida>8)salida=0;
    // «sg»: SIGUE LA MISMA VIA, que tuerce en un cruce (la pagina desde el 17
    // de noviembre de 2026): tipo 6, y en la casilla de la salida la via:
    // 1 carretera, 2 calle, 3 camino. «Sigue la carretera a la izquierda».
    int sg=p.optInt("sg",0);
    if((tipo==1||tipo==2)&&sg>=1&&sg<=3){tipo=6;salida=sg;}
    // «nr»:1 en una horquilla (tipo 2): la tuya no es la mas recta, y se dice
    // «sigue por la izquierda», sin «recto» (18 nov 2026). Va en la casilla de
    // la salida, que en el tipo 2 no se usaba.
    if(tipo==2){
     int matiz=p.optInt("mr",0);
     if(matiz==1||matiz==2)salida=matiz+1;
     else if(p.optInt("nr",0)==1)salida=1;
    }
    if(tipo==1&&direction==0&&p.optInt("df",0)==1)tipo=7;
    // «rr»:1, esa rotonda se cruza recto (solo llega con numero).
    int recta=tipo==5&&p.optInt("rr",0)==1?1:0;
    // at>=1 y no >=0: checkTurns recorre la ruta desde i=1 y solo avanza por
    // la lista cuando el giro cae en ese punto, asi que un giro en el 0 no se
    // pasaria nunca y bloquearia TODOS los de detras. La pagina no genera
    // ninguno ahi (un giro necesita un punto antes), pero un fichero raro no
    // puede dejar la ruta muda.
    // «cs»:1, CURVA SOLA, sin ningun camino al lado (27 dic 2026). La Pro no la mezcla con los cruces: va a su lista
    // y solo se dice si hay que frenar (checkCurvas). La publica no mira «cs» y sigue como siempre.
    if(pro&&p.optInt("cs",0)==1&&direction!=0&&(tipo==0||tipo==3)){
     if(at>=1&&at<route.size()&&direction>=-1&&direction<=1)
      (turns==turnsReves?curvasReves:curvas).add(new double[]{at,direction,tipo});
     continue;
    }
    if(at>=1&&at<route.size()&&direction>=-1&&direction<=1){
     cargaRamales(p,at,turns);
     boolean curvaNueva=tipo==0&&direction!=0&&p.optInt("cn",0)==1;
     turns.add(curvaNueva?new double[]{at,direction,tipo,salida,recta,1}
                         :new double[]{at,direction,tipo,salida,recta});
     JSONArray anillo=pro?p.optJSONArray("ra"):null;
     if(tipo==5&&anillo!=null&&anillo.length()==3){
      double la=anillo.optDouble(0,Double.NaN),lo=anillo.optDouble(1,Double.NaN),r=anillo.optDouble(2,Double.NaN);
      if(ToleranciaRotonda.valido(la,lo,r)&&NavigationMetrics.meters(route.get(at)[0],route.get(at)[1],la,lo)<=r+30)
       anillosDeGiro.put(turns.get(turns.size()-1),new double[]{la,lo,r});
     }
     String hito=p.optString("ht","").trim();
     if(!hito.isEmpty())hitosDeGiro.put(turns.get(turns.size()-1),hito.substring(0,Math.min(45,hito.length())));
     String frase=(pro||tipo==7)?p.optString("fr","").trim():"";
     if(!frase.isEmpty())frasesDeGiro.put(turns.get(turns.size()-1),frase.substring(0,Math.min(60,frase.length())));
    }
   }
   // Ordenados por el punto de la ruta al que pertenecen. El recorrido de
   // avisos va de i=1 hacia arriba y solo avanza mientras el giro que toca
   // caiga en ese mismo punto, asi que un giro con indice menor que el que
   // ya se ha pasado NO SE AVISA NUNCA. Los que calcula la pagina llegan en
   // orden, pero los de una ruta importada no tienen por que.
   java.util.Collections.sort(turns,(a,b)->Double.compare(a[0],b[0]));
  }catch(Exception e){android.util.Log.w("TrabakutikGPS","Giros no disponibles",e);}
 }
 // La velocidad cruda del GPS pega saltos y los avisos se calculan con ella:
 // un pico estando parado adelantaria el primero noventa metros sin motivo.
 void actualizaVelocidad(Location l){
  if(!l.hasSpeed())return;
  double v=Math.min(l.getSpeed(),20);
  velocidadSuave=velocidadSuave>0?velocidadSuave*0.7+v*0.3:v;
 }
 // Los avisos van por TIEMPO y no por metros: a 30 km/h cincuenta metros son
 // seis segundos y andando son cuarenta y cinco. 9 s el primero y 3 s el
 // segundo, con suelo (25 y 8 m, para andar).
 //
 // LOS TECHOS SE PUSIERON ANDANDO Y RECORTABAN EL TIEMPO EN CUANTO SE CORRE.
 // Estaban en 90, 30, 200 y 12 m, y a partir de 22 km/h empezaban a morder:
 // a 40 km/h el «... ahora» esta escrito para dos segundos y los 12 m lo
 // dejaban en 1,1 s, y bajando en bici a 60 km/h en 0,7 s, o sea encima del
 // cruce. Lo noto el autor el 23 de noviembre de 2026: «los avisos van
 // lentos, bastante tarde; los giros y las curvas van lentos, un poco
 // tarde», y luego dijo con que velocidades va (coche a 35-40, bici cuesta
 // abajo hasta 60). La velocidad YA esta tapada en actualizaVelocidad con
 // Math.min(l.getSpeed(),20), asi que el techo de cada aviso es su tiempo a
 // esos 20 m/s y no hay dos guardias para lo mismo: 180, 60, 360 y 40 m.
 // Por debajo de 22 km/h no cambia ni un metro: andando y en bici normal,
 // manda el suelo o el tiempo, igual que antes.
 double avisoLargo(){double v=velocidadSuave>0?velocidadSuave:1.2;return Math.min(180,Math.max(12,entrada(v)+v*9));}
 // La voz necesita MUCHO mas sitio que un pitido. Un pitido informa al
 // instante; una frase tarda dos o tres segundos en decirse, y para cuando
 // acaba ya estas en el cruce. El autor lo vio: «estaba diciendo que girara
 // dentro de 25 metros cuando ya estaba girando». 25 m a 10 km/h son nueve
 // segundos. Asi que la voz avisa aparte y antes: 18 segundos de margen, con
 // 60 m de suelo para ir despacio y 200 de techo para no avisar desde lejos.
 // El suelo estaba en 60 m, pensado para la bici. Andando a 4 km/h eso son
 // 54 segundos de antelacion: oyes «en 60 metros gira» y sigues andando casi
 // un minuto. El autor va ANDANDO, no en bici. Con 35 m quedan 32 s andando y
 // de 12 km/h para arriba no cambia nada, porque ahi manda ya el v*18.
 // Y 35 m andando seguian siendo veintinueve segundos. LOS SUELOS ERAN LOS
 // QUE APLASTABAN LA ESCALERA A PIE: 35/34/28/20 m a 1,2 m/s dejaban los
 // cuatro avisos entre 29 y 17 segundos, a seis metros unos de otros, y el
 // «ahora» diecisiete segundos antes del giro. Bajados a 20/12/8/5 la
 // escalera vuelve a ser la de siempre: 20/11/8/6 segundos andando, y de 18
 // km/h para arriba manda el tiempo, no el suelo, asi que no cambia nada.
 double avisoVoz(){double v=velocidadSuave>0?velocidadSuave:1.2;return Math.min(360,Math.max(20,entrada(v)+v*18));}
 double avisoCorto(){double v=velocidadSuave>0?velocidadSuave:1.2;return Math.min(130,Math.max(8,entrada(v)+v*6));}
 // «… AHORA» UN POCO ANTES DEL CRUCE, NO ENCIMA. Sonaba al llegar a 0 m, y a
 // eso se suman el retraso del GPS (1-2 s) y lo que tarda en arrancar la voz:
 // en bici a 20 km/h caia 5-10 m pasado el cruce. Es la queja de un hilo
 // entero del foro de Suunto sobre rutas de Komoot («the vibration is inside
 // but mostly after the turns»). Lo pidio el autor el 15 de noviembre de 2026.
 // Dos segundos de marcha, entre 4 y 12 m, y siempre por debajo del aviso
 // corto para que este no se quede sin sitio.
 double avisoYa(){double v=velocidadSuave>0?velocidadSuave:1.2;return Math.min(avisoCorto()-Math.max(3,v*2),Math.min(90,Math.max(5,entrada(v)+v*4)));}
 // LA CURVA SE AVISABA A DIEZ METROS FIJOS, QUE ES DENTRO DE LA CURVA. El
 // punto de una curva es donde mas se dobla el track, y se mide con 12 m a
 // cada lado: la ENTRADA cae 12 m antes de ese punto, asi que avisar a 10 m
 // del punto es avisar 2 m DENTRO. Y diez metros no miran la velocidad: en
 // bici cuesta abajo a 60 km/h son seis decimas de segundo. El autor, el 23
 // de noviembre de 2026: «tiene que avisar con antelacion, cuando estoy
 // entrando o antes de entrar en la curva, no cuando estoy en la mitad; en la
 // mitad ya se yo que tengo que girar, lo veo». Pidio cinco segundos, y dijo
 // con que velocidades va: coche a 35-40 km/h y bici cuesta abajo hasta 60.
 // Son los 12 m de la entrada mas cinco segundos de marcha: 18 m andando, 37
 // en bici a 18 km/h, 67 a 40 km/h y 95 bajando a 60.
 double avisoCurva(){double v=velocidadSuave>0?velocidadSuave:1.2;return Math.min(120,Math.max(8,entrada(v)+v*5));}
 // Cual de los giros de la ventana es «el tuyo». Manda el que tienes
 // DELANTE y mas cerca; uno ya pasado solo gana si lo acabas de cruzar,
 // que es para lo que existe el suelo negativo de la ventana: que no se
 // pierda el pitido del propio cruce cuando el GPS da un salto de 17 m.
 // Penalizar los metros de atras por cuatro deja las dos cosas: a -5 m
 // gana al que viene a +75, y a -30 ya no le gana al que viene a +70.
 static double coste(double ahead){return ahead>=0?ahead:-ahead*4;}
 // EL CORTE ESTABA EN 22 m Y DEJABA AL AUTOR SIN AVISOS. Este mismo fichero,
 // unas lineas mas abajo, tiene medido que bajo arbolado 25-35 m de precision
 // es lo normal y que con el movil en el bolsillo son 20-45: o sea que con el
 // corte en 22 casi ninguna lectura pasaba, y los giros no se cantaban justo
 // donde mas falta hacen, con la pantalla apagada y el cielo tapado.
 //
 // Es el MISMO fallo que ya se arreglo en el aviso de fuera de ruta -donde
 // estaba medido que avisaba el 0,0% de las veces bajo arbolado, y lo conto
 // el autor: «al salirme de la ruta no me ha pitado ni me ha hablado»-. Alli
 // se subio a 60 y aqui se quedo en 22.
 //
 // 60 m es el mismo corte de cordura que usa checkDeviation y el mismo que
 // usa la pagina para esto. Por encima de eso la posicion es basura. Con 40 m
 // de error el «ahora» puede llegar unos metros antes o despues; callarse del
 // todo es peor.
 double inicioCurva=Double.NaN,maximoCurva=Double.NaN;
 long ultimoFixCurva=0;
 boolean confirmaMarchaCurva(double along,boolean fiable){
  if(!fiable){inicioCurva=Double.NaN;return false;}
  long ahora=SystemClock.elapsedRealtime();
  double avance=along*sentido;
  if(!Double.isFinite(inicioCurva)||ahora-ultimoFixCurva>5000||avance<maximoCurva-12||avance>maximoCurva+40){
   inicioCurva=maximoCurva=avance;
  }
  maximoCurva=Math.max(maximoCurva,avance);
  ultimoFixCurva=ahora;
  return maximoCurva-inicioCurva>=12;
 }
 // LAS CURVAS, SOLO SI HAY QUE FRENAR (solo la Pro, 27 dic 2026). Ver CurvaBici. Van en su lista y EL CRUCE MANDA:
 // no se dicen mientras suena un giro ni si el siguiente va a sonar antes de que acabe la frase, y si el giro cae en la
 // misma curva ya la anuncia el. Si al quedar libre la voz ya es tarde, se callan.
 final ArrayList<double[]> curvas=new ArrayList<>(),curvasReves=new ArrayList<>();
 long ultimaVozCurva=-10000;
 static final double FRASE_CURVA_S=3.5;
 static final double MISMA_CURVA_M=30;
 void checkCurvas(Location l,NavigationMetrics.Projection position,boolean giroHablado){
  if(!pro||!navigating||route.size()<2||!ventanasSim.isEmpty())return;
  long ahora=SystemClock.elapsedRealtime();
  if(giroHablado)ultimaVozCurva=ahora;
  if(offRoute||position.ambiguous()||position.distance()>25||!l.hasAccuracy())return;
  double along=position.along(),v=velocidadSuave;
  if(!confirmaMarchaCurva(along,l.getAccuracy()>0&&l.getAccuracy()<=35)||ahora-ultimaVozCurva<FRASE_CURVA_S*1000)return;
  boolean usaReves=sentido<0&&hayReves;
  ArrayList<double[]> lista=usaReves?curvasReves:curvas,cruces=usaReves?turnsReves:turns;
  int cual=-1;double cerca=Double.POSITIVE_INFINITY;
  for(int k=0;k<lista.size();k++){
   int i=(int)lista.get(k)[0];
   if(i<0||i>=metrics.distance.length)continue;
   double falta=(metrics.distance[i]-along)*sentido;
   if(i==indiceEntrada||falta<=0||falta>=cerca||falta>v*20||warnedTurns.contains("curva"+(usaReves?"r":"")+k))continue;
   double[] forma=CurvaBici.mide(route,metrics.distance,i);
   if(CurvaBici.avisa(v,forma[0],forma[1],falta)){cual=k;cerca=falta;}
  }
  if(cual<0)return;
  for(int k=0;k<cruces.size();k++){
   double[] g=cruces.get(k);
   int i=(int)g[0],tipo=(int)g[2];
   if(i<0||i>=metrics.distance.length)continue;
   double falta=(metrics.distance[i]-along)*sentido;
   if(i==indiceEntrada||falta<-MISMA_CURVA_M)continue;
   if(Math.abs(falta-cerca)<=MISMA_CURVA_M&&tipo!=2&&tipo!=7){warnedTurns.add("curva"+(usaReves?"r":"")+cual);return;}
   if(falta<=0)continue;
   String clave=(usaReves?"r":"")+k;
   double suena=warnedTurns.contains(clave+":3")?Double.NaN:warnedTurns.contains(clave+":v")?avisoYa():avisoVoz();
   if(falta-suena<=v*FRASE_CURVA_S)return;
  }
  warnedTurns.add("curva"+(usaReves?"r":"")+cual);
  ultimaVozCurva=ahora;
  double[] c=lista.get(cual);
  int lado=usaReves?(int)c[1]:(int)c[1]*sentido;
  pitidos(1,300,ToneGenerator.TONE_PROP_BEEP,100);
  // Si la voz falla no se repite al volver: diez segundos despues ya no es esa curva.
  if(!habla("Cuidado, curva "+(c[2]==3?"de herradura ":"")+"a la "+(lado<0?"izquierda":"derecha")))fraseReintento=null;
 }
 void checkTurns(Location l,NavigationMetrics.Projection position){
  // Yendo al reves, la lista calculada al reves si la hay (lado ya bueno).
  boolean usaReves=sentido<0&&hayReves;
  ArrayList<double[]> turns=usaReves?turnsReves:this.turns;
  if(!navigating||route.size()<2||turns.isEmpty()||!l.hasAccuracy()||l.getAccuracy()>60)return;
  if(offRoute||position.ambiguous()||position.distance()>25){
   inicioCurva=Double.NaN;
   if(!upcomingTurn.isEmpty()){upcomingTurn="";updateNotice();}
   return;
  }
  double along=position.along();
  boolean curvaConfirmada=confirmaMarchaCurva(along,l.getAccuracy()>0&&l.getAccuracy()<=35&&position.distance()<=25);
  double d1=avisoLargo(),d2=avisoCorto(),dv=avisoVoz(),dYa=avisoYa();
  // Haciendo la ruta al reves «along» decrece: sin el signo, los avisos
  // apuntaban a los cruces que ya habias pasado.
  String next="";
  int k=0,mejor=-1;double mejorAhead=0;
  for(int i=1;i<route.size();i++){
   double progress=metrics.distance[i];
   while(k<turns.size()&&(int)turns.get(k)[0]==i){
    double ahead=(progress-along)*sentido;
    // El suelo va con la velocidad, como el techo. Con los -7 m fijos de
    // antes el pitido del propio cruce se perdia: este GPS da una posicion
    // cada 1,5 s, 17 m de salto a 40 km/h, y la ventana de 7 m no la pisaba
    // ninguna lectura. Simulado con 10 arranques distintos: 5 de 10 a
    // 30 km/h, 5 de 10 a 40 y 3 de 10 a 50. Con -(d2+8), 10 de 10 siempre.
    double[] candidato=turns.get(k);
    boolean curvaNueva=candidato.length>5&&candidato[5]==1;
    if(i!=indiceEntrada&&(!curvaNueva||(curvaConfirmada&&ahead>=-dYa))&&ahead>=-(d2+8)&&ahead<=Math.max(d1,dv)+8
       &&(mejor<0||coste(ahead)<coste(mejorAhead))){
     mejor=k;mejorAhead=ahead;
    }
    k++;
   }
  }
  // El sentido inicial es provisional. Una frase ligada a una entrada
  // concreta no se invierte al girar el móvil. Esperar avance fiable en
  // ese sentido, también si la otra lista da una orden en el mismo punto.
  // El simulador por giros ya fija el sentido de cada ventana.
  if(mejor>=0&&pro&&!curvaConfirmada&&ventanasSim.isEmpty()&&!frasesDeGiro.isEmpty()){
   int indice=(int)turns.get(mejor)[0];
   for(double[] conFrase:frasesDeGiro.keySet()){
    if((int)conFrase[0]==indice){mejor=-1;break;}
   }
  }
  // UN SOLO giro por posicion. Anunciando todos los que caian en la
  // ventana, dos cruces seguidos sonaban pisados -«izquierda» y
  // «derecha» de una tirada- y no habia forma de saber cual era cual.
  // Se queda el que esta a unos 15 m, que es el que tienes delante.
  if(mejor>=0){
     double ahead=mejorAhead;
     double[] giro=turns.get(mejor);
     int d=(int)giro[1];
     int tipo=giro.length<3?1:(int)giro[2];
     boolean herradura=tipo==3||tipo==4;
     boolean esCruce=tipo==1||tipo==2||tipo==4||tipo==6||tipo==7;
     // Al reves, lo que se grabo como derecha es izquierda... salvo con la
     // lista calculada al reves, que ya trae el lado de quien va al reves.
     int lado=usaReves?d:d*sentido;
     String instruction=lado<0?"Izquierda":lado>0?"Derecha":esCruce?"Da la vuelta":"Herradura";
     if(tipo==7)instruction=frasesDeGiro.getOrDefault(giro,"Sigue de frente");
     if(!esCruce&&lado!=0)instruction="Curva "+(lado<0?"izqda.":"dcha.");
     if(tipo==2&&lado!=0){
      int matiz=(usaReves||sentido>0)&&giro.length>3?(int)giro[3]:0;
      instruction=(matiz==2?"Desvíate ligeramente a la ":matiz==3?"Mantente a la ":"Sigue ")+(lado<0?"izqda.":"dcha.");
     }

     if(herradura&&lado!=0)instruction="Herradura "+(lado<0?"izqda.":"dcha.");
     // El numero de la salida vale en el sentido en que se calculo: con la
     // lista de ida dada la vuelta (sin la de vuelta) no, y no se dice.
     int salida=tipo==5&&giro.length>3&&(usaReves||sentido>0)?(int)giro[3]:0;
     // En el tipo 6 esa casilla es la clase de via, y en el 2 si lleva «recto»;
     // las dos valen en los dos sentidos.
     if(tipo==6||tipo==2)salida=giro.length>3?(int)giro[3]:(tipo==6?3:0);
     if(tipo==2&&salida>1&&sentido<0&&!usaReves)salida=salida==2?1:0;
     // La rotonda era tipo>=3 y salia «Herradura dcha.» en la notificacion.
     if(tipo==5)instruction=salida>=1&&salida<ORDINALES.length?"Rotonda, "+salida+".ª salida"
      :lado==0?"Rotonda, da la vuelta":"Rotonda "+(lado<0?"izqda.":"dcha.");
     next=instruction+" en "+Math.max(0,Math.round(ahead/5)*5)+" m";
     // La voz puede adelantarse al primer pitido. El aviso intermedio se omite.
     boolean curvaNueva=giro.length>5&&giro[5]==1;
     String fase=curvaNueva?null:ahead<=dYa?"3":!ventanasSim.isEmpty()||ahead<=d2?null:ahead<=d1?"1"
       :ahead<=dv?"v":null;
     // Una rotonda que se cruza RECTO solo se avisa con su numero. Yendo al
     // reves con la lista de ida el numero no vale, y sin el diria «sal a la
     // izquierda» en una recta: entonces, nada (revision con GPT).
     boolean rectaSinNumero=tipo==5&&salida==0&&giro.length>4&&giro[4]==1;
     if(curvaNueva&&ahead<=avisoCurva()&&warnedTurns.add((usaReves?"r":"")+mejor+":curva"))
      hablaGiro("El camino gira a la "+(lado<0?"izquierda":"derecha"),siguienteManiobra(turns,mejor,usaReves,along));
     if(fase!=null&&!rectaSinNumero){
      String clave=(usaReves?"r":"")+mejor+":"+fase;
      if(!warnedTurns.contains(clave)){
       warnedTurns.add(clave);
       // Solo los giros y cruces usan el máximo del tono. El volumen multimedia manda.
       if(!"v".equals(fase))pitidos(Integer.parseInt(fase),300,ToneGenerator.TONE_PROP_BEEP,100);
       if("v".equals(fase)||"3".equals(fase)||("1".equals(fase)&&warnedTurns.add((usaReves?"r":"")+mejor+":v")))
        if("3".equals(fase)){
         if(tipo==5)protegeAvisoRuta();
         hablaGiro(fraseUnica(giro,fase,ahead)!=null?fraseUnica(giro,fase,ahead):fraseGiro(lado,tipo,fase,ahead,salida),siguienteManiobra(turns,mejor,usaReves,along));
        }
        else {
         if(tipo==5)protegeAvisoRuta();
         String hito=hitosDeGiro.get(giro);
         String cola=giroSeguido(turns,mejor,usaReves);
         boolean encolado=habla((hito==null?"":hito+". ")+(fraseUnica(giro,fase,ahead)!=null?fraseUnica(giro,fase,ahead):fraseGiro(lado,tipo,fase,ahead,salida))+cola);
         // Dicho «y enseguida a la derecha», ese giro ya esta anunciado: se
         // le da por hablado para que no repita «en 60 metros, gira a la
         // derecha» dos segundos antes de su propio «... ahora». Sus
         // pitidos y su «ahora» siguen, que son los que avisan en el sitio.
         // En la Pro, solo si la voz aceptó la frase entera.
         if((encolado||!pro)&&!cola.isEmpty()){
          int sig=seguidoDe(turns,mejor);
          if(sig>=0)warnedTurns.add((usaReves?"r":"")+sig+":v");
         }
        }
      }
     }
  }
  if(!next.equals(upcomingTurn)){upcomingTurn=next;updateNotice();}
 }
 // Un grupo de n pitidos: 1 = aproximación, 3 = en el cruce,
 // 4 = fuera de ruta. Los cuatro de fuera de ruta van mas seguidos (180 ms)
 // que los de giro (300 ms), que tres y cuatro al mismo ritmo no se
 // distinguen de oido.
 String modoAudio(){
  try{return getSharedPreferences("tracking_live",MODE_PRIVATE).getString("audioModo",audioModo);}
  catch(Exception e){return audioModo;}
 }
 void pitidos(int n,int sep){pitidos(n,sep,ToneGenerator.TONE_PROP_BEEP);}
 // EL «TODO BIEN» TAMBIEN TIENE QUE SONAR. Lo conto el autor el 13 de
 // noviembre de 2026, saliendo de un tunel: «la perdida aviso, la recuperada
 // no creo, igual que no dijo cuando recupero ruta». La frase SI se decia
 // -lo prueba sin_senal_gps.py desde entonces-, pero iba sin pitidos
 // mientras que el aviso de perder la señal lleva dos y el de salirse de la
 // ruta lleva cuatro. En el coche, una frase corta sin nada que te haga
 // levantar la oreja se pierde entre el ruido: lo que te hace escuchar es el
 // pitido, y los avisos de vuelta eran lo unico mudo de la aplicacion.
 //
 // Suena distinto a proposito, y no con otro ritmo: las tandas de 1, 2, 3 y
 // 4 pitidos ya estan cogidas (giros y fuera de ruta) y una quinta no se
 // distingue conduciendo. TONE_PROP_ACK es el «ti-ti» de confirmacion, que
 // no se parece a una alarma, que es justo lo que hay que decir.
 void tonoBien(){pitidos(2,140,ToneGenerator.TONE_PROP_ACK);}
 void pitidos(int n,int sep,int tono){pitidos(n,sep,tono,90);}
 void pitidos(int n,int sep,int tono,int volumen){
  // Se relee del fichero, no del campo: el campo solo se cargaba al nacer
  // el servicio, asi que un cambio posterior no le llegaba y seguia
  // pitando con «Silencio» puesto. Lo dijo el autor.
  if("silencio".equals(modoAudio()))return;
  try{
   sueltaTono();pitidoHandler.removeCallbacksAndMessages(null);
   final ToneGenerator tone=new ToneGenerator(AudioManager.STREAM_MUSIC,volumen);
   tonoEnCurso=tone;
   for(int i=0;i<n;i++){
    final int delay=i*sep;
    pitidoHandler.postDelayed(()->{try{tone.startTone(tono,160);}catch(Exception ignored){}},delay);
   }
   pitidoHandler.postDelayed(this::sueltaTono,n*sep+500);
  }catch(Exception ignored){}
 }
 // «guiando» y «navigating» se escribian SOLO dentro de onLocationChanged.
 // Si dejan de llegar posiciones -y dejan de llegar en cuanto se para la
 // navegacion y no se graba- se quedaban viejos, y la pagina seguia creyendo
 // que el servicio guia. Se publican en el momento en que cambian.
 // UNA FRASE QUE SOLO INFORMA NO SE EMPIEZA SI NO DA TIEMPO A ACABARLA (14 dic 2026). El autor: «cuando he empezado
 // en ascenso, a media frase del desnivel se ha pisado la voz con la siguiente curva de herradura», y «que no se pisen
 // las palabras». Su diario: 13:18:00 «Subida en curso: quedan 4,8 kilómetros y 277 metros de desnivel» y 13:18:05
 // «En 240 metros, curva de herradura a la izquierda»: el giro corta la frase (QUEUE_FLUSH), y debe cortarla, que el
 // giro es lo que no se puede perder. Lo que fallaba es EMPEZARLA: solo se miraba que no hubiera un giro DENTRO de su
 // ventana (upcomingTurn), no lo que tarda la frase. Ahora, si el aviso de voz del siguiente giro va a sonar antes de
 // SEGUNDOS_FRASE_INFO -lo que dura la frase mas larga, unos 5 s, y un respiro-, se espera: la subida se dice despues
 // del giro como «Subida en curso», que para eso existe. En segundos y no en metros, como todo lo que se oye.
 static final double SEGUNDOS_FRASE_INFO=8;
 boolean giroAntesDeAcabar(double along){
  ArrayList<double[]> lista=sentido<0&&hayReves?turnsReves:turns;
  double v=velocidadSuave>0?velocidadSuave:1.2;
  double limite=Math.max(avisoLargo(),avisoVoz())+8+v*SEGUNDOS_FRASE_INFO;
  // Solo la Pro: antes de una rotonda se reserva otra ventana de frase, porque si se acelera tambien se
  // adelanta el preaviso de voz. Solo se aplaza la informacion, sin tocar las distancias de checkTurns.
  double limiteRotonda=pro?limite+v*SEGUNDOS_FRASE_INFO:limite;
  for(double[] g:lista){
   int i=(int)g[0];
   if(i<0||i>=metrics.distance.length)continue;
   double ahead=(metrics.distance[i]-along)*sentido;
   boolean rotonda=g.length>2&&g[2]==5;
   if(ahead>=0&&ahead<=(rotonda?limiteRotonda:limite))return true;
  }
  return false;
 }
 String updateNavigationMetrics(Location location,NavigationMetrics.Projection position,long now){
  double along=position.along();
  boolean moving=!pausado&&(!location.hasSpeed()||location.getSpeed()>=.5f);
  long eta=metrics.eta(along,sentido,location.getLatitude(),location.getLongitude(),
      location.getElapsedRealtimeNanos()/1_000_000L,moving);
  if(moving&&farSince==0&&upcomingTurn.isEmpty()&&now-lastImportantAudio>=8000&&!"silencio".equals(modoAudio())
     &&!giroAntesDeAcabar(along)){
   double rejoinedAt=climbRejoinDirection==sentido&&now-climbRejoinTime<=20000
           ?climbRejoinAlong:Double.NaN;
   climbRejoinAlong=Double.NaN;
   NavigationMetrics.Notice notice=metrics.nextNotice(along,sentido,rejoinedAt);
   if(notice!=null){
    // OTRO TONO PARA LO QUE SOLO INFORMA. La subida era 1 pitido, igual que
    // «giro a 50 m», y la fuente 2 pitidos lentos, casi igual que «sin señal
    // GPS» (900 ms contra 700): en «solo pitidos» no se distinguian. Ahora
    // suben y fuentes suenan con TONE_PROP_PROMPT, un tono suave que no se
    // parece a los pitidos de giro ni al «ti-ti» de que todo va bien; siguen
    // siendo 1 (subida) y 2 (fuente) para distinguirlas entre si.
    pitidos(notice.beeps(),400,ToneGenerator.TONE_PROP_PROMPT);
    if(habla(notice.text())&&pro)metrics.noticeQueued(ultimaFraseId);
    lastImportantAudio=now;
   }
  }
  try{
   JSONObject data=new JSONObject().put("key",metricsRouteKey).put("etaMs",eta);
   double gain=metrics.gain(along,sentido);
   if(Double.isFinite(gain))data.put("gain",gain);
   if(!ventanasSim.isEmpty())data.put("simAlong",along).put("simDir",simPaso1);
   return data.toString();
  }catch(JSONException e){return "{}";}
 }
 void publicaEstado(){
  try{getSharedPreferences("tracking_live",MODE_PRIVATE).edit()
    .putBoolean("active",active).putBoolean("recording",recording)
    .putBoolean("navigating",navigating)
    .putBoolean("guiando",navigating&&route.size()>1)
    .putBoolean("simulando",simulando)
    .putBoolean("simulacionGiros",simulando&&!ventanasSim.isEmpty())
    .putInt("giros",turns.size()).apply();}
  catch(Exception ignored){}
 }
 void updateNotice(){if(active)((NotificationManager)getSystemService(NOTIFICATION_SERVICE)).notify(12,notification());}
 @Override public void onProviderEnabled(String provider){updateNotice();}
 @Override public void onProviderDisabled(String provider){updateNotice();}
 double closest(double lat,double lon){return closest(lat,lon,null);}
 double closest(double lat,double lon,double[] punto){
  if(route.size()<2)return Double.POSITIVE_INFINITY;
  double scale=111195,lonScale=scale*Math.cos(Math.toRadians(lat)),best=Double.POSITIVE_INFINITY;
  for(int i=1;i<route.size();i++){
   double[] a=route.get(i-1),b=route.get(i);
   double ax=(a[1]-lon)*lonScale,ay=(a[0]-lat)*scale,bx=(b[1]-lon)*lonScale,by=(b[0]-lat)*scale;
   double dx=bx-ax,dy=by-ay,tt=Math.max(0,Math.min(1,-(ax*dx+ay*dy)/(dx*dx+dy*dy+1e-10)));
   double d=Math.hypot(ax+tt*dx,ay+tt*dy);
   if(d<best){best=d;if(punto!=null){punto[0]=a[0]+tt*(b[0]-a[0]);punto[1]=a[1]+tt*(b[1]-a[1]);}}
  }
  return best;
 }
// EL SENTIDO LO DECIDE EL SERVICIO, NO LA PAGINA. Lo conto el autor el 13 de
 // noviembre de 2026: hizo al reves una ruta de ayer y le canto TODOS los
 // giros al lado contrario -«cuando era derecha me decia izquierda»-, con los
 // avisos cayendo en el sitio justo. El fallo lo metimos en la 4.9.17, al
 // dormir la pagina con la pantalla apagada para que no se comiera la
 // bateria: el sentido lo decidia la pagina y se lo mandaba por setSentido,
 // y una pagina dormida no decide nada, asi que el servicio se quedaba con
 // el +1 de salida y cantaba los giros tal como estaban grabados.
 //
 // Lo que no se puede volver a hacer: que algo que se oye con la pantalla
 // apagada dependa de que la pagina este despierta. El servicio ya tiene el
 // avance sobre la ruta -el mismo numero con el que elige los giros-, asi
 // que la cuenta es suya. Es la misma regla que la pagina, medida y escrita
 // en 07-servicio.js: NO se comparan rumbos, porque en una lazada el tramo
 // mas cercano puede ser el de vuelta y en 3 km daba ocho cambios falsos;
 // se miran los 30 m netos de avance, que el baile del GPS no los da.
 static final double AVANCE_DECIDE_M=30;
 double movSentido=Double.NaN,latSentido=Double.NaN,lonSentido=Double.NaN,topeSentido=Double.POSITIVE_INFINITY;
 long tSentido=0;
 // T01, en pruebas en la Pro: se apaga en «Avisos y aprendizaje».
 static volatile boolean frenoSaltos=true;
 /** decideSentido con lo que de verdad te has movido desde la anterior. */
 void decideSentido(double along,double lat,double lon){
  movSentido=Double.isFinite(latSentido)
    ?111195*Math.hypot(lat-latSentido,(lon-lonSentido)*Math.cos(Math.toRadians(lat))):Double.NaN;
  latSentido=lat;lonSentido=lon;
  // UN SALTO DEL GPS NO TE DA LA VUELTA (T01, 27 dic 2026). El salto hacia delante no
  // se apunta -alongAcum no pasa de cero- y el de regreso restaba sus 60 m de golpe:
  // «vas en sentido inverso» y los lados cambiados. Cada paso cuenta, como mucho, lo que
  // has podido recorrer a tu velocidad desde el anterior. scripts/simula-campo.py.
  long ahora=SystemClock.elapsedRealtime();
  // Primero la Pro: a la publica, cuando el autor lo haya probado.
  topeSentido=pro&&frenoSaltos&&tSentido>0&&ahora>tSentido?3+2*Math.max(1.2,velocidadSuave)*(ahora-tSentido)/1000.:Double.POSITIVE_INFINITY;
  tSentido=ahora;
  decideSentido(along);
 }
 void decideSentido(double along){
  if(!Double.isFinite(along))return;
  if(!Double.isFinite(alongPrevio)){alongPrevio=along;return;}
  double paso=along-alongPrevio;alongPrevio=along;
  if(Math.abs(paso)>200)return;            // salto raro: no cuenta
  // NI UN AVANCE QUE NO TE HAS MOVIDO. Si sobre la ruta se avanza mucho mas
  // de lo que de verdad te has movido, es la proyeccion saltando de tramo -en
  // una curva, a la otra rama-, no tu: no cuenta. Visto con la grabacion del
  // autor del 14 de noviembre de 2026: un salto asi le dio 31 s de «vas en
  // sentido inverso», con los lados de los giros cambiados mientras durara.
  if(Double.isFinite(movSentido)&&Math.abs(paso)>2*movSentido+10)return;
  paso=Math.max(-topeSentido,Math.min(topeSentido,paso));
  if(pro)metrics.pasoSubida(paso,AVANCE_DECIDE_M);
  alongAcum=sentido>0?Math.min(0,alongAcum+paso):Math.max(0,alongAcum+paso);
  if(Math.abs(alongAcum)<AVANCE_DECIDE_M)return;
  int nuevo=alongAcum>0?1:-1;alongAcum=0;
  ponSentido(nuevo);
 }
 // Solo cuando cambia DE VERDAD: limpiando warnedTurns en cada posicion, los
 // giros ya avisados volvian a avisarse una y otra vez.
 void ponSentido(int s){
  if(s==sentido)return;
  olvidaEntrada();sentido=s;inicioCurva=Double.NaN;warnedTurns.clear();upcomingTurn="";
  habla(sentido<0?"Vas en sentido inverso, los giros van corregidos"
    :"Vuelves al sentido de la ruta");
 }
 // Al cambiar de ruta, callando: «vuelves al sentido de la ruta» en una ruta
 // que acabas de cargar no quiere decir nada.
 void olvidaSentido(){olvidaEntrada();inicioCurva=Double.NaN;sentido=1;alongPrevio=Double.NaN;alongAcum=0;latSentido=Double.NaN;lonSentido=Double.NaN;movSentido=Double.NaN;tSentido=0;topeSentido=Double.POSITIVE_INFINITY;reincorporando=false;entradaDicha=false;alongVuelta=Double.NaN;maxFuera=0;rastroFuera.clear();}
 // T07, EN PRUEBAS EN LA PRO (31 dic 2026): saber hacia donde vas tambien fuera de la ruta. El autor:
 // «si atajo y mas adelante entro, deberia saber el sentido de la ruta antes de entrar, nada mas
 // aproximarme; quiero que sepa donde voy aunque vaya fuera de ruta». Fuera de la ruta se sigue tu
 // rumbo con el GPS; al acercarte, por la linea de tu rumbo se busca donde vas a entrar, y el lado
 // se calcula con TU rumbo contra el de la ruta ahi, en el sentido que llevabas: volviendo a un
 // cruce desde el otro lado, «derecha» pasa a ser «izquierda». Al entrar no se dice ningun giro
 // de la lista hasta que tu avance sobre la ruta confirma el sentido (revision con GPT del mismo
 // dia: con el sentido viejo decia «gira a la derecha» alejandote). docs/fichas/T07-volver-a-la-ruta.md
 static volatile boolean sentidoFuera=true;boolean reincorporando=false,entradaDicha=false;int sentidoVuelta=1;double maxFuera=0;long tUltimoVuelta=0,andadoVuelta=0;String entradaFrase=null;double entradaAlong=Double.NaN;int entradaOtra=0,entradaCambios=0;double alongVuelta=Double.NaN,latVuelta=Double.NaN,lonVuelta=Double.NaN;long tVuelta=0;final ArrayDeque<double[]> rastroFuera=new ArrayDeque<>();
 // Solo esta visita al cruce, identificada por el indice del track, no por un radio en el mapa.
 int indiceEntrada=-1,objetivoParalelo=-1;boolean faltaContacto=false,enParalelo=false;double crucePrevisto=Double.NaN,rumboPrevisto=Double.NaN;long tPrevisto=0;
 void olvidaEntrada(){indiceEntrada=-1;objetivoParalelo=-1;faltaContacto=false;enParalelo=false;crucePrevisto=Double.NaN;rumboPrevisto=Double.NaN;tPrevisto=0;}
 static final double ENTRADA_AVISO_S=6,ENTRADA_ALCANCE_S=8,DETRAS_M=20;static final long RASTRO_MS=15_000,VUELTA_MAX_MS=20_000;
 boolean usaSentidoFuera(){return pro&&(sentidoFuera||desvioConMapa);}
 void sigueFuera(Location l,NavigationMetrics.Projection position,boolean wasOff){
  long now=SystemClock.elapsedRealtime();
  if(l.hasAccuracy()&&l.getAccuracy()>0&&l.getAccuracy()<=35)rastroFuera.addLast(new double[]{now,l.getLatitude(),l.getLongitude(),l.getAccuracy()});
  while(!rastroFuera.isEmpty()&&(now-rastroFuera.peekFirst()[0]>RASTRO_MS||now<rastroFuera.peekFirst()[0]))rastroFuera.pollFirst();
  if(offRoute){
   if(!wasOff){olvidaEntrada();entradaDicha=false;maxFuera=0;entradaFrase=null;entradaAlong=Double.NaN;entradaOtra=0;entradaCambios=0;}
   reincorporando=false;
   if(l.hasAccuracy()&&l.getAccuracy()>0&&l.getAccuracy()<=35)maxFuera=Math.max(maxFuera,position.distance());
   if((!entradaDicha||entradaCambios<1)&&routeReached&&lejosDeVerdad(l))avisaEntrada(l,now);
   return;
  }
  // El regreso puede saltar a 11 m de una via paralela antes de tocarla. Si el GPS aun
  // nos situa fuera de ella y vamos de frente a otro nudo, ese avance no demuestra
  // que estamos recorriendo la via al reves. Volver a comprobarlo en cada posicion.
  if(!wasOff&&reincorporando&&faltaContacto){
   int objetivo=haciaCruceParalelo(l,position,now);
   if(objetivo>=0){
    enParalelo=true;
    objetivoParalelo=objetivo;
    tUltimoVuelta=now;
    return;
   }
   if(enParalelo){
    terminaVuelta();enParalelo=false;faltaContacto=false;objetivoParalelo=-1;indiceEntrada=-1;
    // Se ha alcanzado la entrada real o se ha dejado de apuntar a ese cruce.
    wasOff=true;crucePrevisto=Double.NaN;
   }else if(position.distance()<=l.getAccuracy())faltaContacto=false;
  }
  if(wasOff){
   // UN BAILE DEL GPS NO ES UN DESVIO. Con GPS de bosque te «saca» unos metros sin que te muevas de
   // la ruta; tratarlo como un desvio callaba giros y los daba tarde (simula-campo, bosque andando).
   if(!lejosDeVerdad(l))return;
   // Si entras andando ya a lo largo de la ruta y en tu sentido (el GPS te saco un momento, o atajaste
   // y sigues de frente), no hay nada que confirmar: esperar haria llegar tarde el siguiente giro.
   double[] r=rumboPropio(now,l.getLatitude(),l.getLongitude(),l.getAccuracy());
   if(r!=null&&!position.ambiguous()&&l.getAccuracy()>0&&l.getAccuracy()<=35){
    // Al saltar el regreso aun puedes estar a 11 m del cruce. En diagonal la proyeccion mas
    // cercana cae ANTES del nudo. Solo vale la prevision reciente si el rumbo sigue coincidiendo.
    boolean coincide=now>=tPrevisto&&now-tPrevisto<=3000&&Math.abs((r[0]-rumboPrevisto+540)%360-180)<25
      &&Math.abs(crucePrevisto-position.along())<=Math.max(15,l.getAccuracy()+5);
    int i=cruceDeEntrada(coincide?crucePrevisto:position.along());
    if(i>=0&&Math.abs(rumboRamal(-sentido,(r[0]+180)%360,metrics.distance[i]))>=35)indiceEntrada=i;
    double salida=indiceEntrada>=0?metrics.distance[indiceEntrada]:position.along();
    if(Math.abs(rumboRamal(sentido,r[0],salida))<=45){callaLosDeDetras(position.along());return;}
   }
   // Lo que se sabia del sentido es de antes de salir: se empieza de cero.
   faltaContacto=position.distance()>l.getAccuracy()&&l.getAccuracy()>0;
   reincorporando=true;tVuelta=now;tUltimoVuelta=now;andadoVuelta=0;alongVuelta=Double.NaN;sentidoVuelta=sentido;
   // La posicion del regreso ya vale de primera referencia si es buena: esperar a la siguiente costaba un segundo
   // (20 m a 72 km/h) y un giro a 30 m de la entrada se quedaba en el silencio.
   if(!position.ambiguous()&&l.getAccuracy()<=35&&position.distance()<=30){alongVuelta=position.along();latVuelta=l.getLatitude();lonVuelta=l.getLongitude();}
   alongPrevio=Double.NaN;alongAcum=0;latSentido=Double.NaN;lonSentido=Double.NaN;movSentido=Double.NaN;tSentido=0;
   return;
  }
  if(reincorporando)confirmaVuelta(l,position,now);
 }
 boolean lejosDeVerdad(Location l){return maxFuera>=Math.max(25,1.5*Math.min(35,l.getAccuracy()));}
 /** Tu rumbo y tu velocidad por el GPS de los ultimos segundos: {rumbo,m/s}, o null si no te mueves lo bastante. */
 double[] rumboPropio(long now,double lat,double lon,double acc){
  Iterator<double[]> it=rastroFuera.descendingIterator();
  while(it.hasNext()){
   double[] f=it.next();
   if(f[0]>=now)continue;
   double d=TiempoEnMarcha.metros(f[1],f[2],lat,lon);
   if(d>=Math.max(8,Math.max(f[3],acc)))return new double[]{rumboEntre(f[1],f[2],lat,lon),d*1000/(now-f[0])};
  }
  return null;
 }
 // Solo en el regreso pendiente y con precision suficiente para separar los caminos.
 // Se tiene que ver un cruce en la prolongacion de la marcha, no basta ir en contra.
 int haciaCruceParalelo(Location l,NavigationMetrics.Projection p,long now){
  double acc=l.getAccuracy(),lat=l.getLatitude(),lon=l.getLongitude();
  if(p.ambiguous()||acc<=0||acc>35||p.distance()<=acc||p.distance()>15)return -1;
  double[] r=rumboPropio(now,lat,lon,acc);
  if(r==null||r[1]<0.7||!(Math.abs(rumboRamal(sentido,r[0],p.along()))>150))return -1;
  double rad=Math.toRadians(r[0]),sn=Math.sin(rad),cs=Math.cos(rad);
  int objetivo=-1;double cerca=120;
  for(double[] giro:sentido<0&&hayReves?turnsReves:turns){
   int i=(int)giro[0];
   if(i<0||i>=route.size()||(p.along()-metrics.distance[i])*sentido<=0)continue;
   double[] nodo=route.get(i);
   double x=(nodo[1]-lon)*111195*Math.cos(Math.toRadians(lat)),y=(nodo[0]-lat)*111195;
   double m=x*sn+y*cs;
   if(m>0&&m<cerca&&Math.abs(x*cs-y*sn)<=5){cerca=m;objetivo=i;}
  }
  // El primer «de nuevo» pudo corresponder al tramo paralelo. Solo se vuelve
  // a avisar al confirmar el nuevo objetivo en dos lecturas y estar ya cerca.
  if(!desvioConMapa&&objetivo>=0&&objetivo==objetivoParalelo&&cerca<=Math.max(SEGUIDO_MIN,Math.min(20,r[1])*ENTRADA_AVISO_S)
     &&(!entradaDicha||Math.abs(entradaAlong-metrics.distance[objetivo])>20)&&entradaCambios==0){
   String f=fraseEntrada(rumboRamal(sentido,r[0],metrics.distance[objetivo]));
   if(f!=null){
    entradaCambios++;protegeAvisoRuta();
    habla(conGiroSiguiente(f.replace("a la ruta","al cruce"),objetivo));
   }
  }
  return objetivo;
 }
 // Con dos visitas al mismo sitio cada una tiene su propio indice. Si dos nudos distintos
 // encajan en el mismo margen, no se puede atribuir la maniobra a ninguno con seguridad.
 int cruceDeEntrada(double along){
  boolean reves=sentido<0&&hayReves;
  int unico=-1;
  for(int n=0;n<2;n++){
   ArrayList<double[]> lista=n==0?(reves?turnsReves:turns):(reves?curvasReves:curvas);
   for(double[] giro:lista){
    int i=(int)giro[0];
    if(i<0||i>=metrics.distance.length||Math.abs(metrics.distance[i]-along)>5)continue;
    if(unico>=0&&unico!=i)return -1;
    unico=i;
   }
  }
  return unico;
 }
 // Limita la cuerda de 20 m al ramal inmediato. El codo siguiente no cambia el lado de este.
 double rumboRamal(int dir,double rumbo,double along){
  double tramo=20;
  for(double[] giro:sentido<0&&hayReves?turnsReves:turns){
   int i=(int)giro[0];
   if(i<0||i>=metrics.distance.length)continue;
   double d=(metrics.distance[i]-along)*dir;
   if(d>0.5&&d<tramo)tramo=d;
  }
  return difRumbo(route,metrics.total(),dir,rumbo,along,tramo);
 }
 void avisaEntrada(Location l,long now){
  if(!l.hasAccuracy()||l.getAccuracy()<=0||l.getAccuracy()>35){entradaOtra=0;return;}
  double lat=l.getLatitude(),lon=l.getLongitude();
  double[] r=rumboPropio(now,lat,lon,l.getAccuracy());
  if(r==null||r[1]<0.7){entradaOtra=0;return;}
  double v=Math.min(20,r[1]);
  double cos=Math.cos(Math.toRadians(lat));
  // Por la linea de tu rumbo: donde CRUZAS la ruta (a 3 m o menos); si no la cruzas, el punto mas cerca a 10 m
  // o menos (te acercas de lado). Y donde saltaria «de nuevo en la ruta». Medir solo hasta el primer punto a
  // 10 m hacia llegar el aviso 13 s antes andando, y un acercamiento antes del cruce elegia otro tramo
  // (revisiones con GPT, 31 dic 2026).
  double regreso=Math.max(11,l.getAccuracy()+4)+1;
  double cruceM=Double.NaN,cercaM=Double.NaN,cercaD=10,regresoM=Double.NaN;
  NavigationMetrics.Projection cruceQ=null,cercaQ=null;boolean subiendo=false;
  for(double m=0;m<=Math.max(v*ENTRADA_ALCANCE_S,120);m+=2){
   double pla=lat+m*Math.cos(Math.toRadians(r[0]))/111195,plo=lon+m*Math.sin(Math.toRadians(r[0]))/(111195*cos);
   NavigationMetrics.Projection q=metrics.project(pla,plo,sentido,false);
   double d=q.distance();
   if(Double.isNaN(regresoM)&&d<=regreso)regresoM=m;
   if(d<=3){cruceM=m;cruceQ=q;break;}
   if(!subiendo&&d<=cercaD){cercaD=d;cercaM=m;cercaQ=q;}
   else if(cercaQ!=null)subiendo=true;
  }
  double mejorM=cruceQ!=null?cruceM:cercaM;NavigationMetrics.Projection mejorQ=cruceQ!=null?cruceQ:cercaQ;
  // 6 s antes de entrar; y, si el regreso salta antes (andando, o entrando en diagonal), justo antes de el.
  boolean yaToca=mejorQ!=null&&(mejorM/v<=ENTRADA_AVISO_S||(Double.isFinite(regresoM)&&regresoM<=Math.max(2*v,3)));
  if(!yaToca||mejorQ.ambiguous()){entradaOtra=0;return;}
  crucePrevisto=mejorQ.along();rumboPrevisto=r[0];tPrevisto=now;
  // Con mapa se conserva la asociación al índice para no repetir el giro al volver.
  // El único que puede proponer un lado fuera es el motor de caminos.
  if(desvioConMapa)return;
  int i=cruceDeEntrada(crucePrevisto);
  String f=fraseEntrada(rumboRamal(sentido,r[0],i>=0?metrics.distance[i]:crucePrevisto));
  // Sin frase (de frente, o un punto dudoso) no se gasta: el camino aun puede torcer hacia la ruta.
  if(f==null){entradaOtra=0;return;}
  if(!entradaDicha){entradaDicha=true;entradaFrase=f;entradaAlong=mejorQ.along();entradaOtra=0;protegeAvisoRuta();habla(conGiroSiguiente(f,i));return;}
  // YA DICHO, PERO EL CAMINO HA TORCIDO: si ahora vas a entrar por otro sitio (a mas de 20 m) con el giro al
  // otro lado, y lo dicen dos posiciones seguidas, se corrige una vez (revision con GPT, 31 dic 2026).
  if(!f.equals(entradaFrase)&&Math.abs(mejorQ.along()-entradaAlong)>20){
   if(++entradaOtra>=2){entradaCambios++;entradaFrase=f;entradaAlong=mejorQ.along();entradaOtra=0;protegeAvisoRuta();habla(conGiroSiguiente(f,i));}
  }else entradaOtra=0;
 }
 // Si tras entrar hay otro giro inmediato, se anticipa con la misma regla del recorrido.
 String conGiroSiguiente(String frase,int indice){
  if(indice<0)return frase;
  boolean reves=sentido<0&&hayReves;
  ArrayList<double[]> lista=reves?turnsReves:turns;
  for(int k=0;k<lista.size();k++){
   if((int)lista.get(k)[0]==indice)return frase+giroSeguidoPro(lista,k,reves);
  }
  return frase;
 }
 static String fraseEntrada(double dif){
  if(!Double.isFinite(dif)||Math.abs(dif)<35||Math.abs(dif)>150)return null;
  return "Al llegar a la ruta, gira a la "+(dif<0?"izquierda":"derecha");
 }
 /** Cuanto tienes que girar (grados, negativo a la izquierda) para seguir la ruta desde «along» en «sentido». */
 static double difRumbo(ArrayList<double[]> ruta,double total,int sentido,double miRumbo,double along,double tramo){
  double hasta=Math.max(0,Math.min(total-0.01,along+sentido*tramo));
  double[] a=puntoEn(ruta,Math.max(0,Math.min(total-0.01,along))),b=puntoEn(ruta,hasta);
  if(a==null||b==null||TiempoEnMarcha.metros(a[0],a[1],b[0],b[1])<5)return Double.NaN;
  return ((rumboEntre(a[0],a[1],b[0],b[1])-miRumbo)%360+540)%360-180;
 }
 static double rumboEntre(double la1,double lo1,double la2,double lo2){
  double y=(lo2-lo1)*Math.cos(Math.toRadians((la1+la2)/2)),x=la2-la1;
  return (Math.toDegrees(Math.atan2(y,x))+360)%360;
 }
 // Se confirma el sentido con tu avance sobre la ruta desde que vuelves, no con lo de antes. Seguir en tu
 // sentido se confirma con poco; DAR LA VUELTA lo decide decideSentido, que va aparte con sus 30 m y sus
 // filtros de saltos: con un GPS de bosque, un solo tramo de 20 m lo daba la vuelta por error (simula-campo).
 void confirmaVuelta(Location l,NavigationMetrics.Projection position,long now){
  if(sentido!=sentidoVuelta){terminaVuelta();callaLosDeDetras(position.along());return;}
  // Plazo: 20 s ANDANDO sin poder confirmar y se vuelve a lo de siempre, para no dejarte sin avisos. Parado no
  // cuenta (pararse a mirar en el cruce no lo gasta). Sin callar nada: con GPS de bosque, callar «los de detras»
  // con una posicion sin confirmar se llevaba uno de delante (simula-campo, bosque andando).
  // Un hueco de senal (mas de 3 s sin posicion) no cuenta como tiempo andando.
  if(now>tUltimoVuelta&&now-tUltimoVuelta<=3000&&velocidadSuave>0.5)andadoVuelta+=now-tUltimoVuelta;
  tUltimoVuelta=now;
  if(andadoVuelta>VUELTA_MAX_MS){terminaVuelta();return;}
  if(position.ambiguous()||l.getAccuracy()>35||position.distance()>30)return;
  double lat=l.getLatitude(),lon=l.getLongitude();
  // Misma confirmacion por rumbo que al entrar recto, ahora tras doblar por la salida.
  // Solo vale sobre el ramal identificado y tras avanzar mas que el error del GPS.
  // Esperar otros 10 m desde la primera referencia puede dejar atras el segundo giro.
  if(indiceEntrada>=0&&indiceEntrada<metrics.distance.length&&l.getAccuracy()>0&&position.distance()<=l.getAccuracy()){
   double nudo=metrics.distance[indiceEntrada],avance=(position.along()-nudo)*sentido;
   if(avance>=Math.max(5,l.getAccuracy())&&avance<=20){
    double[] r=rumboPropio(now,lat,lon,l.getAccuracy());
    if(r!=null&&r[1]>=0.7&&Math.abs(rumboRamal(sentido,r[0],nudo))<=45){
     terminaVuelta();callaLosDeDetras(position.along());return;
    }
   }
  }
  if(!Double.isFinite(alongVuelta)){alongVuelta=position.along();latVuelta=lat;lonVuelta=lon;return;}
  double mov=TiempoEnMarcha.metros(latVuelta,lonVuelta,lat,lon),neto=(position.along()-alongVuelta)*sentido;
  if(mov<Math.max(10,l.getAccuracy()))return;
  // Aun entrando de lado, o hacia atras: se mide desde aqui.
  if(neto<0.6*mov){alongVuelta=position.along();latVuelta=lat;lonVuelta=lon;return;}
  terminaVuelta();
  callaLosDeDetras(position.along());
 }
 // Al confirmar, los giros que ya te quedan detras no se dicen. checkTurns deja avisar un cruce recien
 // pasado (el GPS llega tarde) y, al cambiar de sentido, decia «gira ahora» de uno a 40 m a tu espalda.
 void callaLosDeDetras(double along){
  boolean usaReves=sentido<0&&hayReves;
  ArrayList<double[]> lista=usaReves?turnsReves:turns;
  for(int k=0;k<lista.size();k++){
   int i=(int)lista.get(k)[0];
   // Con margen: con GPS de bosque la proyeccion baila y un cruce a 5 m por delante parece detras.
   if(i<0||i>=metrics.distance.length||(metrics.distance[i]-along)*sentido>=-DETRAS_M)continue;
   for(String f:new String[]{"1","v","3","curva"})warnedTurns.add((usaReves?"r":"")+k+":"+f);
  }
 }
 void terminaVuelta(){reincorporando=false;alongVuelta=Double.NaN;}
 void vuelveALaRuta(){entradaAvisada=true;routeReached=true;offRoute=false;farSince=0;cercaDesde=0;fueraDesde=0;recordado=false;protegeAvisoRuta();updateNotice();tonoBien();habla("De nuevo en la ruta");}
 String avisoSalida(Location l){
  double[] inicio=route.get(0);
  if(acercarAlTrack){inicio=new double[2];closest(l.getLatitude(),l.getLongitude(),inicio);}
  double norte=(inicio[0]-l.getLatitude())*111195;
  double este=(inicio[1]-l.getLongitude())*111195*Math.cos(Math.toRadians(l.getLatitude()));
  long metros=Math.round(Math.hypot(norte,este)/10)*10;
  String[] rumbos={"norte","noreste","este","sureste","sur","suroeste","oeste","noroeste"};
  int rumbo=(int)Math.floorMod(Math.round(Math.toDegrees(Math.atan2(este,norte))/45),8);
  return "Estás fuera de ruta. A "+metros+" metros hacia el "+rumbos[rumbo]+(acercarAlTrack?" está la nueva ruta":" está la salida de la ruta");
 }
 boolean enAnilloDeRuta(Location l,NavigationMetrics.Projection p){
  if(!l.hasAccuracy()||l.getAccuracy()>20)return false;
  ArrayList<double[]> lista=sentido<0&&hayReves?turnsReves:turns;
  for(double[] giro:lista){
   double[] a=anillosDeGiro.get(giro);
   if(a==null)continue;
   int i=(int)giro[0];
   if(i<0||i>=metrics.distance.length)continue;
   if(ToleranciaRotonda.enAnillo(a[0],a[1],a[2],l.getLatitude(),l.getLongitude(),l.getAccuracy(),p.along()-metrics.distance[i]))return true;
  }
  return false;
 }
 void checkDeviation(Location l,boolean ramalEquivocado){
  if(!navigating||route.size()<2||!l.hasAccuracy()){farSince=0;cercaDesde=0;ultimoDesvio=0;return;}
  double acc=l.getAccuracy();
  // Sin una medida válida no se confirma ni salida ni regreso.
  if(!Double.isFinite(acc)||acc<0||acc>60){farSince=0;cercaDesde=0;ultimoDesvio=0;return;}
  double d=closest(l.getLatitude(),l.getLongitude());
  // La medida va con la distancia de verdad, antes de que el ramal
  // equivocado la infle: lo que se quiere saber es cuanto baila el GPS.
  final double dReal=d;
  if(ramalEquivocado)d=Math.max(d,Math.max(FUERA_M,acc+7)+1);
  if(!Double.isFinite(d)||d<0){farSince=0;cercaDesde=0;ultimoDesvio=0;return;}
  long now=SystemClock.elapsedRealtime();
  // Un hueco de señal no cuenta como cuatro segundos de posiciones fuera.
  if(ultimoDesvio>0&&(now<ultimoDesvio||now-ultimoDesvio>10000)){farSince=0;cercaDesde=0;}
  ultimoDesvio=now;
  mideDesvio(dReal,acc,now);
  // LAS DOS MITADES DEL CORTE HACEN COSAS DISTINTAS. «encima» (d<=FUERA_M)
  // es estar de verdad sobre el camino, y hace falta para volver: a 30 m no
  // estas de vuelta aunque el GPS dude. «acc<=35» es confianza, y solo la
  // pide ANUNCIAR la primera entrada. El 19 nov 2026 se juntaron en una sola
  // variable que colgaba tambien del regreso, y por encima de 35 m de
  // precision el aviso de fuera de ruta no se apagaba nunca -llevandose por
  // delante los avisos de giro-. Salir admite hasta 60 m; volver tambien.
  boolean encima=d<=FUERA_M;
  boolean dentro=encima&&acc<=35;
  if(encima&&d<=Math.max(11,acc+4)){
   if(!entradaAvisada&&!offRoute&&dentro){entradaAvisada=true;protegeAvisoRuta();tonoBien();habla("Ya estás en la ruta");}
   routeReached=true;farSince=0;cercaDesde=0;
   if(offRoute)vuelveALaRuta();
   return;
  }
  // Se vigila desde Empezar, incluso si aún no se ha pisado el track o se
  // acaba de elegir otra ruta. Antes routeReached bloqueaba ambos casos.
  if(d<=Math.max(FUERA_M,acc+7)){
   farSince=0;
   if((offRoute&&encima)||(dentro&&!entradaAvisada)){
    if(cercaDesde==0)cercaDesde=now;
    else if(now-cercaDesde>=4000){
     if(offRoute)vuelveALaRuta();
     else if(dentro){entradaAvisada=true;routeReached=true;cercaDesde=0;protegeAvisoRuta();tonoBien();habla("Ya estás en la ruta");}
    }
   }else cercaDesde=0;
   return;
  }
  cercaDesde=0;
  if(farSince==0)farSince=now;
  if(!offRoute&&(ramalEquivocado||now-farSince>=4000)){
   offRoute=true;fueraDesde=now;recordado=false;protegeAvisoRuta();updateNotice();pitidos(4,180);habla(routeReached?"Atención, fuera del recorrido":avisoSalida(l));
  }
  // Un recordatorio por salida, a 50 m del track, dejando terminar la voz.
  else if(routeReached&&offRoute&&!recordado&&d>=RECUERDA_M&&now-fueraDesde>=RECUERDA_MS){
   recordado=true;protegeAvisoRuta();pitidos(4,180);habla("Sigues fuera del recorrido");
  }
 }
 static final double FUERA_M=15,RECUERDA_M=50;
 static final long RECUERDA_MS=4_000;
 long fueraDesde=0;boolean recordado=false;long ultimoDesvio=0;
 long avisoRutaHasta=0;
 void protegeAvisoRuta(){lastImportantAudio=SystemClock.elapsedRealtime();avisoRutaHasta=lastImportantAudio+4000;}
 static final long MAX_EDAD_FIX_NS=10_000_000_000L;
 boolean esAntigua(Location l){
  long t=l.getElapsedRealtimeNanos();
  return t>0&&SystemClock.elapsedRealtimeNanos()-t>MAX_EDAD_FIX_NS;
 }
 // EL SIMULADOR: LA RUTA EN CASA, CON LOS AVISOS DE VERDAD (25 nov 2026).
 // Hasta hoy, un aviso que falla solo se descubria pedaleando: el autor lo
 // marcaba con el ✋, habia que pedirle el GPX y repetirlo en el ordenador con
 // --replay. El simulador le mete al servicio posiciones de mentira SOBRE la
 // ruta, una por segundo -el mismo ritmo que el GPS de verdad- y a la
 // velocidad que elija, asi que suena EXACTAMENTE lo que sonaria en la bici:
 // la misma voz y los mismos pitidos, porque es el mismo checkTurns. (Hasta
 // el 27 de noviembre de 2026 tambien salia la ficha del cruce; se quito.)
 // La idea es de otro navegador que miro el autor.
 //
 // VA EN TIEMPO REAL, A PROPOSITO. Correr cuatro veces mas deprisa dejaria las
 // distancias de los avisos bien pero las FRASES mal: la voz tarda lo que
 // tarda, y lo que mas falla es que se amontonen. Por eso no se acelera: se
 // empieza donde tu digas (cada giro de la lista tiene su ▶), que es lo que
 // hace falta para oir un aviso concreto sin hacerse la ruta entera.
 //
 // NUNCA ENCIMA DE UNA GRABACION: lo que se simula no es un recorrido tuyo y
 // no puede acabar en un GPX. Y mientras se simula, las posiciones DE VERDAD
 // se tiran: si no, el GPS de casa y el simulador se pelean por la proyeccion.
 static final String SIM_PROVEEDOR="simulacion";
 static final long SIM_PASO_MS=1000,SIM_GIRO_MS=450;
 boolean simulando=false;double simAlong=0;float simVel=5f;int simPaso1=1;
 final ArrayList<double[]> ventanasSim=new ArrayList<>();
 final ArrayList<Double> posicionesSim=new ArrayList<>();
 int ventanaSim=0,posicionSim=0;
 long esperaVozSim=0;
 boolean saltoSim=false;
 final Handler simHandler=new Handler(Looper.getMainLooper());
 final Runnable simPaso=new Runnable(){@Override public void run(){
  if(!simulando)return;
  if(esperaVozSim>0&&SystemClock.elapsedRealtime()-esperaVozSim<5000&&voz!=null&&voz.isSpeaking()){
   simHandler.postDelayed(this,SIM_GIRO_MS);
   return;
  }
  esperaVozSim=0;
  if(!ventanasSim.isEmpty()&&simAlong*simPaso1>ventanasSim.get(ventanaSim)[1]){
   if(++ventanaSim>=ventanasSim.size()){paraSimulacion();return;}
   simAlong=ventanasSim.get(ventanaSim)[0]*simPaso1;
   saltoSim=true;
  }
  Location l=simAlong<0?null:simuladaEn(simAlong);
  if(l==null){paraSimulacion();return;}
  if(saltoSim){
   metrics.reubicaSimulacion(simAlong,l.getLatitude(),l.getLongitude());
   olvidaSentido();sentido=simPaso1;
   confirmaRamal.reinicia();
   saltoSim=false;
  }
  if(ventanasSim.isEmpty())simAlong+=simVel*simPaso1;
  else{
   double avance=simAlong*simPaso1,fin=ventanasSim.get(ventanaSim)[1];
   double paso=Math.max(10,simVel);
   while(posicionSim<posicionesSim.size()&&posicionesSim.get(posicionSim)<=avance+0.001)posicionSim++;
   double siguiente=posicionSim<posicionesSim.size()?posicionesSim.get(posicionSim):fin;
   simAlong=(avance<fin?Math.min(Math.min(fin,siguiente),avance+paso):avance+paso)*simPaso1;
  }
  onLocationChanged(l);
  if(simulando)simHandler.postDelayed(this,ventanasSim.isEmpty()?SIM_PASO_MS:SIM_GIRO_MS);
 }};
 // Un punto de la ruta a «along» metros del principio, con el rumbo de su
 // tramo. Sin Android dentro, para poder probarlo: {lat,lon,rumbo}, o null si
 // «along» se pasa del final.
 static double[] puntoEn(ArrayList<double[]> ruta,double along){
  if(ruta==null||ruta.size()<2)return null;
  if(along<0)along=0;
  double acum=0;
  for(int k=1;k<ruta.size();k++){
   double[] a=ruta.get(k-1),b=ruta.get(k);
   double d=TiempoEnMarcha.metros(a[0],a[1],b[0],b[1]);
   if(d<=0)continue;
   if(acum+d>=along){
    double t=(along-acum)/d;
    double la=Math.toRadians(a[0]),lb=Math.toRadians(b[0]),dlo=Math.toRadians(b[1]-a[1]);
    double rumbo=Math.toDegrees(Math.atan2(Math.sin(dlo)*Math.cos(lb),
      Math.cos(la)*Math.sin(lb)-Math.sin(la)*Math.cos(lb)*Math.cos(dlo)));
    return new double[]{a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,(rumbo+360)%360};
   }
   acum+=d;
  }
  return null;
 }
 Location simuladaEn(double along){
  double[] p=puntoEn(route,along);
  if(p==null)return null;
  Location l=new Location(SIM_PROVEEDOR);
  l.setLatitude(p[0]);l.setLongitude(p[1]);
  // Al reves se va mirando al otro lado. El sentido de la marcha lo decide el
  // servicio solo, por como se mueve la posicion, igual que en el monte.
  l.setAccuracy(5f);l.setBearing((float)((p[2]+(simPaso1<0?180:0))%360));l.setSpeed(simVel);
  l.setTime(System.currentTimeMillis());
  l.setElapsedRealtimeNanos(SystemClock.elapsedRealtimeNanos());
  return l;
 }
 static ArrayList<double[]> ventanasDeGiros(ArrayList<Double> posiciones,double total,int sentido,float velocidad){
  Collections.sort(posiciones);
  ArrayList<double[]> ventanas=new ArrayList<>();
  double minimo=sentido<0?-total:0,maximo=sentido<0?0:total;
  double margen=Math.max(10,velocidad)*2;
  for(double giro:posiciones){
   // Dos posiciones antes del giro permiten también confirmar una curva.
   double inicio=Math.max(minimo,giro-margen),fin=Math.min(maximo,giro+margen);
   double[] anterior=ventanas.isEmpty()?null:ventanas.get(ventanas.size()-1);
   if(anterior!=null&&inicio<=anterior[1])anterior[1]=fin;
   else ventanas.add(new double[]{inicio,fin});
  }
  return ventanas;
 }
 void arrancaSimulacion(float kmh,double desde,boolean reves){
  arrancaSimulacion(kmh,desde,reves,false,-1);
 }
 static ArrayList<Double> posicionesDesdeGiro(ArrayList<double[]> giros,double[] distancias,int sentido,int indice){
  ArrayList<Double> posiciones=new ArrayList<>();
  for(double[] giro:giros){
   int i=(int)giro[0];
   if(indice<0||(i-indice)*sentido>=0)posiciones.add(distancias[i]*sentido);
  }
  return posiciones;
 }
 void arrancaSimulacion(float kmh,double desde,boolean reves,boolean porGiros,int indice){
  if(recording||!navigating||route.size()<2)return;
  paraSimulacion();
  simVel=(float)Math.max(.5,Math.min(20,kmh/3.6));
  simPaso1=reves?-1:1;
  simAlong=Math.max(0,desde);
  if(porGiros){
   ArrayList<double[]> giros=reves&&hayReves?turnsReves:turns;
   posicionesSim.addAll(posicionesDesdeGiro(giros,metrics.distance,simPaso1,indice));
   ventanasSim.addAll(ventanasDeGiros(posicionesSim,metrics.total(),simPaso1,simVel));
   if(ventanasSim.isEmpty())return;
   simAlong=ventanasSim.get(0)[0]*simPaso1;
   saltoSim=true;
  }
  // Sin rampa: el primer aviso ya se mide con la velocidad elegida.
  velocidadSuave=simVel;
  // Se empieza de cero, que los avisos ya dichos de la pasada anterior
  // callarian justo el que se quiere oir.
  warnedTurns.clear();upcomingTurn="";offRoute=false;farSince=0;fueraDesde=0;cercaDesde=0;
  olvidaSentido();
  // La Pro deja de vigilar tras la llegada: el simulacro vuelve a empezar.
  if(pro)llegada.reinicia();
  confirmaObservacion.reinicia();
  simulando=true;
  publicaEstado();
  simHandler.post(simPaso);
 }
 void paraSimulacion(){
  simHandler.removeCallbacksAndMessages(null);
  ventanasSim.clear();posicionesSim.clear();ventanaSim=posicionSim=0;esperaVozSim=0;saltoSim=false;
  if(!simulando)return;
  simulando=false;callaYa();velocidadSuave=0;
  publicaEstado();
 }
 @Override public void onLocationChanged(Location l){
  if(!active)return;
  // Simulando entran SOLO las de mentira; sin simular, ninguna de mentira.
  if(simulando!=SIM_PROVEEDOR.equals(l.getProvider()))return;
  // Posicion vieja: Android puede entregar una posicion guardada de hace
  // rato. Si tiene mas de 10 s no vale ni para guiar ni para grabar.
  if(esAntigua(l))return;
  if(LocationManager.GPS_PROVIDER.equals(l.getProvider())){ultimoFixGpsElapsed=SystemClock.elapsedRealtime();if(red!=null)sueltaRed();}
  actualizaVelocidad(l);
  boolean enReposo=(!pro||frenoSaltos)&&!simulando&&reposoPro.parado(
   l.getElapsedRealtimeNanos()/1_000_000L,l.hasAccuracy()?l.getAccuracy():0,
   l.hasSpeed()?l.getSpeed():Double.NaN,l.getLatitude(),l.getLongitude());
  if(recording&&!pausado)bateriaFixes++;
  if(mapaDesvio!=null&&recording&&!simulando&&(!navigating||route.size()<2)){
   mapaDesvio.posicionLibre(l.getLatitude(),l.getLongitude(),l.hasAccuracy()?l.getAccuracy():0,
    enReposo?0:velocidadSuave,SystemClock.elapsedRealtime()-l.getElapsedRealtimeNanos()/1_000_000L);
  }
  String liveMetrics="{}";
  // La Pro deja de vigilar la ruta en cuanto ha avisado de la llegada.
  if(navigating&&route.size()>1&&!(pro&&llegada.avisado())){
   boolean entradaAnterior=entradaAvisada;
   boolean wasOff=offRoute;
   int previousWarnings=warnedTurns.size();
   if(l.hasAccuracy()&&l.getAccuracy()<=60){
    NavigationMetrics.Projection position=metrics.project(l.getLatitude(),l.getLongitude(),sentido,l.getAccuracy()<=35&&!offRoute);
    ConfirmaRamal.Cruce candidato=!offRoute&&!reincorporando&&!position.ambiguous()&&position.distance()<=12?cruceProximo(position.along()):null;
    int ramal=confirmaRamal.muestra(candidato,sentido,l.getLatitude(),l.getLongitude(),
     l.getAccuracy(),l.getElapsedRealtimeNanos()/1_000_000L);
    observaCruceConfirmado(l,candidato);
    // Solo la Pro: la tolerancia no confirma un regreso ni perdona una salida equivocada. Solo evita
    // iniciar una alarma estando en el anillo de una rotonda conocida.
    if(pro&&!offRoute&&routeReached&&ramal>=0&&enAnilloDeRuta(l,position)){farSince=0;cercaDesde=0;ultimoDesvio=0;}
    else checkDeviation(l,ramal<0);
    if(pro&&wasOff&&!offRoute)metrics.esperaSentidoSubida();
    if(pro)notaDesvio(l,position,wasOff);
    desvioConMapa=mapaDesvio!=null&&!simulando;
    if(desvioConMapa){
     long reloj=SystemClock.elapsedRealtime(),edad=reloj-l.getElapsedRealtimeNanos()/1_000_000L;
     boolean fiable=edad>=0&&edad<=3000&&l.getAccuracy()>0&&l.getAccuracy()<=16&&!position.ambiguous()
       &&(offRoute?routeReached&&!enReposo&&position.distance()>Math.max(11,l.getAccuracy()+4):position.distance()<=12);
     String indicacion=mapaDesvio.posicion(sentido,reloj,new double[]{l.getLatitude(),l.getLongitude()},
       l.getAccuracy(),velocidadSuave,offRoute,fiable,position.along(),route,metrics.distance,reloj>=avisoRutaHasta);
     if(indicacion!=null&&offRoute&&reloj>=avisoRutaHasta){
      protegeAvisoRuta();pitidos(1,300,ToneGenerator.TONE_PROP_BEEP,100);
      // Al salir de la consulta ya se está avanzando. Una orden tardía no se reintenta.
      if(!habla(indicacion))fraseReintento=null;
     }
    }
    if(usaSentidoFuera())sigueFuera(l,position,wasOff);
    else{if(reincorporando)terminaVuelta();olvidaEntrada();entradaDicha=false;maxFuera=0;rastroFuera.clear();}   // apagado (tambien a mitad): todo de cero
    // Antes de los giros, que el lado de este mismo aviso ya salga bien.
    if(!enReposo&&!enParalelo&&!offRoute&&!position.ambiguous()&&l.getAccuracy()<=35&&position.distance()<=30)decideSentido(position.along(),l.getLatitude(),l.getLongitude());
    if(!enReposo&&!reincorporando&&entradaAnterior==entradaAvisada){
     int dichos=warnedTurns.size();
     checkTurns(l,position);
     checkCurvas(l,position,warnedTurns.size()!=dichos);
    }
    // El final de la ruta se dice (AvisoLlegada): una vez, y solo si de
    // verdad la has andado, que en una circular se empieza en el final.
    llegada.posicion(l.getLatitude(),l.getLongitude(),l.getAccuracy());
    if(!offRoute&&!reincorporando&&!position.ambiguous()&&l.getAccuracy()<=35&&position.distance()<=30){
     double total=metrics.total(),hecho=sentido>0?position.along():total-position.along();
     if(llegada.llega(hecho,total)){tonoBien();habla("Has llegado al final de la ruta");}
    }
    long now=SystemClock.elapsedRealtime();
    if(wasOff!=offRoute||previousWarnings!=warnedTurns.size())lastImportantAudio=now;
    if(offRoute||climbRejoinDirection!=sentido)climbRejoinAlong=Double.NaN;
    if(!offRoute&&!position.ambiguous()&&position.distance()<=30&&l.getAccuracy()<=35){
     if(wasOff){
      climbRejoinAlong=position.along();climbRejoinDirection=sentido;climbRejoinTime=now;
     }
     if(entradaAnterior==entradaAvisada)liveMetrics=updateNavigationMetrics(l,position,now);
    }else{inicioCurva=Double.NaN;metrics.pausePace();}
   }else{if(mapaDesvio!=null)mapaDesvio.senalMala();confirmaRamal.reinicia();confirmaObservacion.reinicia();checkDeviation(l,false);inicioCurva=Double.NaN;metrics.pausePace();}
  }
  // Con la hora de la MEDIDA y la velocidad del GPS (Doppler): ver TiempoEnMarcha.
  if(recording&&!pausado&&l.hasAccuracy())enMarcha.posicion(l.getLatitude(),l.getLongitude(),l.getAccuracy(),l.getElapsedRealtimeNanos()/1_000_000L,l.hasSpeed()?l.getSpeed():Double.NaN);
  convierteAltura(l);
  final Altura alt=ultimaAltura;  // una sola lectura: altura, error y hora de la misma muestra
  getSharedPreferences("tracking_live",MODE_PRIVATE).edit().putFloat("altMar",alt==null?-9999f:(float)alt.mar).putFloat("altError",alt==null?-1f:alt.error).putLong("altTiempo",alt==null?0L:alt.tiempo).putLong("tiempoMov",enMarcha.totalMs()).putString("metrics",liveMetrics).putFloat("lat",(float)l.getLatitude()).putFloat("lon",(float)l.getLongitude()).putFloat("accuracy",l.hasAccuracy()?l.getAccuracy():9999f).putLong("time",l.getTime()).putFloat("bearing",l.hasBearing()?l.getBearing():-1f).putFloat("speed",l.hasSpeed()?l.getSpeed():-1f).putLong("latBits",Double.doubleToRawLongBits(l.getLatitude())).putLong("lonBits",Double.doubleToRawLongBits(l.getLongitude())).putBoolean("active",active).putBoolean("recording",recording).putBoolean("navigating",navigating).putBoolean("guiando",navigating&&route.size()>1).putBoolean("simulando",simulando).putInt("giros",turns.size()).apply();
  if(!recording||pausado||!l.hasAccuracy()||l.getAccuracy()>35)return;
  boolean hayPunto=lastRecordedTime>0&&Double.isFinite(lastRecordedLat);
  double salto=hayPunto?l.distanceTo(makePreviousLocation()):0;
  long medida=l.getElapsedRealtimeNanos()/1_000_000L;
  if(!filtroGrabacion.acepta(medida,l.getAccuracy(),enReposo?0:l.hasSpeed()?l.getSpeed():Double.NaN,salto,hayPunto))return;
  try(FileWriter w=new FileWriter(file,true)){
   SimpleDateFormat fmt=new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss'Z'",Locale.US);
   fmt.setTimeZone(TimeZone.getTimeZone("UTC"));
   String time=fmt.format(new Date(l.getTime()));
   long hueco=l.getTime()-lastRecordedTime;
   // Una parada con posiciones válidas no es un hueco de GPS.
   boolean corta=cortaTrack(forzarCorte||filtroGrabacion.cortePendiente(),hayPunto,Math.min(hueco,20000),salto);
   if(corta&&lastRecordedTime>0)w.write("</trkseg><trkseg>\n");
   String ele=eleGpx(l);
   w.write("<trkpt lat=\""+l.getLatitude()+"\" lon=\""+l.getLongitude()+"\">"+(ele.isEmpty()?"":"<ele>"+ele+"</ele>")+"<time>"+time+"</time></trkpt>\n");
   // El MISMO corte que el GPX, «corta», y no una copia de la condicion sin
   // forzarCorte. Al reanudar una pausa se enciende forzarCorte: el GPX abria
   // tramo nuevo y el trazado de la pantalla no, asi que si parabas y seguias
   // en menos de 20 s y 100 m la linea roja unia el descanso con una recta.
   try(FileWriter pointsFile=new FileWriter(new File(getFilesDir(),"trazado-vivo.tsv"),true)){if(corta&&lastRecordedTime>0)pointsFile.write("\n");pointsFile.write(l.getLatitude()+"\t"+l.getLongitude()+"\n");}
   if(!corta&&lastRecordedTime>0&&Double.isFinite(lastRecordedLat))bateriaMetros+=l.distanceTo(makePreviousLocation());
   lastRecordedTime=l.getTime();lastRecordedLat=l.getLatitude();lastRecordedLon=l.getLongitude();
   forzarCorte=false;filtroGrabacion.guardado();
   points++;if(points%10==0)updateNotice();
   if(!errorGrabacion.isEmpty()){errorGrabacion="";updateNotice();}
  }catch(Exception ex){
   android.util.Log.e("TrabakutikGPS","No se pudo escribir el punto en el GPX",ex);
   if(errorGrabacion.isEmpty()){
    errorGrabacion="ERROR guardando GPX · comprueba el espacio libre";
    updateNotice();
   }
  }
 }
 // CORTAR EL TRACK SOLO CUANDO EL HUECO NO SE PUEDE HABER RECORRIDO. El
 // corte dice «aqui falta trozo» y pone el aviso de «el track tiene cortes»;
 // si salta por nada, el aviso deja de valer.
 //
 // Los 100 m fijos cortaban en coche. En el GPX del autor del 13 de
 // noviembre de 2026 -22 min, 20,4 km- salen DOS cortes y solo uno es de
 // verdad: el bueno son 78 s y 1.911 m sin posicion, un tunel; el falso son
 // 8 s y 177 m, que a 80 km/h es el coche yendo normal. 100 m a 80 km/h se
 // hacen en cuatro segundos y medio, asi que cualquier tropiezo del GPS en
 // carretera partia el track.
 //
 // La regla pasa a ser la de siempre en esta casa: por tiempo, no por
 // metros. Se corta si el hueco pasa de 20 s, o si el salto no cabe en el
 // tiempo que ha pasado. 40 m/s son 144 km/h, mas que cualquier carretera de
 // aqui; y el suelo de 100 m deja fuera los teletransportes del GPS parado o
 // andando, donde un salto asi nunca es un paseo.
 static final double VEL_IMPOSIBLE=40;
 static boolean cortaTrack(boolean forzar,boolean hayAnterior,long huecoMs,double salto){
  if(forzar)return true;
  if(!hayAnterior)return false;
  if(huecoMs>20000)return true;
  return salto>100&&salto>VEL_IMPOSIBLE*(huecoMs/1000.0);
 }
 Location makePreviousLocation(){Location p=new Location(LocationManager.GPS_PROVIDER);p.setLatitude(lastRecordedLat);p.setLongitude(lastRecordedLon);return p;}
 void endRecording(){
  if(!recording)return;
  try(FileWriter w=new FileWriter(file,true)){w.write("</trkseg></trk></gpx>\n");}
  catch(Exception e){android.util.Log.e("TrabakutikGPS","No se pudo cerrar GPX",e);}
  apuntaBateria(true);
  int gastado=bateriaInicio>=0&&bateriaNivel>=0?bateriaInicio-bateriaNivel:GASTO_SIN_LEER;
  gastoUltimo=textoGasto(SystemClock.elapsedRealtime()-bateriaDesde,gastado,bateriaMetros,bateriaFixes,bateriaCargando)
    +textoDesvio(desvioLecturas,desvioAccSuma,desvioAccMax,desvioDmax,desvioAvisos);
  escribeBateria("# termina · "+gastoUltimo);
  bateriaDesde=0;
  paraBaro();
  recording=false;GRABANDO=null;
  getSharedPreferences("tracking_live",MODE_PRIVATE).edit().putBoolean("recording",false).putString("gasto",gastoUltimo).apply();
 }
 void finish(){limpiaDesvio();paraSimulacion();navigating=false;acercarAlTrack=false;route.clear();getSharedPreferences("tracking_live",MODE_PRIVATE).edit().putBoolean("active",false).putBoolean("recording",false).putBoolean("navigating",false).putBoolean("guiando",false).putBoolean("simulando",false).apply();sueltaRed();if(active){manager.removeUpdates(this);active=false;}if(gpsWakeLock!=null&&gpsWakeLock.isHeld())gpsWakeLock.release();endRecording();ACTIVO=false;stopForeground(STOP_FOREGROUND_REMOVE);stopSelf();}
 @Override public void onDestroy(){limpiaDesvio();try{hiloAltura.shutdownNow();}catch(Exception ignored){}avisoHandler.removeCallbacks(refrescaAviso);callaYa();if(voz!=null){try{voz.stop();voz.shutdown();}catch(Exception ignored){}voz=null;vozLista=false;}if(active||recording)finish();ACTIVO=false;super.onDestroy();}
}
