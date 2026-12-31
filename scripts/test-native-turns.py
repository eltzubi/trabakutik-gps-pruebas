"""Ejecuta checkTurns de producción con posiciones simuladas, sin Android."""
from pathlib import Path
import subprocess,tempfile,sys,re
production=Path('android/app/src/main/java/com/trabakutik/gps')
src=(production/'TrackingService.java').read_text()
replay="--replay" in sys.argv
metrics=(production/'NavigationMetrics.java').read_text()
curva_bici=(production/'CurvaBici.java').read_text()
# Las subidas y las fuentes suenan con un tono propio, no con el pitido de
# los giros: con el mismo, en «solo pitidos» una subida sonaba igual que
# «giro a 50 m» y una fuente casi igual que «sin señal GPS».
avisos=src[src.index(' String updateNavigationMetrics('):]
avisos=avisos[:avisos.index('\n }\n')]
assert 'TONE_PROP_PROMPT' in avisos and 'pitidos(notice.beeps(),900)' not in avisos, \
    'los avisos de subida y de agua tienen que sonar con su propio tono'
if not replay: print('PASS: subidas y fuentes con tono propio, distinto del de los giros')
def method(signature):
 a=src.index(signature);start=src.index('{',a);depth=1;i=start+1
 while depth:
  depth += (src[i]=='{')-(src[i]=='}');i+=1
 return src[a:i]
