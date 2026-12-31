"""Simula la marcha fuera de la ruta. Posiciones en metros inventadas, sin Android ni red."""
from pathlib import Path
import tempfile,subprocess
carpeta=Path('android/app/src/pro/java/com/trabakutik/gps')
pruebas="""package com.trabakutik.gps;
import java.util.*;
import static com.trabakutik.gps.GuiaDinamica.*;
class Marcha {
 static double[] p(double x,double y){return new double[]{y/111195.,x/111195.};}
 static void exige(boolean si,String msg){if(!si)throw new AssertionError(msg);}
 static final ArrayList<double[]> ruta=new ArrayList<>();
 static final double[] dist=new double[151];
 static {for(int i=0;i<dist.length;i++){ruta.add(p(100,i*10-500));dist[i]=10*i;}}
 static Solicitud marcha(GuiaDinamica g,int perfil,int sentido,int i,double acc){
  return g.posicion(perfil,sentido,1000+i*1000,p(5*i,0),acc,5,500,ruta,dist);
 }
 static Opcion vuelta(Solicitud q,int lado){
  // Via conectada hasta x=100 y luego salida norte o sur sobre el track.
  Meta m=q.metas().get(0);
  ArrayList<double[]> forma=new ArrayList<>(Arrays.asList(q.ultimo(),p(100,0),p(100,lado*25),m.punto()));
  return interpreta(q,m,forma,List.of(new Nudo(1,2,false)));
 }
 public static void main(String[] args){
  for(int lado:new int[]{1,-1})for(int perfil:new int[]{1,2}){
   GuiaDinamica g=new GuiaDinamica();int veces=0,consultas=0;
   for(int i=0;i<15;i++){
    Solicitud q=marcha(g,perfil,lado,i,5);
    if(q==null)continue;
    consultas++;
    exige(q.perfil()==perfil&&q.sentido()==lado,"perfil y sentido");
    Opcion o=vuelta(q,lado);
    exige(o!=null,"conexión sobre el track");
    String frase=g.confirma(q,List.of(o));
    if(consultas==1)exige(frase==null,"no hablar con una sola lectura");
    if(frase!=null){
     veces++;
     exige(frase.contains(lado==1?"izquierda":"derecha"),"lado desde el atajo "+frase);
    }
   }
   exige(veces==1,"un aviso por cruce, hubo "+veces+" en "+consultas+" consultas");
   exige(ruta.size()==151&&dist[50]==500,"GPX intacto");
  }
  System.out.println("OK: a pie y BTT en ambos sentidos, frase confirmada y sin repetir");
  // Dos alternativas opuestas, un cruce dudoso o un puente no justifican una orden.
  GuiaDinamica g=new GuiaDinamica();
  int veces=0;
  for(int i=0;i<15;i++){
   Solicitud q=marcha(g,1,1,i,5);if(q==null)continue;
   Opcion a=vuelta(q,1);
   Opcion b=new Opcion(a.camino(),a.metros(),a.cruce(),a.falta(),"gira a la derecha");
   exige(g.confirma(q,Arrays.asList(a,b))==null&&g.opciones().size()==2,"conflicto sin lado");
   exige(interpreta(q,q.metas().get(0),List.of(q.ultimo(),p(100,0),p(155,0)),List.of())==null,"cruce a otra altura");
   exige(interpreta(q,q.metas().get(0),List.of(q.ultimo(),p(100,0),p(100,25),q.metas().get(0).punto()),List.of(new Nudo(1,2,true)))==null,"rotonda o bifurcación dudosa");
   exige(!g.vigente(q,q.fecha()+5000,q.ultimo()),"cálculo vencido");
   exige(!g.vigente(q,q.fecha()+1500,p(0,200)),"cambio brusco");
   exige(g.vigente(q,q.fecha()+1000,p(i*5+5,0)),"resultado reciente");
   exige(g.confirma(q,List.of())==null&&g.opciones().isEmpty(),"sin cartografía");
   veces++;
  }
  exige(veces>=3,"recalcular al avanzar");
  for(int i=15;i<20;i++)exige(marcha(g,1,1,i,45)==null,"mala señal");
  for(int i=20;i<28;i++)exige(marcha(g,0,1,i,5)==null,"apagado");
  for(int i=0;i<12;i++)
   exige(g.posicion(2,1,1000+i*1000,p(0,0),5,0,500,ruta,dist)==null,"parado");
  Solicitud pasada=null;
  for(int i=0;i<10;i++){Solicitud q=marcha(g,1,1,i,5);if(q!=null)pasada=q;}
  exige(pasada!=null,"retoma tras la parada");
  g.reinicia();
  exige(!g.vigente(pasada,pasada.fecha(),pasada.ultimo()),"volver, detener o cambiar de ruta");
  exige(g.confirma(pasada,List.of(vuelta(pasada,1)))==null&&g.opciones().isEmpty(),"no reaparece el cálculo anterior");
  System.out.println("OK: sin mapa, cruces sin conexión, ramales enfrentados, posición dudosa, reinicio y parada");
  // Dos caminos a la izquierda desde EL MISMO nudo no son un lado inequívoco.
  g.reinicia();
  for(int i=0;i<15;i++){
   Solicitud q=marcha(g,2,1,i,5);if(q==null)continue;
   Opcion a=vuelta(q,1);
   Opcion b=new Opcion(Arrays.asList(q.ultimo(),p(100,0),p(85,10)),a.metros(),p(100,0),a.falta(),a.orden());
   exige(g.confirma(q,Arrays.asList(a,b))==null,"dos salidas distintas a un mismo lado");
  }
  // El servicio lee el cálculo anterior al siguiente fix sin esperar en el hilo del GPS.
  ControlDesvio control=new ControlDesvio(Runnable::run,q->List.of(vuelta(q,1)));
  int cantadas=0;
  for(int i=0;i<15;i++){
   String f=control.posicion(1,1,1,1000+i*1000,p(i*5,0),5,5,true,true,500,ruta,dist);
   if(f!=null){cantadas++;exige(f.contains("izquierda"),"única salida confirmada "+f);}
  }
  exige(cantadas==1&&!control.estado(15000,1).equals("{}"),"enlace visible y una orden");
  exige(control.estado(25000,1).equals("{}")&&control.estado(15000,2).equals("{}"),"caducidad y cambio de opción");
  control.posicion(1,1,1,16000,p(100,0),5,5,false,true,500,ruta,dist);
  exige(control.estado(16000,1).equals("{}"),"desaparece al volver");
  ArrayList<Runnable> cola=new ArrayList<>();
  ControlDesvio lento=new ControlDesvio(cola::add,q->List.of(vuelta(q,1)));
  for(int i=0;i<12;i++)
   exige(lento.posicion(2,1,1,i*1000,p(i*5,0),5,5,true,true,500,ruta,dist)==null,"no adelantar");
  exige(cola.size()==1,"no acumular tareas");
  lento.limpia();cola.get(0).run();
  lento.posicion(2,1,1,12000,p(60,0),5,5,true,true,500,ruta,dist);
  exige(lento.estado(12000,1).equals("{}"),"no recuperar un enlace antiguo");
  System.out.println("OK: bifurcación por el mismo lado, pantalla, voz y respuesta tardía");
 }
}"""
with tempfile.TemporaryDirectory() as d:
 p=Path(d)/'Marcha.java'
 p.write_text(pruebas,encoding='utf8')
 subprocess.run(['javac','-d',d,carpeta/'GuiaDinamica.java',carpeta/'ControlDesvio.java',p],check=True)
 subprocess.run(['java','-cp',d,'com.trabakutik.gps.Marcha'],check=True)