turns=method(' void checkTurns(Location l,NavigationMetrics.Projection position)')
assert 'GiroActivity' not in src and 'abrePantallaGiro' not in turns
assert 'hablaGiro(' in turns and 'pitidos(' in turns
code='''package com.trabakutik.gps;
import java.util.*;
public class NativeTurnsTest {
 boolean acercarAlTrack=false;boolean entradaAvisada=false;boolean navigating=true,offRoute=false,routeReached=false;long farSince=0,cercaDesde=0;
 long avisoRutaHasta=0,lastImportantAudio=0;
 double alongPrevio=Double.NaN,alongAcum=0;ArrayList<double[]> route=new ArrayList<>(),turns=new ArrayList<>(),turnsReves=new ArrayList<>();boolean hayReves=false;Map<double[],String> hitosDeGiro=new HashMap<>(); Map<double[],String> frasesDeGiro=new HashMap<>();
 double inicioCurva=Double.NaN,maximoCurva=Double.NaN;long ultimoFixCurva=0;
 final ArrayList<double[]> ventanasSim=new ArrayList<>();
 HashSet<String> warnedTurns=new HashSet<>();String upcomingTurn="";int sentido=1;
 double ultimoProgresoGiro=Double.NaN;long ultimoProgresoGiroMs=0;double velocidadSuave=10;
 double movSentido=Double.NaN,latSentido=Double.NaN,lonSentido=Double.NaN,topeSentido=Double.POSITIVE_INFINITY;long tSentido=0;boolean frenoSaltos=true;
'''+re.search(r' static final double AVANCE_DECIDE_M=[^;]+;',src).group(0)+re.search(r' static final double FUERA_M=[^;]+;',src).group(0)+re.search(r' static final long RECUERDA_MS=[^;]+;',src).group(0)+re.search(r' long fueraDesde=0;boolean recordado=false;long ultimoDesvio=0;',src).group(0)+re.search(r' static volatile boolean sentidoFuera=[^\n]*',src).group(0)+re.search(r' int indiceEntrada=[^\n]*',src).group(0)+re.search(r' static final double ENTRADA_AVISO_S=[^\n]*',src).group(0)+re.search(r' static final double ENTRADA_M=[^;]+;',src).group(0)+re.search(r' static final double SEGUIDO_MIN=[^;]+;',src).group(0)+''.join(re.search(x,src).group(0) for x in (r' final ArrayList<double\[\]> curvas=[^;]+;',r' long ultimaVozCurva=[^;]+;',r' static final double FRASE_CURVA_S=[^;]+;',r' static final double MISMA_CURVA_M=[^;]+;'))+'''
 String fraseReintento=null;
 static class SystemClock {static long reloj=1000;static long elapsedRealtime(){return reloj;}}
 // La distancia de TiempoEnMarcha, que aqui no esta: la misma haversine.
 static class TiempoEnMarcha{static double metros(double la1,double lo1,double la2,double lo2){
  double R=6371000,dla=Math.toRadians(la2-la1),dlo=Math.toRadians(lo2-lo1);
  double a=Math.sin(dla/2)*Math.sin(dla/2)+Math.cos(Math.toRadians(la1))*Math.cos(Math.toRadians(la2))*Math.sin(dlo/2)*Math.sin(dlo/2);
  return 2*R*Math.asin(Math.sqrt(a));}}
 ArrayList<Integer> spoken=new ArrayList<>();int beeps=0;
 static class Location {double lat,lon;float acc=4; Location(double m){lat=m/111195.;lon=0;} Location(double m,float a){this(m);acc=a;} Location(double m,double off,float a){this(m);lon=off/111195.;acc=a;}double getLatitude(){return lat;}double getLongitude(){return lon;}boolean hasAccuracy(){return true;}float getAccuracy(){return acc;}}
 static class ToneGenerator{static final int TONE_PROP_ACK=2,TONE_PROP_BEEP=1;}
 void updateNotice(){}double posActual=Double.NaN,tresEn=Double.NaN;void pitidos(int n,int ms){beeps++;if(n==3&&Double.isNaN(tresEn))tresEn=posActual;}void pitidos(int n,int ms,int t){beeps++;}
 void pitidos(int n,int ms,int t,int volumen){require(t==ToneGenerator.TONE_PROP_BEEP&&volumen==100,"giro a volumen máximo");pitidos(n,ms);}
 ArrayList<String> dicho=new ArrayList<>();
 boolean pro=false;boolean vozEncola=true;boolean desvioConMapa=false;
 boolean habla(String s){if(!vozEncola)return false;dicho.add(s);try{spoken.add(Integer.parseInt(s.split("[ .]")[0]));}catch(NumberFormatException e){}return true;}
 void hablaGiro(String s,String siguiente){habla(s);if(!siguiente.isEmpty())habla(siguiente);}
 // Lo mismo que hace onLocationChanged con cada posicion, en el mismo orden.
 void checkDeviation(Location l){checkDeviation(l,false);}
 void mideDesvio(double d,double acc,long t){}
 void posicion(Location l){posicion(l,true);}
 void posicion(Location l,boolean decide){
  if(metrics.distance.length!=route.size())metrics.configure(route,Collections.emptyList());
  NavigationMetrics.Projection position=metrics.project(l.getLatitude(),l.getLongitude(),sentido,l.getAccuracy()<=35&&!offRoute);
  boolean wasOff=offRoute;
  checkDeviation(l);
  if(usaSentidoFuera())sigueFuera(l,position,wasOff);
  else{if(reincorporando)terminaVuelta();olvidaEntrada();entradaDicha=false;maxFuera=0;rastroFuera.clear();}
  if(decide&&!enParalelo&&!offRoute&&l.getAccuracy()<=35&&position.distance()<=30)decideSentido(position.along(),l.getLatitude(),l.getLongitude());
  if(reincorporando)return;
  int dichos=warnedTurns.size();
  checkTurns(l,position);
  checkCurvas(l,position,warnedTurns.size()!=dichos);
 }
 // Los lados anunciados, sin las repeticiones de las fases de un mismo giro.
 ArrayList<Integer> lados(){
  ArrayList<Integer> r=new ArrayList<>();
  for(int v:spoken)if(r.isEmpty()||r.get(r.size()-1)!=v)r.add(v);
  return r;
 }
 NavigationMetrics metrics=new NavigationMetrics();
 void checkTurns(Location l){
  if(metrics.distance.length!=route.size())metrics.configure(route,Collections.emptyList());
  checkTurns(l,metrics.project(l.getLatitude(),l.getLongitude(),sentido,l.getAccuracy()<=35&&!offRoute));
 }
 static final String[] ORDINALES={"","primera","segunda","tercera","cuarta","quinta","sexta","séptima","octava"};
 String fraseGiro(int lado,int tipo,String fase,double ahead){return ""+lado;}
 String fraseGiro(int lado,int tipo,String fase,double ahead,int salida){return ""+lado;}
'''+method(' String fraseGiro(int lado,int tipo,String fase,double ahead,int salida)').replace(' String fraseGiro(', ' String fraseReal(')+''.join(method(m) for m in (
 ' String fraseUnica(double[] giro,String fase,double ahead)',
 ' static double coste(double ahead)',
 ' boolean confirmaMarchaCurva(double along,boolean fiable)',
 ' void checkTurns(Location l,NavigationMetrics.Projection position)',
 ' void checkCurvas(Location l,NavigationMetrics.Projection position,boolean giroHablado)',
 ' String siguienteManiobra(ArrayList<double[]> turns,int actual,boolean usaReves,double along)',
 ' String giroSeguido(ArrayList<double[]> turns,int actual,boolean usaReves)',' String giroSeguidoPro(ArrayList<double[]> turns,int actual,boolean usaReves)',' int seguidoDe(ArrayList<double[]> turns,int actual)',' double seguido()',' double desentenderse()',' double entrada(double v)',' double avisoLargo()',' double avisoCorto()',' double avisoVoz()',' double avisoYa()',' double avisoCurva()',
 ' void decideSentido(double along,double lat,double lon)',' void decideSentido(double along)',' void ponSentido(int s)',
 ' void olvidaSentido()',' void tonoBien()',' void vuelveALaRuta()',' boolean usaSentidoFuera()',' boolean lejosDeVerdad(',' void sigueFuera(',' double[] rumboPropio(',' void avisaEntrada(',' void olvidaEntrada(',' int cruceDeEntrada(',' int haciaCruceParalelo(',' String conGiroSiguiente(',' double rumboRamal(',' static String fraseEntrada(',' static double difRumbo(',' static double rumboEntre(',' void confirmaVuelta(',' void callaLosDeDetras(',' void terminaVuelta()',
 ' static double[] puntoEn(ArrayList<double[]> ruta,double along)', ' static ArrayList<double[]> ventanasDeGiros(', ' static ArrayList<Double> posicionesDesdeGiro(',' void protegeAvisoRuta()',' String avisoSalida(Location l)',' void checkDeviation(Location l,boolean ramalEquivocado)',' double closest(double lat,double lon,double[] punto)', ' double closest(double lat,double lon)'))+'''
 // LAS CURVAS SOLAS, EN LA PRO: solo si hay que frenar, y sin pisar un cruce.
 // Recta de 300 m al norte y codo de 90 grados al este en el punto 60 (cada 5 m).
 static NativeTurnsTest codo(boolean pro){
  NativeTurnsTest c=new NativeTurnsTest();c.pro=pro;
  for(int m=0;m<=300;m+=5)c.route.add(new double[]{m/111195.,0});
  for(int m=5;m<=300;m+=5)c.route.add(new double[]{300/111195.,m/111195.});
  c.curvas.add(new double[]{60,1,0});return c;
 }
 static NativeTurnsTest baja(NativeTurnsTest c,double kmh,boolean reves){
  SystemClock.reloj=100000;c.velocidadSuave=kmh/3.6;
  for(double m=0;m<=590;m+=c.velocidadSuave){
   SystemClock.reloj+=1000;double t=reves?600-m:m;c.posActual=m;
   Location l=new Location(Math.min(300,t));l.lon=Math.max(0,t-300)/111195.;c.posicion(l);
  }
  return c;
 }
 static void curvasDeLaPro(){
  String der="Cuidado, curva a la derecha",izq="Cuidado, curva a la izquierda";
  for(double v:new double[]{4,8,12,18})require(!baja(codo(true),v,false).dicho.contains(der),"a "+v+" km/h no hay que frenar");
  for(double v:new double[]{30,40,60})require(Collections.frequency(baja(codo(true),v,false).dicho,der)==1,"a "+v+" km/h, una vez");
  require(baja(codo(true),40,true).dicho.contains(izq),"al reves, el otro lado");
  require(!baja(codo(false),60,false).dicho.contains(der),"la publica no la dice");
  // Con un cruce en la misma curva la anuncia el cruce.
  NativeTurnsTest c=codo(true);c.turns.add(new double[]{61,1,1,0,0});
  require(!baja(c,40,false).dicho.contains(der),"el cruce manda");
  // Un cruce poco antes: se oye el cruce y la curva no lo corta.
  c=codo(true);c.turns.add(new double[]{44,-1,1,0,0});baja(c,40,false);
  require(c.dicho.contains("-1"),"el cruce de antes se oye");
  // Una curva suave de 45 grados no se dice ni a 60.
  c=new NativeTurnsTest();c.pro=true;
  for(int m=0;m<=300;m+=5)c.route.add(new double[]{m/111195.,0});
  for(int m=5;m<=300;m+=5)c.route.add(new double[]{(300+m*.7071)/111195.,m*.7071/111195.});
  c.curvas.add(new double[]{60,1,0});
  require(!baja(c,60,false).dicho.contains(der),"45 grados no es una curva grande");
  // Con tiempo de frenar: la entrada queda a mas de cinco segundos a 40 y a 60 km/h.
  c=codo(true);c.metrics.configure(c.route,Collections.emptyList());
  double[] f=CurvaBici.mide(c.route,c.metrics.distance,60);
  require(Math.abs(f[0]-90)<3,"el codo mide 90: "+f[0]);
  for(double v:new double[]{40/3.6,60/3.6}){
   double falta=300;while(falta>0&&!CurvaBici.avisa(v,f[0],f[1],falta))falta-=1;
   require((falta-14)/v>5,"tiempo para frenar: "+falta/v);
  }
 }
 // T07, VOLVER A LA RUTA (31 dic 2026, docs/fichas/T07-volver-a-la-ruta.md). Recta de 300 m al este y,
 // en C (punto 30), la ruta sigue al norte o al sur. Se anda a 5 m/s, una posicion por segundo.
 static NativeTurnsTest cruceT07(boolean pro,boolean norte){
  NativeTurnsTest c=new NativeTurnsTest(){
   @Override String fraseGiro(int lado,int tipo,String fase,double ahead,int salida){
    return fraseReal(lado,tipo,fase,ahead,salida);
   }
  };
  c.pro=pro;c.hayReves=true;c.velocidadSuave=5;
  for(int x=0;x<=300;x+=10)c.route.add(new double[]{0,x/111195.});
  for(int y=10;y<=300;y+=10)c.route.add(new double[]{(norte?y:-y)/111195.,300/111195.});
  c.turns.add(new double[]{30,norte?-1:1,1,0,0});c.turnsReves.add(new double[]{30,norte?1:-1,1,0,0});
  return c;
 }
 static ArrayList<String> anda(NativeTurnsTest c,double[][] tramo){
  SystemClock.reloj=1000;
  for(int t=1;t<tramo.length;t++){
   double[] a=tramo[t-1],b=tramo[t];int n=Math.max(1,(int)(Math.hypot(b[0]-a[0],b[1]-a[1])/5));
   for(int i=0;i<n;i++){
    SystemClock.reloj+=1000;Location l=new Location(0);
    l.lon=(a[0]+(b[0]-a[0])*i/n)/111195.;l.lat=(a[1]+(b[1]-a[1])*i/n)/111195.;l.acc=5;c.posicion(l);
   }
  }
  return c.dicho;
 }
 static void anda1(NativeTurnsTest c,double[][] tramo,double v){anda1(c,tramo,v,5);}
 static void anda1(NativeTurnsTest c,double[][] tramo,double v,float acc){
  for(int t=1;t<tramo.length;t++){
   double[] a=tramo[t-1],b=tramo[t];int n=Math.max(1,(int)(Math.hypot(b[0]-a[0],b[1]-a[1])/v));
   for(int i=0;i<n;i++){
    SystemClock.reloj+=1000;Location l=new Location(0);
    l.lon=(a[0]+(b[0]-a[0])*i/n)/111195.;l.lat=(a[1]+(b[1]-a[1])*i/n)/111195.;l.acc=acc;c.posicion(l);
   }
  }
 }
 static void vueltaALaRuta(){
  String der="Al llegar a la ruta, gira a la derecha",izq="Al llegar a la ruta, gira a la izquierda";
  // El ejemplo del autor: la ruta gira a la IZQUIERDA en C; ataja por el sur y llega a C de frente, desde el este.
  double[][] frente={{0,0},{100,0},{100,-60},{400,-60},{400,0},{300,0},{300,200}};
  ArrayList<String> d=anda(cruceT07(true,true),frente);
  require(d.contains(der)&&!d.contains(izq),"de frente al cruce: derecha, no la izquierda de la lista "+d);
  // Para T07 usamos las frases reales del servicio, también en la batería y JUnit.
  require(!d.contains("Gira a la izquierda ahora"),"ni el giro de la lista al volver "+d);
  double[][] recto={{0,0},{100,0},{100,-90},{300,-90},{300,0},{300,200}};
  double[][] normal={{0,0},{300,0},{300,200}};
  for(double v:new double[]{1,1.4,5,11,20}){
   for(int signo:new int[]{1,-1}){
    for(double[][] camino:new double[][][]{normal,frente,recto}){
     NativeTurnsTest c=cruceT07(true,signo==1);c.velocidadSuave=v;
     double[][] recorrido=new double[camino.length][2];
     for(int i=0;i<camino.length;i++)recorrido[i]=new double[]{camino[i][0],signo*camino[i][1]};
     anda1(c,recorrido,v);
     int regreso=c.dicho.indexOf("De nuevo en la ruta");
     if(camino==normal){
      require(c.dicho.contains("Gira a la "+(signo>0?"izquierda":"derecha")+" ahora"),"falta giro normal "+c.dicho);
     }else{
      require(regreso>=0,"no vuelve "+c.dicho);
      if(camino==frente)require(c.dicho.contains(signo>0?der:izq),"lado desde el atajo "+c.dicho);
      else require(!c.dicho.contains(der)&&!c.dicho.contains(izq),"seguir de frente "+c.dicho);
      for(String x:c.dicho.subList(regreso,c.dicho.size()))
       require(!x.toLowerCase(Locale.ROOT).contains("gira a la"),"giro original tras el atajo a "+v+" m/s "+c.dicho);
     }
    }
   }
  }
  // El mismo lugar físico en otra pasada conserva su aviso, igual que al cambiar de ruta.
  {NativeTurnsTest c=cruceT07(true,true);anda(c,frente);
   require(c.indiceEntrada==30,"falta identificar la visita desde el atajo");
   for(int x=290;x>=0;x-=10)c.route.add(new double[]{300/111195.,x/111195.});
   for(int y=290;y>=0;y-=10)c.route.add(new double[]{y/111195.,0});
   for(int x=10;x<=300;x+=10)c.route.add(new double[]{0,x/111195.});
   c.turns.add(new double[]{150,-1,1,0,0});
   for(int y=10;y<=150;y+=10)c.route.add(new double[]{y/111195.,300/111195.});
   anda1(c,new double[][]{{300,200},{300,300},{0,300},{0,0},{300,0},{300,140}},5);
   require(c.warnedTurns.contains("1:3")&&c.dicho.contains("Gira a la izquierda ahora"),"segunda visita al mismo punto "+c.dicho);
   c.olvidaSentido();require(c.indiceEntrada==-1,"olvidar la visita al cambiar de ruta");}
  // Dinámica sin conexión confirmada. La predicción en línea recta no ordena un giro.
  {NativeTurnsTest c=cruceT07(true,true);c.desvioConMapa=true;
   anda(c,frente);
   for(String frase:c.dicho)require(!frase.toLowerCase(Locale.ROOT).contains("gira a la"),"sin conexión ni giro heredado "+c.dicho);
   require(c.indiceEntrada==30&&c.dicho.contains("De nuevo en la ruta"),"al volver recupera la guía");}
  // Con la marcha invertida, se llega por el sur y se sigue al oeste (izquierda).
  {NativeTurnsTest c=cruceT07(true,true);c.ponSentido(-1);
   anda(c,new double[][]{{300,300},{300,180},{380,180},{380,-100},{300,-100},{300,0},{100,0}});
   require(c.dicho.contains(izq)&&!c.dicho.contains("Gira a la derecha ahora"),"ramal al revés "+c.dicho);}
  // El siguiente cruce sí se toma. Esta vez también hay una maniobra en la entrada.
  for(int metros:new int[]{10,20,30})for(int acceso:new int[]{0,1,2}){
   // 0 desde el este, 1 recto desde el sur, 2 atajo paralelo a la salida del segundo giro.
   boolean paralelo=acceso==2,desdeSur=acceso==1;
   NativeTurnsTest c=cruceT07(true,true);c.velocidadSuave=1.4;
   int sig=30+metros/10;
   while(c.route.size()>sig+1)c.route.remove(c.route.size()-1);
   for(int x=310;x<=470;x+=10)c.route.add(new double[]{(metros+(paralelo?0:x-300))/111195.,x/111195.});
   c.turns.add(new double[]{sig,1,1,0,0});
   c.turnsReves.add(new double[]{sig,-1,1,0,0});
   int x=desdeSur?300:400;
   anda1(c,new double[][]{{0,0},{100,0},{100,-60},{x,-60},{x,0},{300,0},{300,metros}},1.4);
   require(c.warnedTurns.contains("1:3"),"el ahora tiene que llegar antes del segundo cruce a "+metros+" m desde "+acceso+" "+c.dicho);
   anda1(c,new double[][]{{300,metros},{460,metros+(paralelo?0:160)}},1.4);
   require(!c.dicho.contains("Vas en sentido inverso, los giros van corregidos"),"falsa inversión "+c.dicho);
   require(c.indiceEntrada==30&&c.warnedTurns.contains("1:3"),"faltó el segundo cruce "+c.dicho);
   if(!desdeSur&&metros<=20){
    String antes=(paralelo&&metros==10?der.replace("a la ruta","al cruce"):der)+" y enseguida a la derecha";
    require(c.dicho.contains(antes)&&c.dicho.indexOf(antes)<c.dicho.indexOf("Gira a la derecha ahora"),"anticipar el segundo "+c.dicho);
   }
   require(c.dicho.stream().anyMatch(x1->x1.startsWith(der))!=desdeSur&&!c.dicho.stream().anyMatch(x1->x1.contains("izquierda"))
     &&c.dicho.contains("Gira a la derecha ahora"),"derecha real a "+metros+" m desde "+acceso+" "+c.dicho);
   c.ponSentido(-1);require(c.indiceEntrada==-1,"al invertir se vuelve a considerar el cruce");
  }
  // Una lectura aislada mala no genera un giro mientras se va en paralelo.
  {NativeTurnsTest c=cruceT07(true,false);
   anda(c,new double[][]{{0,0},{50,0},{50,70},{170,70}});
   Location l=new Location(0);l.lat=20/111195.;l.lon=170/111195.;l.acc=50;SystemClock.reloj+=1000;c.posicion(l);
   require(!c.entradaDicha,"giro inventado con precisión de 50 m "+c.dicho);
   anda1(c,new double[][]{{170,70},{225,70},{225,0},{250,0}},5);
   require(c.dicho.contains(izq),"el salto no gasta el aviso posterior "+c.dicho);}
  require(d.indexOf(der)<d.indexOf("De nuevo en la ruta"),"el giro, antes de entrar "+d);
  require(!anda(cruceT07(false,true),frente).contains(der),"la publica, igual que antes");
  // Pasarse el cruce (la ruta sigue al sur) y volver a el desde el este: a la izquierda.
  d=anda(cruceT07(true,false),new double[][]{{0,0},{380,0},{300,0},{300,-200}});
  require(d.contains(izq)&&!d.contains(der),"pasarse y volver: izquierda "+d);
  // Volver a la ruta 30 m antes de C y seguir AL REVES: ningun giro con el sentido viejo ni uno de detras.
  d=anda(cruceT07(true,false),new double[][]{{0,0},{150,0},{150,60},{270,60},{270,0},{250,0},{100,0}});
  require(d.contains("Vas en sentido inverso, los giros van corregidos"),"confirma el sentido "+d);
  for(String s:d)require(!s.startsWith("Gira a")&&!s.startsWith("En "),"ningun giro al volver al reves: "+d);
  // El aviso, con tiempo pero no demasiado: unos 6 s antes de cruzar la ruta (andando despacio, en los ultimos
  // 16 m, para que llegue antes que «de nuevo en la ruta»), a 1, 5 y 20 m/s.
  for(double v:new double[]{1,5,20}){
   NativeTurnsTest c=cruceT07(true,false);c.velocidadSuave=v;
   SystemClock.reloj=1000;long cuando=-1,cruza=-1;double[][] tramo={{0,0},{60,0},{60,120},{150,120},{150,-40}};
   for(int t=1;t<tramo.length;t++){
    double[] a=tramo[t-1],b=tramo[t];int n=Math.max(1,(int)(Math.hypot(b[0]-a[0],b[1]-a[1])/v));
    for(int i=0;i<n;i++){
     SystemClock.reloj+=1000;double y=a[1]+(b[1]-a[1])*i/n;Location l=new Location(0);
     l.lon=(a[0]+(b[0]-a[0])*i/n)/111195.;l.lat=y/111195.;l.acc=5;int antes=c.dicho.size();c.posicion(l);
     if(cuando<0&&c.dicho.size()>antes&&c.dicho.get(c.dicho.size()-1).startsWith("Al llegar"))cuando=SystemClock.reloj;
     if(cruza<0&&t==4&&y<=0)cruza=SystemClock.reloj;
    }
   }
   double seg=(cruza-cuando)/1000.;
   require(cuando>0&&seg>=4&&seg*v<=Math.max(8*v,18)&&c.dicho.indexOf("De nuevo en la ruta")>c.dicho.indexOf(izq),"a "+v+" m/s el aviso llega "+seg+" s antes "+c.dicho);
  }
  // Entrando en DIAGONAL andando (36, 40, 45 grados), el giro llega antes que «de nuevo en la ruta» (revision GPT).
  for(double ang:new double[]{38,45,60}){
   NativeTurnsTest c=cruceT07(true,false);c.velocidadSuave=1;SystemClock.reloj=1000;
   double ex=150-60/Math.tan(Math.toRadians(ang));
   anda1(c,new double[][]{{0,0},{30,0},{30,60},{ex,60},{150+10*Math.cos(Math.toRadians(ang)),-10*Math.sin(Math.toRadians(ang))}},1);
   int a=c.dicho.indexOf(izq),b=c.dicho.indexOf("De nuevo en la ruta");
   require(a>=0&&a<b,"en diagonal a "+ang+" grados, el giro antes del regreso: "+c.dicho);
  }
  // Entrar de lado, pararse 40 s a mirar y seguir AL REVES: la parada no gasta el plazo y no sale ningun giro viejo.
  {NativeTurnsTest c=cruceT07(true,false);SystemClock.reloj=1000;
   anda1(c,new double[][]{{0,0},{150,0},{150,60},{270,60},{270,0}},5);
   Location l=new Location(0);l.lon=270/111195.;l.acc=5;c.velocidadSuave=0;
   for(int i=0;i<40;i++){SystemClock.reloj+=1000;c.posicion(l);}
   c.velocidadSuave=5;anda1(c,new double[][]{{270,0},{100,0}},5);
   require(c.dicho.contains("Vas en sentido inverso, los giros van corregidos"),"tras la parada confirma el sentido "+c.dicho);
   for(String x:c.dicho)require(!x.startsWith("Gira a")&&!x.startsWith("En "),"ningun giro viejo tras la parada: "+c.dicho);}
  // En diagonal (37 grados), a 2,2 m/s y con el GPS diciendo 30 m de precision: el regreso salta a 34 m de la
  // ruta y con 40 m de alcance no se veia la entrada (revision GPT, ronda 3).
  {NativeTurnsTest c=cruceT07(true,false);c.velocidadSuave=2.2;SystemClock.reloj=1000;double ang=37;
   double ex=150-100/Math.tan(Math.toRadians(ang));
   anda1(c,new double[][]{{0,0},{30,0},{30,100},{ex,100},{150+10*Math.cos(Math.toRadians(ang)),-10*Math.sin(Math.toRadians(ang))}},2.2,30);
   int a=c.dicho.indexOf(izq),b=c.dicho.indexOf("De nuevo en la ruta");
   require(a>=0&&a<b,"diagonal con GPS de 30 m: el giro antes del regreso "+c.dicho);}
  // EL ATAJO TUERCE DESPUES DEL AVISO. Dos tramos de la ruta, los dos hacia el norte, a x=0 y x=100. Voy hacia
  // el de x=0 (derecha), y antes de llegar me doy la vuelta hacia el de x=100 (izquierda): se corrige.
  {NativeTurnsTest c=new NativeTurnsTest();c.pro=true;c.hayReves=true;c.velocidadSuave=5;SystemClock.reloj=1000;
   double[][] r={{0,-200},{0,400},{500,400},{500,-400},{100,-400},{100,200}};
   for(int t=1;t<r.length;t++){double[] a=r[t-1],b=r[t];int n=(int)(Math.hypot(b[0]-a[0],b[1]-a[1])/10);
    for(int i=0;i<n;i++)c.route.add(new double[]{(a[1]+(b[1]-a[1])*i/n)/111195.,(a[0]+(b[0]-a[0])*i/n)/111195.});}
   c.route.add(new double[]{200/111195.,100/111195.});
   anda1(c,new double[][]{{0,-100},{0,-60},{50,-60},{50,0},{28,0},{100,0},{100,40}},5);
   int a=c.dicho.indexOf(der),b=c.dicho.indexOf(izq),e=c.dicho.indexOf("De nuevo en la ruta");
   require(a>=0&&b>a&&e>b,"primero derecha, al torcer izquierda, y despues el regreso: "+c.dicho);}
  // Entrar de lado, 60 s SIN SENAL y seguir al reves: el hueco no cuenta como tiempo andando.
  {NativeTurnsTest c=cruceT07(true,false);SystemClock.reloj=1000;
   anda1(c,new double[][]{{0,0},{150,0},{150,60},{270,60},{270,0}},5);
   SystemClock.reloj+=60000;{Location l=new Location(0);l.lon=268/111195.;l.acc=5;c.posicion(l);}
   require(c.reincorporando,"el corte de 60 s no gasta el plazo de una vez");
   anda1(c,new double[][]{{268,0},{100,0}},5);
   for(String x:c.dicho)require(!x.startsWith("Gira a")&&!x.startsWith("En "),"ningun giro viejo tras el corte: "+c.dicho);}
  // A 72 km/h, entrar de lado y tener el giro de la ruta a 30 m: se dice en la primera posicion ya en la ruta
  // (la del regreso vale de referencia; antes se esperaba una mas y el giro caia en el silencio).
  {NativeTurnsTest c=cruceT07(true,false);c.velocidadSuave=20;SystemClock.reloj=1000;
   anda1(c,new double[][]{{0,0},{150,0},{150,100},{270,100},{270,0}},20);
   Location l=new Location(0);l.lon=270/111195.;l.acc=5;SystemClock.reloj+=1000;c.posicion(l);
   int antes=c.dicho.size();
   l=new Location(0);l.lon=290/111195.;l.acc=5;SystemClock.reloj+=1000;c.posicion(l);
   boolean giro=false;for(int i=antes;i<c.dicho.size();i++)if(c.dicho.get(i).equals("1")||c.dicho.get(i).contains("derecha"))giro=true;   // «1» = el «ahora» del giro a la derecha
   require(giro,"a 72 km/h el giro a 30 m de la entrada sale a tiempo: "+c.dicho);}
  // Apagar el interruptor a mitad de la vuelta: los giros vuelven en la siguiente posicion.
  {NativeTurnsTest c=cruceT07(true,false);c.reincorporando=true;sentidoFuera=false;
   try{Location l=new Location(0);l.lon=100/111195.;l.acc=5;SystemClock.reloj+=1000;c.posicion(l);require(!c.reincorporando,"apagado a mitad");}finally{sentidoFuera=true;}}
  // Con el interruptor apagado, la Pro hace lo de antes.
  sentidoFuera=false;
  try{require(!anda(cruceT07(true,true),frente).contains(der),"interruptor apagado");}finally{sentidoFuera=true;}
  System.out.println("PASS: T07, el giro para volver a la ruta sale con tu rumbo y no se dicen giros con el sentido viejo");
 }
 static NativeTurnsTest setup(){NativeTurnsTest c=new NativeTurnsTest();for(int m=0;m<=300;m+=10)c.route.add(new double[]{m/111195.,0});c.turns.add(new double[]{10,-1,1});c.turns.add(new double[]{18,1,1});return c;}
 static NativeTurnsTest setup2(){NativeTurnsTest c=new NativeTurnsTest();for(int m=0;m<=300;m+=10)c.route.add(new double[]{m/111195.,0});c.turns.add(new double[]{7,-1,1});c.turns.add(new double[]{17,1,1});return c;}
 static void require(boolean b,String s){if(!b)throw new AssertionError(s);}
 // UN SALTO DE LA PROYECCION NO ES DAR LA VUELTA. Avanzas de 5 en 5 m y, en
 // una posicion, la proyeccion salta 50 m hacia atras (a la otra rama de una
 // curva): sin el filtro eso eran 30 m netos de retroceso y «vas en sentido
 // inverso», con los lados cambiados. Visto en la grabacion del autor del 14
 // de noviembre de 2026.
 // EL DESNIVEL CON UMBRAL Y EL FINAL DE UN CIRCUITO, en NavigationMetrics.
 // Con 2 m de baile en cada punto, la suma cruda inflaba el «quedan»; y al
 // volver a la salida de un circuito te daba otra vez la subida entera.
 static void desnivelYCircuito(){
  ArrayList<double[]> r=new ArrayList<>();
  for(int m=0;m<=1000;m+=10)r.add(new double[]{m/111195.,0,100+(m%20==0?2:0)+m*0.05});
  NavigationMetrics a=new NavigationMetrics();a.configure(r,Collections.emptyList());
  double q=a.gain(0,1);
  require(q>45&&q<56,"sube 50 m con 2 m de ruido: quedan unos 50, no "+Math.round(q));
  // Circuito: cuadrado de 250 m que acaba 90 m antes de la salida.
  ArrayList<double[]> c=new ArrayList<>();
  for(int s=0;s<=910;s+=10){int t=s%250,l=s/250;double x=l==0?t:l==1?250:l==2?250-t:0,y=l==0?0:l==1?t:l==2?250:250-t;
   c.add(new double[]{y/111195.,x/(111195*Math.cos(Math.toRadians(0))),100+(l==1?t*0.2:l==2?50:l==3?50-t*0.2:0)});}
  NavigationMetrics b=new NavigationMetrics();b.configure(c,Collections.emptyList());
  for(int k=c.size()-20;k<c.size();k++)b.project(c.get(k)[0],c.get(k)[1],1,true);
  NavigationMetrics.Projection fin=b.project(0,0,1,true);
  require(fin.along()>b.total()-5,"en la salida, al final del circuito, es el final: "+Math.round(fin.along()));
  require(b.gain(fin.along(),1)==0,"y no queda subida");
  NavigationMetrics e=new NavigationMetrics();e.configure(c,Collections.emptyList());
  require(e.project(0,0,1,true).along()<5,"al empezar, la salida es el km 0");
  // Pero si la llegada vuelve paralela a la salida (20 m) y quedan 90 m, una
  // lectura que cae en la salida no te da por llegado: te deja donde ibas.
  ArrayList<double[]> p=new ArrayList<>();
  double[][] esq={{0,0},{400,0},{400,100},{0,100},{0,20},{100,20}};
  for(int k=1;k<esq.length;k++){double[] A=esq[k-1],B=esq[k];int n=(int)Math.round(Math.hypot(B[0]-A[0],B[1]-A[1])/10);
   for(int u=(k==1?0:1);u<=n;u++)p.add(new double[]{(A[1]+(B[1]-A[1])*u/n)/111195.,(A[0]+(B[0]-A[0])*u/n)/111195.,100});}
  NavigationMetrics f=new NavigationMetrics();f.configure(p,Collections.emptyList());
  for(double x=-20;x<=10;x+=10)f.project((x<0?20+x*-1:20)/111195.,(x<0?0:x)/111195.,1,true);
  NavigationMetrics.Projection ref=f.project(20/111195.,10/111195.,1,true);
  NavigationMetrics.Projection salto=f.project(2/111195.,12/111195.,1,true);
  require(salto.along()>f.total()-150,"90 m antes de llegar, una lectura en la salida no es el km 0: "+Math.round(salto.along())+" (iba por "+Math.round(ref.along())+")");
  require(salto.along()<f.total()-30,"ni la llegada: "+Math.round(salto.along())+" de "+Math.round(f.total()));
  // Y siguiendo por la salida a pasos de 3 m, lo andado se suma y se llega.
  NavigationMetrics.Projection ult=salto;
  for(double x=15;x<=130;x+=3)ult=f.project(2/111195.,x/111195.,1,true);
  require(ult.along()>f.total()-5,"andando por la salida, se acaba llegando: "+Math.round(ult.along()));
  // Alejandote de la meta por la salida, retenido, no se llega nunca.
  NavigationMetrics g=new NavigationMetrics();g.configure(p,Collections.emptyList());
  for(double x=-20;x<=10;x+=10)g.project((x<0?20+x*-1:20)/111195.,(x<0?0:x)/111195.,1,true);
  g.project(20/111195.,10/111195.,1,true);
  NavigationMetrics.Projection lejos=g.project(2/111195.,200/111195.,1,true);
  for(double x=203;x<=290;x+=3)lejos=g.project(2/111195.,x/111195.,1,true);
  require(lejos.along()<g.total()-20,"alejandote de la meta no se llega: "+Math.round(lejos.along()));
 }
 // IDA Y VUELTA: el tramo que va hacia donde te mueves. Ida al norte por x=0,
 // vuelta al sur por x=8; se entra en y=300 pegado a la vuelta y se sube.
 static void idaYVuelta(){
  ArrayList<double[]> r=new ArrayList<>();
  for(int y=0;y<=1000;y+=10)r.add(new double[]{y/111195.,0,100});
  for(int y=1000;y>=0;y-=10)r.add(new double[]{y/111195.,8/111195.,100});
  NavigationMetrics m=new NavigationMetrics();m.configure(r,Collections.emptyList());
  NavigationMetrics.Projection first=m.project(300/111195.,6/111195.,1,true);
  require(first.ambiguous(),"Las dos pasadas son posibles con una sola posición");
  NavigationMetrics.Projection pr=null;
  for(int y=310;y<=420;y+=10)pr=m.project(y/111195.,6/111195.,1,true);
  require(Math.abs(pr.along()-420)<15,"va por la ida, km 0,42, no por la vuelta: "+Math.round(pr.along()));
  NavigationMetrics w=new NavigationMetrics();w.configure(r,Collections.emptyList());
  NavigationMetrics.Projection pw=null;
  for(double y=300;y<=360;y+=1.5)pw=w.project(y/111195.,6/111195.,1,true);
  require(Math.abs(pw.along()-360)<15,"andando (1,5 m por posicion) tambien va por la ida: "+Math.round(pw.along()));
  w.project(460/111195.,6/111195.,1,false);
  NavigationMetrics.Projection pb=w.project(361/111195.,6/111195.,1,true);
  require(Math.abs(pb.along()-361)<15,"tras una posicion mala sigue por la ida: "+Math.round(pb.along()));
 }
 // DOS GIROS SEGUIDOS SE DICEN JUNTOS: a 20 m, «y enseguida a la derecha»;
 // a 80 m, cada uno el suyo. Y al reves de la ruta, el siguiente es el de
 // atras y con el lado cambiado.
 static void avisosSonorosDeCruce(){
  NativeTurnsTest audio=new NativeTurnsTest();
  for(int m=0;m<=300;m+=10)audio.route.add(new double[]{m/111195.,0});
  audio.turns.add(new double[]{10,-1,1});
  for(int m=0;m<=99;m+=5)audio.posicion(new Location(m));
  require(audio.beeps>0&&!audio.dicho.isEmpty(),"el cruce mantiene la voz y los pitidos");
 }
 static void girosSeguidos(){
  NativeTurnsTest c=new NativeTurnsTest();for(int m=0;m<=300;m+=10)c.route.add(new double[]{m/111195.,0});
  c.turns.add(new double[]{10,-1,1});c.turns.add(new double[]{12,1,1});c.turns.add(new double[]{20,-1,1});
  c.metrics.configure(c.route,Collections.emptyList());
  require(c.giroSeguido(c.turns,0,false).equals(" y enseguida a la derecha"),"a 20 m se dicen juntos: '"+c.giroSeguido(c.turns,0,false)+"'");
  require(c.giroSeguido(c.turns,1,false).isEmpty(),"a 80 m no");
  require(c.giroSeguido(c.turns,2,false).isEmpty(),"el ultimo no tiene siguiente");
  c.sentido=-1;
  require(c.giroSeguido(c.turns,1,false).equals(" y enseguida a la derecha"),"al reves, el de atras con el lado cambiado: '"+c.giroSeguido(c.turns,1,false)+"'");
  require(c.giroSeguido(c.turns,0,false).isEmpty(),"al reves, el primero ya es el ultimo");
  require(c.giroSeguido(c.turns,1,true).equals(" y enseguida a la izquierda"),"con la lista de vuelta, el lado ya viene puesto");
  c.sentido=1;
  // Lo de las rotondas encadenadas es solo de la Pro (-Ppro=true); la publica no lo dice.
  c.turns.set(1,new double[]{12,1,5,3,0});
  require(c.giroSeguido(c.turns,0,false).isEmpty(),"la publica no anticipa la salida de una rotonda");
  c.turns.set(1,new double[]{12,1,1});
  c.pro=true;
  c.turns.set(1,new double[]{12,1,5,3,0});
  require(c.giroSeguido(c.turns,0,false).equals(" y enseguida, en la rotonda, toma la tercera salida"),
    "si después del giro hay una rotonda, se anticipa su salida");
  c.turns.set(0,new double[]{10,1,5,2,1});
  c.turns.set(1,new double[]{12,-1,1});
  require(c.giroSeguido(c.turns,0,false).equals(" y enseguida a la izquierda"),
    "la rotonda conserva el giro que la sigue");
  c.sentido=-1;
  require(c.giroSeguido(c.turns,1,true).equals(" y enseguida, en la rotonda, toma la segunda salida"),
    "en sentido inverso usa la salida calculada para ese sentido");
  require(c.giroSeguido(c.turns,1,false).isEmpty(),
    "la salida de ida no se anticipa al usar la lista de ida en sentido inverso");
  c.sentido=1;
  c.turns.set(0,new double[]{10,-1,1});
  c.turns.set(1,new double[]{12,1,5,0,0});
  c.checkTurns(new Location(5));
  require(!c.warnedTurns.contains("1:v"),"si no se pudo anticipar la salida, no se marca como anunciada");
  c.turns.set(1,new double[]{12,1,5,3,0});
  c.warnedTurns.clear();
  c.vozEncola=false;
  c.checkTurns(new Location(5));
  require(!c.warnedTurns.contains("1:v"),"si la voz rechaza la frase, la rotonda conserva su aviso");
  c.warnedTurns.clear();
  c.vozEncola=true;
  c.checkTurns(new Location(5));
  require(c.warnedTurns.contains("1:v"),"si se encola la frase completa, la rotonda ya tiene aviso previo");
  c.pro=false;c.warnedTurns.clear();c.turns.set(1,new double[]{12,1,1});
  // «Siguiente cruce a X» va pegado al «... ahora», asi que solo se dice de
  // lo que NO se va a anunciar solo: con 80 m por delante y la voz avisando
  // a 200, en unos segundos suena su propia frase y serian dos seguidas.
  require(c.siguienteManiobra(c.turns,1,false,120).isEmpty(),"no se adelanta lo que se avisa solo");
  // A 10 m/s, «desentenderse» es un minuto de marcha: 600 m. Por debajo no
  // se dice, que se va a avisar solo y serian dos frases pegadas.
  require(c.siguienteManiobra(c.turns,1,false,-90).isEmpty(),"290 m no son para desentenderse");
  require(c.siguienteManiobra(c.turns,1,false,-500).equals("Siguiente cruce a 700 metros"),"a 700 m si: ya puedes dejar de estar pendiente");
  require(c.siguienteManiobra(c.turns,2,false,200).isEmpty(),"sin maniobra después de la última");
  c.sentido=-1;
  require(c.siguienteManiobra(c.turns,2,false,820).equals("Siguiente cruce a 700 metros"),"distancia al volver");
  // A 10 m/s la escalera es 192 / 102 / 72 / 52 m: el primer pitido entre
  // 102 y 72, nada entre 72 y 52, y el «... ahora» de 52 para abajo. Con el
  // cruce en el metro 100: a 20 m quedan 80 (pitido), a 40 quedan 60 (nada)
  // y a 55 quedan 45 (ahora).
  NativeTurnsTest fases=setup();
  fases.checkTurns(new Location(20));
  fases.checkTurns(new Location(40));
  require(fases.beeps==1,"sin pitido intermedio");
  fases.checkTurns(new Location(55));
  fases.checkTurns(new Location(55));
  require(fases.beeps==2,"dos avisos sonoros, sin repetición");
  require(fases.dicho.stream().noneMatch(d->d.contains("Siguiente cruce")),
    "con el siguiente a 85 m no se adelanta nada: se va a avisar solo");
  // Y cuando el siguiente queda DE VERDAD lejos -mas que la voz-, se dice, y
  // una sola vez, pegado al «... ahora».
  NativeTurnsTest lejos=new NativeTurnsTest();
  for(int m=0;m<=900;m+=10)lejos.route.add(new double[]{m/111195.,0});
  lejos.turns.add(new double[]{10,-1,1});
  lejos.turns.add(new double[]{75,1,1});
  for(int m=0;m<=99;m+=5)lejos.posicion(new Location(m));
  require(lejos.dicho.stream().filter(d->d.contains("Siguiente cruce")).count()==1,
    "la distancia solo se dice con el ahora: "+lejos.dicho);
  // Andando de verdad: el aviso del primero lleva el segundo.
  // 30 m entre los dos: es SEGUIDO_M justo, asi que se dicen juntos, y
  // despues de pasar el primero el segundo todavia queda fuera del aviso
  // corto, que es cuando antes se repetia entero.
  NativeTurnsTest w=new NativeTurnsTest();for(int m=0;m<=300;m+=10)w.route.add(new double[]{m/111195.,0});
  w.turns.add(new double[]{10,-1,1});w.turns.add(new double[]{13,1,1});
  for(int m=0;m<=145;m+=5)w.posicion(new Location(m));
  boolean junto=false;for(String d:w.dicho)if(d.startsWith("-1")&&d.endsWith(" y enseguida a la derecha"))junto=true;
  require(junto,"al acercarte al primero se dicen los dos: "+w.dicho);
  // Y EL SEGUNDO NO SE REPITE ENTERO. Se comprobo el 23 de noviembre de 2026
  // sospechando lo contrario -que el giro nombrado en «y enseguida a la
  // derecha» se volvia a anunciar dos segundos despues y cortaba al primero,
  // porque los avisos de giro entran con QUEUE_FLUSH-. No pasa: al segundo
  // solo le queda su «ahora», que es la hora de girar. Queda escrito aqui
  // para que no se rompa sin que nadie se entere.
  long veces=w.dicho.stream().filter(d->d.equals("1")).count();
  require(veces==1,"el giro ya nombrado solo se dice otra vez en el «ahora»: "+w.dicho);
 }
 // «AHORA» ANTES DEL CRUCE: a 36 km/h (velocidadSuave 10), 52 m antes; y
 // andando, 20 m antes. Antes sonaba 12 m / 4 m antes del punto, es decir,
 // dentro de la maniobra.
 static void ahoraAntes(){
  for(double v:new double[]{10,1.2}){
   NativeTurnsTest c=new NativeTurnsTest();c.velocidadSuave=v;for(int m=0;m<=300;m+=10)c.route.add(new double[]{m/111195.,0});
   c.turns.add(new double[]{10,-1,1});
   for(int m=0;m<=110;m+=1){c.posActual=m;c.posicion(new Location(m));}
   double ya=c.avisoYa(),antes=100-c.tresEn;
   // CUATRO SEGUNDOS ANTES DE ENTRAR en el cruce, y la entrada son los
   // metros de entrada(v) de antes del punto: a 10 m/s, 12+4*10 = 52 m, y
   // andando 2,9+4,8 = 7,7 m, que el aviso corto recorta a 7,08 para dejarle
   // sus dos segundos. ANDANDO ERAN 20 M, el suelo viejo: diecisiete segundos
   // de adelanto, y el autor lo oyo como marcar de mas (30 de noviembre de
   // 2026). Antes eran dos segundos desde el PUNTO, y como la
   // frase tarda unos dos segundos en decirse y «ahora» va al final, la
   // palabra caia dentro del giro. El autor, el 24 de noviembre de 2026: «me
   // da la sensacion de que llega 3 o 4 segundos mas tarde, me lo indican en
   // plena curva; me gustaria cuatro o cinco segundos antes de entrar».
   require(Math.abs(ya-(v>5?52:7.08))<0.01,"adelanto a "+v+" m/s: "+ya);
   require(antes>=ya-1.01&&antes<=ya+0.01,"el «ahora» suena "+ya+" m antes, no encima: sono a "+antes+" m");
  }
 }
 // EL SIMULADOR PONE LA POSICION SOBRE LA RUTA, no cerca: si se desviara un
 // metro, la proyeccion y los avisos dejarian de ser los de verdad y lo que se
 // oye en casa no seria lo que se oye en la bici.
 static void rotundaConCurvaCercana(){
  NativeTurnsTest c=setup();
  c.metrics.configure(c.route,Collections.emptyList());
  c.turns.clear();
  c.turns.add(new double[]{10,1,5,2});
  c.turns.add(new double[]{12,-1,0});
  require(c.giroSeguido(c.turns,0,false).isEmpty(),"la salida de rotonda no se funde con la curva");
  c.checkTurns(new Location(99));
  require(c.avisoRutaHasta>SystemClock.elapsedRealtime(),"protege la locución de la salida");
 }
 static void simulacionPorGiros(){
  var ida=ventanasDeGiros(new ArrayList<>(Arrays.asList(10.,35.,210.)),220,1,1.4f);
  require(ida.size()==2,"une cruces cercanos y se salta el enlace largo");
  require(Arrays.equals(ida.get(0),new double[]{0,55}),"respeta el inicio y conserva ambos cruces");
  require(Arrays.equals(ida.get(1),new double[]{190,220}),"respeta el fin de ruta");
  var vuelta=ventanasDeGiros(new ArrayList<>(Arrays.asList(-10.,-35.,-210.)),220,-1,1.4f);
  require(Arrays.equals(vuelta.get(0),new double[]{-220,-190}),"en sentido inverso empieza por el último giro");
  require(Arrays.equals(vuelta.get(1),new double[]{-55,0}),"en vuelta une los cruces cercanos");
  var giros=new ArrayList<>(Arrays.asList(new double[]{1},new double[]{2},new double[]{3}));
  double[] distancias={0,100,300,3000,3500};
  var desdeFila=posicionesDesdeGiro(giros,distancias,1,2);
  var tramos=ventanasDeGiros(desdeFila,3500,1,5);
  require(desdeFila.equals(Arrays.asList(300.,3000.)),"empieza por el giro elegido");
  require(tramos.size()==2&&tramos.get(1)[0]-tramos.get(0)[1]==2660,"salta el enlace de 2,7 km");
  var desdeFilaVuelta=posicionesDesdeGiro(giros,distancias,-1,2);
  require(desdeFilaVuelta.equals(Arrays.asList(-100.,-300.)),"en vuelta sigue por los índices inferiores");

 }
 static void puntoSimulado(){
  ArrayList<double[]> r=new ArrayList<>();
  for(int m=0;m<=300;m+=10)r.add(new double[]{m/111195.,0});
  double[] p=puntoEn(r,0);
  require(p!=null&&Math.abs(p[0])<1e-9,"empieza en el primer punto");
  require(Math.abs(p[2])<0.01,"y mirando al norte, que es por donde va: "+p[2]);
  // En medio de un tramo, interpolado: 125 m son 12,5 puntos.
  p=puntoEn(r,125);
  require(Math.abs(TiempoEnMarcha.metros(0,0,p[0],p[1])-125)<0.5,"a 125 m del principio: "+TiempoEnMarcha.metros(0,0,p[0],p[1]));
  require(Math.abs(p[1])<1e-12,"y encima de la linea, no al lado");
  // Pasado el final no hay punto: ahi se para la simulacion sola.
  require(puntoEn(r,301)==null,"se acaba la ruta y se acaba la simulacion");
  require(puntoEn(r,299)!=null,"el ultimo metro todavia vale");
  // Hacia el otro lado, el rumbo es el contrario.
  ArrayList<double[]> sur=new ArrayList<>();
  for(int m=0;m<=300;m+=10)sur.add(new double[]{-m/111195.,0});
  require(Math.abs(puntoEn(sur,50)[2]-180)<0.01,"al sur, rumbo 180: "+puntoEn(sur,50)[2]);
  // Una ruta de un solo punto no se puede simular.
  ArrayList<double[]> corta=new ArrayList<>();corta.add(new double[]{0,0});
  require(puntoEn(corta,0)==null,"sin tramo no hay simulacion");
 }
 static void saltoNoEsVuelta(){
  NativeTurnsTest c=new NativeTurnsTest();
  double[] along={100,105,110,60,65,70,75};
  for(int k=0;k<along.length;k++)c.decideSentido(along[k],k*5/111195.,0);
  require(c.sentido==1,"un salto de 50 m habiendote movido 5 no cambia el sentido");
  // Y retroceder de verdad -moviendote lo mismo que retrocedes- si lo cambia.
  NativeTurnsTest d=new NativeTurnsTest();
  for(int k=0;k<10;k++)d.decideSentido(200-k*5,k*5/111195.,0);
  require(d.sentido==-1,"retroceder 45 m de verdad si es ir al reves");
  // Un salto de verdad: el GPS se va 60 m adelante y vuelve (T01, solo la Pro).
  for(boolean p:new boolean[]{false,true}){
   NativeTurnsTest s=new NativeTurnsTest();s.pro=p;s.velocidadSuave=1.4;SystemClock.reloj=1000;
   for(double a:new double[]{100,101.4,102.8,162,163,107,108.4}){SystemClock.reloj+=1000;s.decideSentido(a,a/111195,0);}
   require(s.sentido==(p?1:-1),"el salto de ida y vuelta "+(p?"no da":"da")+" la vuelta");
   if(!p)continue;
   NativeTurnsTest o=new NativeTurnsTest();o.pro=true;o.frenoSaltos=false;o.velocidadSuave=1.4;
   for(double a:new double[]{100,101.4,102.8,162,163,107,108.4}){SystemClock.reloj+=1000;o.decideSentido(a,a/111195,0);}
   require(o.sentido==-1,"apagado, vuelve al comportamiento de antes");
   for(double a=108.4;a>70;a-=1.4){SystemClock.reloj+=1000;s.decideSentido(a,a/111195,0);}
   require(s.sentido==-1,"volver andando de verdad si");
  }
 }
 // UNA RUTA DE IDA Y VUELTA POR EL MISMO SITIO: al cambiar de ruta en
 // marcha, la primera lectura tiene DOS proyecciones igual de buenas -el
 // tramo de ida y el de vuelta, a un metro una de otra- y puede anclarse al
 // que no es. Desde ahi la ventana la mantiene ahi y el navegador guia desde
 // el sitio equivocado toda la ruta. El autor, el 24 de noviembre de 2026:
 // «en el kilometro 28 me ha saltado gira a la derecha y no era cierto;
 // casualidad que al principio de la ruta he girado a la izquierda para
 // bajar a la presa», y «es como si se queda con la ruta anterior, no traza
 // por donde voy; he cambiado de ruta mas de una vez». Medido sobre su ruta
 // de Intxorta: 43,7 % del recorrido se superpone consigo mismo, y el km 28
 // cae encima del km 5,6.
 //
 // Lo que lo deshace es POR DONDE VAS: en la ida y en la vuelta se va en
 // sentidos opuestos. El rumbo de marcha no cambia porque cargues otra ruta,
 // asi que no se tira al reconfigurar.
 static void idaYVueltaMismoSitio(){
  // Ida de 0 a 1000 m y vuelta POR ENCIMA, exactamente la misma linea, que
  // es como se superpone la ruta del autor: a cero metros.
  ArrayList<double[]> ruta=new ArrayList<>();
  for(int m=0;m<=1000;m+=10)ruta.add(new double[]{m/111195.,0,100});
  for(int m=1000;m>=0;m-=10)ruta.add(new double[]{m/111195.,0,100});
  NavigationMetrics met=new NavigationMetrics();
  met.configure(ruta,Collections.emptyList());
  // Vas de vuelta: pasas por el metro 1400 del recorrido (o sea, 600 m de
  // los de ida, andando hacia atras). Dos lecturas para fijar el rumbo.
  met.project(600/111195.,0,1,true);
  met.project(590/111195.,0,1,true);
  double antes=met.project(580/111195.,0,1,true).along();
  require(antes>1200,"yendo de vuelta, la proyeccion esta en el tramo de vuelta: "+antes);
  // Y AHORA CAMBIA DE RUTA sin moverse del sitio: se reconfigura la misma.
  met.configure(ruta,Collections.emptyList());
  double despues=met.project(570/111195.,0,1,true).along();
  require(despues>1200,"tras cambiar de ruta sigue en el tramo de vuelta, no se va al de ida: "+despues);
  System.out.println("PASS: ida y vuelta por el mismo sitio, al cambiar de ruta no se ancla al tramo que no es");
 }
 static void metricsChecks(){
  ArrayList<double[]> line=new ArrayList<>();
  for(int m=0;m<=500;m+=10)line.add(new double[]{m/111195.,0,100+m*.10});
  NavigationMetrics metrics=new NavigationMetrics();
  metrics.configure(line,Collections.emptyList());
  require(Math.abs(metrics.gain(100,1)-40)<.01,"Remaining gain forwards");
  require(metrics.gain(100,-1)==0,"Reverse gain");
  // UNA SUBIDA ENTERA, UN AVISO. El autor: «no me gusta que cada 200 m esté
  // indicándome el desnivel y metros». La ventana de 200 m vuelve a cumplir
  // el 10% muchas veces en una cuesta larga y desigual, y antes cada vez que
  // volvia a cumplir soltaba un aviso.
  // Esta de prueba sube 2 km al 12% con un replano de 15 m en medio: eso no
  // parte la subida, porque se pierde menos de CLIMB_DROP.
  ArrayList<double[]> puerto=new ArrayList<>();
  for(int m=0;m<=2000;m+=10){
   double h=100+m*.12;
   if(m>900&&m<1100)h=100+900*.12-15;   // el replano
   puerto.add(new double[]{m/111195.,0,h});
  }
  NavigationMetrics mp=new NavigationMetrics();
  mp.configure(puerto,Collections.emptyList());
  ArrayList<String> dichos=new ArrayList<>();
  for(int m=0;m<=2000;m+=50){
   NavigationMetrics.Notice av=mp.nextNotice(m,1);
   if(av!=null)dichos.add(av.text());
  }
  require(dichos.size()==1,"una subida, un aviso (salieron "+dichos.size()+")");
  require(dichos.get(0).startsWith("Empieza una subida de"),dichos.get(0));
  require(dichos.get(0).contains("kil"),"de mas de un km se dice en kilometros: "+dichos.get(0));
  // Y el desnivel que dice es el de la subida entera, no el de 200 m.
  String txt=dichos.get(0);
  String num=txt.substring(txt.lastIndexOf(" y ")+3,txt.indexOf(" metros de desnivel"));
  require(Integer.parseInt(num)>=200,"el desnivel tiene que ser el de la subida entera: "+txt);
  // Un bajon de 40 m SI la parte en dos: ya no es la misma cuesta.
  ArrayList<double[]> dos=new ArrayList<>();
  for(int m=0;m<=2000;m+=10){
   double h=100+m*.12;
   if(m>900&&m<1100)h=100+900*.12-40;
   dos.add(new double[]{m/111195.,0,h});
  }
  NavigationMetrics md=new NavigationMetrics();
  md.configure(dos,Collections.emptyList());
  int cuantos=0;
  for(int m=0;m<=2000;m+=50)if(md.nextNotice(m,1)!=null)cuantos++;
  require(cuantos==2,"un bajon de 40 m parte la subida (salieron "+cuantos+")");
  // LA SUBIDA SE AVISA DONDE EMPIEZA LA CUESTA, NO 600 M ANTES (3 dic 2026, marca del autor en
  // «Zengotitagane, Axmakur y Andikoa»: el aviso saltaba en plena recta). Esta de prueba tiene 800 m
  // casi llanos (2 %) y despues 2 km al 12 %. La regla del kilometro la veia desde el metro ~220,
  // porque su ventana ya incluye la parte empinada; ahora tiene que esperar a donde la cuesta llega
  // al 3 % en 150 m, y no puede ir tampoco despues de la cuesta.
  ArrayList<double[]> rampa=new ArrayList<>();
  for(int m=0;m<=2800;m+=10)rampa.add(new double[]{m/111195.,0,m<=800?100+m*.02:100+800*.02+(m-800)*.12});
  NavigationMetrics mrp=new NavigationMetrics();
  mrp.configure(rampa,Collections.emptyList());
  int primero=-1;
  for(int m=0;m<=2800;m+=10)if(mrp.nextNotice(m,1)!=null){primero=m;break;}
  require(primero>=600&&primero<=800,"el aviso no sale en el llano ni despues de empezar la cuesta (salio en el metro "+primero+")");
  // Una subida tendida y constante (5 %), como Eibar-Elgeta, se sigue avisando en su principio.
  ArrayList<double[]> tendida5=new ArrayList<>();
  for(int m=0;m<=3000;m+=10)tendida5.add(new double[]{m/111195.,0,100+m*.05});
  NavigationMetrics mt5=new NavigationMetrics();
  mt5.configure(tendida5,Collections.emptyList());
  int primeroT=-1;
  for(int m=0;m<=3000;m+=10)if(mt5.nextNotice(m,1)!=null){primeroT=m;break;}
  require(primeroT>=0&&primeroT<=60,"una subida tendida se avisa en su principio (salio en el metro "+primeroT+")");
  // Un repecho pequeno no se canta: 300 m y 36 m de desnivel.
  ArrayList<double[]> repecho=new ArrayList<>();
  for(int m=0;m<=300;m+=10)repecho.add(new double[]{m/111195.,0,100+m*.12});
  NavigationMetrics mr=new NavigationMetrics();
  mr.configure(repecho,Collections.emptyList());
  int chicos=0;
  for(int m=0;m<=300;m+=50)if(mr.nextNotice(m,1)!=null)chicos++;
  require(chicos==0,"un repecho de 36 m no es una subida");
  // UNA SUBIDA LARGA Y TENDIDA (17 nov 2026): 4 km al 6%, como de Eibar a
  // Elgeta, nunca llega al 10% en 200 m y no se decia. Ahora si, una vez.
  ArrayList<double[]> tendida=new ArrayList<>();
  for(int m=0;m<=4000;m+=10)tendida.add(new double[]{m/111195.,0,100+m*.06});
  NavigationMetrics mte=new NavigationMetrics();
  mte.configure(tendida,Collections.emptyList());
  ArrayList<String> tend=new ArrayList<>();
  for(int m=0;m<=4000;m+=50){NavigationMetrics.Notice av=mte.nextNotice(m,1);if(av!=null)tend.add(av.text());}
  require(tend.size()==1,"una subida larga y tendida se avisa una vez (salieron "+tend.size()+")");
  require(tend.get(0).startsWith("Empieza una subida de 4,0 kil"),tend.get(0));
  require(tend.get(0).endsWith(" metros de desnivel")&&!tend.get(0).contains("por ciento"),"sin porcentaje, distancia y desnivel: "+tend.get(0));
  // Y un llano que sube poco (2%) sigue sin ser una subida.
  ArrayList<double[]> llano=new ArrayList<>();
  for(int m=0;m<=4000;m+=10)llano.add(new double[]{m/111195.,0,100+m*.02});
  NavigationMetrics mll=new NavigationMetrics();
  mll.configure(llano,Collections.emptyList());
  int enLlano=0;for(int m=0;m<=4000;m+=50)if(mll.nextNotice(m,1)!=null)enLlano++;
  require(enLlano==0,"un 2% no es una subida");
  // UNA SUBIDA QUE EMPIEZA JUNTO A UN CRUCE. Mientras se canta un giro no se
  // piden avisos, y si los 100 m de antes de la subida caian todos en la
  // ventana del giro, pasado el arranque ya no se ofrecia y no se decia nunca.
  // Ahora vale hasta 60 m despues del arranque; mas alla, no.
  for(int dir:new int[]{1,-1}){
   ArrayList<double[]> vaguada=new ArrayList<>();
   for(int m=0;m<=2000;m+=10)vaguada.add(new double[]{m/111195.,0,100+Math.abs(m-1000)*.18});
   NavigationMetrics mv=new NavigationMetrics();
   mv.configure(vaguada,Collections.emptyList());
   for(int m=200;m>=10;m-=10)
    require(mv.nextNotice(1000-dir*m,dir)==null,"no anticipar una subida en la bajada, sentido "+dir);
   require(mv.nextNotice(1000+dir*30,dir)!=null,"avisar al empezar a subir, sentido "+dir);
   require(mv.nextNotice(1000+dir*40,dir)==null,"un aviso por subida");
  }
  NavigationMetrics mt=new NavigationMetrics();
  mt.configure(puerto,Collections.emptyList());
  require(mt.nextNotice(40,1)!=null,"recien empezada la subida todavia se avisa");
  // PASADOS 60 M DEL ARRANQUE SE DICE LO QUE QUEDA (1 de diciembre de 2026).
  // Antes «pasados 60 m del arranque ya no» y «volver lejos del inicio no
  // recupera el aviso»: la subida se perdia para siempre. El autor aparco a
  // 87 y 123 m del principio de dos rutas, entro ya dentro de la subida y no
  // oyo nada con 440-470 m de desnivel por delante. Ahora se dice lo que queda,
  // una sola vez (la clave es la misma que la del aviso del principio).
  NavigationMetrics mt2=new NavigationMetrics();
  mt2.configure(puerto,Collections.emptyList());
  NavigationMetrics.Notice enCurso=mt2.nextNotice(80,1);
  require(enCurso!=null&&enCurso.text().startsWith("Subida en curso: quedan 1,9 kil"),
    "pasados 60 m del arranque se dice lo que queda: "+(enCurso==null?"nada":enCurso.text()));
  require(enCurso.text().endsWith(" metros de desnivel")&&!enCurso.text().contains("por ciento"),"sin porcentaje: "+enCurso.text());
  require(mt2.nextNotice(90,1)==null,"no repite la subida en curso");
  NavigationMetrics mt3=new NavigationMetrics();
  mt3.configure(puerto,Collections.emptyList());
  NavigationMetrics.Notice recup=mt3.nextNotice(80,1,12);
  require(recup!=null&&recup.text().startsWith("Empieza una subida"),"recupera la subida tras volver al pie y esperar a la voz");
  require(mt3.nextNotice(90,1,12)==null,"no repite la subida recuperada");
  NavigationMetrics vueltaTarde=new NavigationMetrics();
  vueltaTarde.configure(puerto,Collections.emptyList());
  NavigationMetrics.Notice tarde=vueltaTarde.nextNotice(150,1,100);
  require(tarde!=null&&tarde.text().startsWith("Subida en curso"),
    "volver lejos del inicio dice lo que queda: "+(tarde==null?"nada":tarde.text()));
  NavigationMetrics cima=new NavigationMetrics();
  cima.configure(puerto,Collections.emptyList());
  require(cima.nextNotice(cima.total(),1,12)==null,"nada una vez en la cima");
  // Con menos de 300 m tambien se dice lo que queda (lo pidio el autor), hasta 100 m.
  NavigationMetrics cerca=new NavigationMetrics();
  cerca.configure(puerto,Collections.emptyList());
  NavigationMetrics.Notice nc150=cerca.nextNotice(1850,1);
  require(nc150!=null&&nc150.text().startsWith("Subida en curso: quedan 150 metros y "),
    "con 150 m por delante se dice lo que queda: "+(nc150==null?"nada":nc150.text()));
  require(cima.nextNotice(1950,1)==null,"a 50 m de la cima ya no merece un aviso");
  // Dentro de una subida, en los dos sentidos, y con lo que queda de verdad:
  // 500 m y unos 90 de desnivel (18%).
  for(int dir:new int[]{1,-1}){
   ArrayList<double[]> va=new ArrayList<>();
   for(int m=0;m<=2000;m+=10)va.add(new double[]{m/111195.,0,100+Math.abs(m-1000)*.18});
   NavigationMetrics mc=new NavigationMetrics();
   mc.configure(va,Collections.emptyList());
   NavigationMetrics.Notice nc=mc.nextNotice(1000+dir*500,dir);
   require(nc!=null&&nc.text().startsWith("Subida en curso: quedan 500 metros y "),
     "en curso, sentido "+dir+": "+(nc==null?"nada":nc.text()));
   String tx=nc.text();
   int resto=Integer.parseInt(tx.substring(tx.indexOf(" y ")+3,tx.indexOf(" metros de desnivel")));
   require(resto>=80&&resto<=100,"lo que queda de desnivel es lo que queda, sentido "+dir+": "+tx);
   require(tx.endsWith(" metros de desnivel"),"y sin porcentaje, sentido "+dir+": "+tx);
   require(mc.nextNotice(1000+dir*520,dir)==null,"no repite, sentido "+dir);
  }
  long eta=-1;
  for(int i=0;i<=60;i++)eta=metrics.eta(i*2,1,i*2/111195.,0,100000+i*1000,true);
  require(Math.abs(eta-190000)<1,"ETA from real movement");
  metrics.pausePace();
  eta=metrics.eta(120,1,120/111195.,0,185000,true);
  require(eta==-1,"Long pause hides ETA");
  metrics.eta(122,1,122/111195.,0,186000,true);
  eta=metrics.eta(124,1,124/111195.,0,187000,true);
  require(Math.abs(eta-188000)<1,"Pause not included in ETA");

  ArrayList<double[]> loop=new ArrayList<>(line);
  for(int m=490;m>=0;m-=10)loop.add(new double[]{m/111195.,0,100});
  metrics.configure(loop,Collections.emptyList());
  metrics.project(440/111195.,0,1,true);
  require(Math.abs(metrics.project(450/111195.,0,1,true).along()-450)<.01,"Keep outbound leg");
  for(int m=460;m<=500;m+=10)metrics.project(m/111195.,0,1,true);
  require(Math.abs(metrics.project(490/111195.,0,1,true).along()-510)<.01,"Take return after turnaround");

  ArrayList<double[]> parallel=new ArrayList<>();
  for(double[] p:new double[][]{{0,0},{500,0},{500,20},{0,20}})parallel.add(new double[]{p[0]/111195.,p[1]/111195.,100});
  NavigationMetrics.Water water=new NavigationMetrics.Water("Fuente",100/111195.,20/111195.,true);
  metrics.configure(parallel,Collections.singletonList(water));
  require(metrics.nextNotice(0,1)==null,"Source on another nearby branch must stay quiet");
  require(metrics.nextNotice(800,1).text().contains("aproximada"),"Source on the return can be announced");

  line.get(20)[2]=Double.NaN;
  metrics.configure(line,Collections.emptyList());
  require(Double.isNaN(metrics.gain(100,1)),"Altitude gap cannot invent gain");
  require(Double.isFinite(metrics.gain(300,1)),"Earlier gap does not hide subsequent gain");
 }
 static void curvasCercanas(){
  NativeTurnsTest c=setup();
  c.turns.clear();
  c.turns.add(new double[]{10,-1,0,0,0,1});
  c.turns.add(new double[]{12,1,0,0,0,1});
  // CINCO SEGUNDOS ANTES DE ENTRAR EN LA CURVA, no diez metros fijos. Aqui
  // la velocidad es 10 m/s, asi que avisoCurva() son 12+50 = 62 m: la curva
  // del metro 100 se canta a partir del metro 38 y NO antes.
  for(int m:new int[]{10,22,30})c.checkTurns(new Location(m));
  require(c.dicho.isEmpty(),"La curva no se canta a 70 m, que son siete segundos: "+c.dicho);
  c.checkTurns(new Location(40));
  require(c.dicho.equals(Arrays.asList("El camino gira a la izquierda")),
    "a 60 m de la curva, cinco segundos antes de entrar: "+c.dicho);
  // La segunda del par espera a ser la de delante: hasta entonces manda la
  // primera. No se adelanta con «siguiente curva» porque se va a cantar
  // sola en unos segundos.
  for(int m:new int[]{60,80,100,108})c.checkTurns(new Location(m));
  require(c.dicho.equals(Arrays.asList("El camino gira a la izquierda","El camino gira a la derecha")),"Dos curvas cercanas: "+c.dicho);
  require(c.beeps==0,"El aviso de curva nuevo tiene una sola locución");
  System.out.println("PASS: la curva se canta cinco segundos antes de entrar, una locución por curva");
  c=setup();c.turns.clear();c.turns.add(new double[]{10,-1,0,0,0,1});
  for(int m:new int[]{55,70,85,101,103})c.checkTurns(new Location(m,25));
  require(c.dicho.equals(Arrays.asList("El camino gira a la izquierda")),"Con 25 m de precisión y lectura pasada 1 m avisa una vez: "+c.dicho);

  c=setup();
  c.turns.clear();
  c.turns.add(new double[]{10,-1,0,0,0,1});
  c.checkTurns(new Location(95));
  c.checkTurns(new Location(96));
  c.checkTurns(new Location(98,50));
  require(c.dicho.isEmpty(),"Sin confirmar marcha o con señal imprecisa no se canta");
 }
 static void entradaDeRuta(){
  NativeTurnsTest c=setup();
  require(c.avisoSalida(new Location(-400)).equals("Estás fuera de ruta. A 400 metros hacia el norte está la salida de la ruta"),"distancia y rumbo hacia el inicio");
  NativeTurnsTest enlace=setup();
  enlace.route.clear();
  enlace.route.add(new double[]{150/111195.,-4000/111195.});
  enlace.route.add(new double[]{150/111195.,4000/111195.});
  require(enlace.avisoSalida(new Location(0)).contains("4000 metros"),"al empezar da la distancia a la salida");
  enlace.acercarAlTrack=true;
  require(enlace.avisoSalida(new Location(0)).equals("Estás fuera de ruta. A 150 metros hacia el norte está la nueva ruta"),"al cambiar proyecta al interior del tramo");
  require(c.avisoSalida(new Location(400)).equals("Estás fuera de ruta. A 400 metros hacia el sur está la salida de la ruta"),"rumbo al sur");
  for(int k=0;k<12;k++){c.checkDeviation(new Location(-400));SystemClock.reloj+=1000;}
  require(c.dicho.equals(Arrays.asList("Estás fuera de ruta. A 400 metros hacia el norte está la salida de la ruta")),"no interrumpir la salida: "+c.dicho);
  c=setup();
  c.checkDeviation(new Location(50,80,5));
  require(c.dicho.isEmpty(),"Estar fuera al empezar no anuncia entrada");
  c.checkDeviation(new Location(50,0,5));
  c.checkDeviation(new Location(60,0,5));
  require(Collections.frequency(c.dicho,"Ya estás en la ruta")==1,"La entrada se anuncia una sola vez");
  c.entradaAvisada=false;c.routeReached=false;c.dicho.clear();
  c.checkDeviation(new Location(100,0,5));
  require(c.dicho.equals(Arrays.asList("Ya estás en la ruta")),"Al cambiar de ruta vuelve a anunciar");
 }
 public static void main(String[] args){
  entradaDeRuta();puntoSimulado();simulacionPorGiros();rotundaConCurvaCercana();saltoNoEsVuelta();desnivelYCircuito();idaYVuelta();girosSeguidos();avisosSonorosDeCruce();ahoraAntes();System.out.println("PASS: el «ahora» suena cuatro segundos antes de entrar en el cruce");System.out.println("PASS: dos giros a menos de 30 m se dicen juntos");
  System.out.println("PASS: el desnivel con umbral de 5 m y el final de un circuito");
  System.out.println("PASS: un salto de la proyeccion no es dar la vuelta");System.out.println("PASS: el simulador pone la posicion encima de la ruta y para al acabarla");
  metricsChecks();
  idaYVueltaMismoSitio();
  curvasCercanas();
  NativeTurnsTest late=setup();late.checkTurns(new Location(60));
  require(late.spoken.equals(Arrays.asList(-1)),"First fix in phase 1 still speaks");
  late.checkTurns(new Location(72));require(late.spoken.size()==1,"Late turn voice is deduplicated");
  NativeTurnsTest c=setup();c.checkTurns(new Location(0));require(c.spoken.equals(Arrays.asList(-1)),"Debe anunciar solo la izquierda próxima, no la derecha posterior: "+c.spoken);require(c.upcomingTurn.startsWith("Izquierda"),c.upcomingTurn);
  c.checkTurns(new Location(0));require(c.spoken.size()==1,"No repetir la misma fase");
  // Sin navegar no se avisa nada (revision del 1 de diciembre de 2026): el doble
  // tenia navigating=true fijo y quitar esa guarda no rompia ninguna prueba.
  c=setup();c.navigating=false;c.checkTurns(new Location(0));
  require(c.spoken.isEmpty()&&c.beeps==0&&c.dicho.isEmpty(),"sin navegar, ni voz ni pitidos: "+c.dicho);
  // Una rotonda que se cruza RECTO, sin numero de salida, no se avisa; con el
  // lado de salida SI. Quitar la guarda «rectaSinNumero» no rompia ninguna prueba.
  c=setup();c.turns.clear();c.turns.add(new double[]{10,0,5,0,1});c.checkTurns(new Location(85));
  require(c.dicho.isEmpty()&&c.beeps==0,"rotonda recta sin numero: callada: "+c.dicho);
  c=setup();c.turns.clear();c.turns.add(new double[]{10,1,5,0,0});c.checkTurns(new Location(85));
  require(!c.dicho.isEmpty()||c.beeps>0,"la misma rotonda con salida a un lado si se avisa");
  c=setup();c.sentido=-1;c.checkTurns(new Location(280));require(c.spoken.equals(Arrays.asList(-1)),"En inverso, la derecha próxima se convierte en izquierda: "+c.spoken);
  c=setup();c.checkTurns(new Location(145));require(c.upcomingTurn.startsWith("Derecha"),"Un giro ya pasado no debe tapar el siguiente");
  // Dos cruces dentro de la misma ventana, uno detras y otro delante: manda
  // el que viene. Con el criterio de «el mas cercano a 15 m» ganaba el de
  // atras y el de delante no se avisaba.
  c=setup2();c.checkTurns(new Location(95));require(c.upcomingTurn.startsWith("Derecha"),"Un cruce 25 m atras no debe tapar al que viene a 75 m: "+c.upcomingTurn);
  // Pero el que acabas de cruzar si manda: para eso esta el suelo negativo
  // de la ventana, para no perder el pitido del propio cruce.
  c=setup2();c.checkTurns(new Location(75));require(c.spoken.equals(Arrays.asList(-1)),"El cruce recien pasado debe seguir sonando: "+c.spoken);
  // CON MALA SEÑAL TAMBIEN SE AVISA. El corte estaba en 22 m y bajo arbolado
  // la precision normal es de 25 a 45: el autor se quedaba sin avisos justo
  // con el movil en el bolsillo y el cielo tapado, que es cuando los necesita.
  for(float acc:new float[]{4,25,40,59}){
   c=setup();c.checkTurns(new Location(0,acc));
   require(c.spoken.equals(Arrays.asList(-1)),"con "+acc+" m de precision tiene que avisar: "+c.spoken);
  }
  // Pero una posicion de 70 m de error es basura y no vale para decidir.
  c=setup();c.checkTurns(new Location(0,70));
  require(c.spoken.isEmpty(),"con 70 m no se avisa: "+c.spoken);

  // LA RUTA AL REVES, CON LA PAGINA DORMIDA. Lo que le paso al autor el 13 de
  // noviembre de 2026: hizo al reves una ruta de ayer y le canto todos los
  // giros al lado contrario. La pagina, dormida con la pantalla apagada, no
  // mandaba el sentido; aqui NO se manda ninguno a proposito: el servicio
  // tiene que darse cuenta solo. La ruta sube 300 m al norte con una
  // izquierda grabada en el metro 100 y una derecha en el 180, asi que
  // volviendo hay que oir primero izquierda (la derecha del 180) y luego
  // derecha (la izquierda del 100).
  c=setup();
  for(int m=300;m>=0;m-=10)c.posicion(new Location(m,6));
  require(c.sentido==-1,"el servicio tiene que ver que vas al reves sin que se lo diga la pagina");
  require(c.lados().equals(Arrays.asList(-1,1)),"al reves, los lados van cambiados: "+c.lados()+" "+c.dicho);
  require(c.dicho.contains("Vas en sentido inverso, los giros van corregidos"),"y hay que decirlo: "+c.dicho);
  // Y ESTO ES EL FALLO QUE TENIA, para que la prueba de arriba tenga dientes:
  // sin decidir el sentido, los dos giros salen al lado de enfrente.
  NativeTurnsTest viejo=setup();
  for(int m=300;m>=0;m-=10)viejo.posicion(new Location(m,6),false);
  require(viejo.lados().equals(Arrays.asList(1,-1)),"el fallo de la 4.9.17 era este: "+viejo.lados());

  // VOLVER A LA RUTA. El autor: «al volver no me ha indicado que entra en
  // ruta, solo al salir». Sale a 40 m, vuelve a 13 y se queda ahi.
  // Lejos de los dos giros (100 y 180 m), para que lo que suene sea la
  // vuelta y no un cruce.
  c=setup();SystemClock.reloj=1000;
  c.posicion(new Location(250,0,5));
  require(c.routeReached,"llegar a la ruta");
  for(int k=0;k<5;k++){SystemClock.reloj+=1500;c.posicion(new Location(250,40,5));}
  require(c.offRoute&&c.dicho.contains("Atención, fuera del recorrido"),"tiene que avisar al salir: "+c.dicho);
  int antesBeeps=c.beeps;
  for(int k=0;k<5;k++){SystemClock.reloj+=1500;c.posicion(new Location(250,13,5));}
  require(!c.offRoute&&c.dicho.contains("De nuevo en la ruta"),"y al volver, aunque te quedes a 13 m: "+c.dicho);
  // Y SUENA. Iba muda mientras que salirse lleva cuatro pitidos; en el coche
  // una frase sola se pierde, y el autor no la oyo.
  require(c.beeps>antesBeeps,"la vuelta a la ruta tambien tiene que sonar");
  // Pegado a la ruta, sin esperar los cuatro segundos.
  c=setup();SystemClock.reloj=1000;c.posicion(new Location(250,0,5));
  for(int k=0;k<5;k++){SystemClock.reloj+=1500;c.posicion(new Location(250,40,5));}
  require(c.offRoute,"fuera");
  SystemClock.reloj+=1500;c.posicion(new Location(250,4,5));
  require(!c.offRoute&&c.dicho.contains("De nuevo en la ruta"),"a 4 m se dice ya: "+c.dicho);
  // Con buena precisión, 14 m aún es margen; 19 m confirmado ya avisa.
  c=setup();SystemClock.reloj=1000;c.posicion(new Location(250,0,5));
  for(int k=0;k<8;k++){SystemClock.reloj+=1500;c.posicion(new Location(250,14,5));}
  require(!c.offRoute,"a 14 m del track no salta");
  for(int k=0;k<5;k++){SystemClock.reloj+=1500;c.posicion(new Location(250,30,5));}
  require(c.offRoute,"a 30 m si");
  // UN SEGUNDO AVISO, UNO SOLO: a mas de 50 m y tras 4 segundos.
  int veces=0;for(String t:c.dicho)if(t.startsWith("Sigues fuera"))veces++;
  require(veces==0,"a 30 m no se recuerda");
  for(int k=0;k<50;k++){SystemClock.reloj+=1500;c.posicion(new Location(250,70,5));}
  veces=0;for(String t:c.dicho)if(t.startsWith("Sigues fuera"))veces++;
  require(veces==1,"lejos, un recordatorio y solo uno: "+veces);
  // La captura del autor: empezar ya a 19 m, precision 4 m, sin entrada previa.
  c=setup();SystemClock.reloj=1000;
  for(int k=0;k<5;k++){c.checkDeviation(new Location(250,19,4));SystemClock.reloj+=1000;}
  require(c.offRoute&&c.dicho.stream().anyMatch(t->t.endsWith(" está la salida de la ruta")),"19 m desde el arranque: "+c.dicho);
  c.checkDeviation(new Location(250,5,4));
  require(!c.offRoute&&c.dicho.contains("De nuevo en la ruta"),"regreso tras empezar fuera");
  // Un hueco largo no equivale a cuatro segundos de posiciones fuera.
  c=setup();SystemClock.reloj=1000;c.checkDeviation(new Location(250,19,4));
  SystemClock.reloj+=3000;c.checkDeviation(new Location(250,19,4));
  SystemClock.reloj+=30000;c.checkDeviation(new Location(250,19,4));require(!c.offRoute,"hueco GPS no confirma");
  SystemClock.reloj+=3999;c.checkDeviation(new Location(250,19,4));require(!c.offRoute,"antes de cuatro segundos");
  SystemClock.reloj+=1;c.checkDeviation(new Location(250,19,4));require(c.offRoute,"cuatro segundos validos confirman");
  SystemClock.reloj=1000;

  curvasDeLaPro();
  vueltaALaRuta();
  System.out.println("PASS Java: giro proximo, voz unica, inverso, giro pasado, cruce atras, cruce recien pasado, avisos con mala señal, ruta al reves sin la pagina y vuelta a la ruta");
 }
}'''
if replay:
 code=code.replace(' void updateNotice(){}',method(' void actualizaVelocidad(Location l)')+' void updateNotice(){}')
 code=code.replace('float acc=4;', 'float acc=4,speed=0; boolean hasSpeed(){return true;} float getSpeed(){return speed;}')
 code=code.replace('String fraseGiro(int lado,int tipo,String fase,double ahead,int salida){return ""+lado;}',
     method(' String fraseGiro(int lado,int tipo,String fase,double ahead,int salida)').replace(
         'int salida){','int salida){metrosAviso=ahead;',1))
 code=code.replace('double posActual=', 'double metrosAviso=Double.NaN; double posActual=')
 code=code.replace('  checkTurns(l,position);', '  if(l.getAccuracy()<=60)checkTurns(l,position);')
 # --pro: como la Pro. En el fichero, el tipo 90 es una curva sola y el 93 una herradura sola («cs»).
 if '--pro' in sys.argv: code=code.replace('boolean pro=false;','boolean pro=true;')
 code=code.replace('dicho.add(s);try', 'dicho.add(s); System.out.printf(Locale.ROOT,"%d\\t%s\\t%s%n",SystemClock.reloj-1000,Double.isFinite(metrosAviso)?String.format(Locale.ROOT,"%.1f",metrosAviso):"-",s); metrosAviso=Double.NaN; try')
 code=code.replace('public static void main(String[] args){', r"""void leeGiro(Scanner input,ArrayList<double[]> list){
  double[] g={input.nextInt(),input.nextInt(),input.nextInt(),input.nextInt(),input.nextInt()};
  String[] textos=input.nextLine().split("\\t",2);
  String hito=textos[0].trim();
  if((pro||g[2]==7)&&textos.length==2&&!textos[1].trim().isEmpty())frasesDeGiro.put(g,textos[1].trim());
  if(g[2]>=90)(list==turns?curvas:curvasReves).add(new double[]{g[0],g[1],g[2]-90});
  else {
   list.add(g);
   if(!hito.isEmpty())hitosDeGiro.put(g,hito.substring(0,Math.min(45,hito.length())));
  }
 }
 public static void main(String[] args) throws Exception {
  NativeTurnsTest c=new NativeTurnsTest();
  c.velocidadSuave=0;
  c.hayReves=true;
  try(Scanner input=new Scanner(new java.io.File(args[0])).useLocale(Locale.ROOT)){
   int points=input.nextInt();
   for(int i=0;i<points;i++)c.route.add(new double[]{input.nextDouble(),input.nextDouble()});
   for(ArrayList<double[]> list:Arrays.asList(c.turns,c.turnsReves)){
    int count=input.nextInt();
    for(int i=0;i<count;i++)c.leeGiro(input,list);
   }
   while(input.hasNextLong()){
    SystemClock.reloj=1000+input.nextLong();
    Location l=new Location(0);
    l.lat=input.nextDouble();l.lon=input.nextDouble();l.acc=input.nextFloat();l.speed=input.nextFloat();
    c.actualizaVelocidad(l);
    c.posicion(l);
   }
  }
 }
 public static void unitTests(String[] args){""")
if '--generate-junit' in sys.argv:
 dest=Path('android/app/src/test/java/com/trabakutik/gps/NativeTurnsTest.java')
 dest.parent.mkdir(parents=True,exist_ok=True)
 code=code.replace(' public static void main(String[] args){',' @org.junit.Test public void checks(){main(new String[0]);}\n public static void main(String[] args){')
 dest.write_text(code)
 print('Generado test JUnit con checkTurns de producción')
 sys.exit(0)
# --saca <fichero>: deja el arnes de la repeticion para scripts/simula-campo.py, sin ejecutarlo.
if replay and '--saca' in sys.argv:
 Path(sys.argv[sys.argv.index('--saca')+1]).write_text(code+'\n'+re.sub(r'^(package|import) .*;\n', '', metrics+'\n'+curva_bici, flags=re.M))
 sys.exit(0)
if replay:
 with tempfile.TemporaryDirectory() as d:
  # El lanzador Java compila las dos clases juntas desde un solo archivo.
  p=Path(d)/'NativeTurnsTest.java'
  p.write_text(code+'\n'+re.sub(r'^(package|import) .*;\n', '', metrics+'\n'+curva_bici, flags=re.M))
  subprocess.run(['java',str(p),str(Path(sys.argv[sys.argv.index('--replay')+1]).resolve())],check=True)
 sys.exit(0)
with tempfile.TemporaryDirectory() as d:
 p=Path(d)/'NativeTurnsTest.java';p.write_text(code)
 metrics_file=Path(d)/'NavigationMetrics.java'
 metrics_file.write_text(metrics)
 curva_file=Path(d)/'CurvaBici.java';curva_file.write_text(curva_bici)
 subprocess.run(['javac','-d',d,str(p),str(metrics_file),str(curva_file)],check=True)
 subprocess.run(['java','-cp',d,'com.trabakutik.gps.NativeTurnsTest'],check=True)
# Run regression cases in the existing APK validation step.
import runpy
runpy.run_path('tests/regression_tracking.py',run_name='__main__')
