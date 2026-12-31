package com.trabakutik.gps;

import java.util.*;
import java.util.concurrent.*;
import static com.trabakutik.gps.GuiaDinamica.*;

/** El servicio consume las respuestas en el siguiente fix válido. Nunca se espera al mapa.
 * Solo una consulta en curso. El motor local comparte el bloqueo con la descarga de cuadros. */
final class ControlDesvio {
    interface Buscador { List<Opcion> busca(Solicitud q) throws Exception; }
    private record Respuesta(Solicitud q, List<Opcion> opciones) {}
    private record Vista(long t,int revision,String texto,String json) {}
    private final GuiaDinamica guia=new GuiaDinamica();
    private final Executor hilo;
    private final Buscador buscador;
    private volatile Vista vista;
    private volatile Respuesta lista;
    private volatile boolean ocupado;
    private double origen=Double.NaN;
    private int revision=-1;
    private boolean fuera;
    private final Ritmo ritmo=new Ritmo();

    // La velocidad de una sola lectura no identifica la actividad. Exigimos tiempo y
    // desplazamiento coherente. Una bicicleta que se frena en una rampa sigue siendo bici.
    static final class Ritmo {
        int perfil=AMBOS, candidato;
        long desde, ultimo=-1, biciHasta=-1;
        double[] inicio, anterior;
        void limpia(){
            perfil=AMBOS;candidato=0;inicio=anterior=null;ultimo=biciHasta=-1;
        }
        void mide(long t,double[] punto,double precision,double v){
            if(ultimo>=0&&(t<=ultimo||t-ultimo>180000))limpia();
            if(perfil==BTT&&t>biciHasta)perfil=AMBOS;
            long dt=t-ultimo;
            boolean salto=anterior!=null&&dt>0&&dt<=4000&&
                distancia(anterior,punto)>Math.max(10,2*v*dt/1000.+precision);
            if(ultimo<0||dt>4000||salto){inicio=null;candidato=0;}
            anterior=punto;ultimo=t;
            if(salto||!(v>=0.7&&v<=20&&precision>0&&precision<=16)){
                inicio=null;return;
            }
            int tipo=v>=3.5?BTT:v<=2.15?PIE:AMBOS;
            if(tipo==AMBOS){inicio=null;if(perfil==PIE)perfil=AMBOS;return;}
            if(tipo==BTT&&perfil==PIE)perfil=AMBOS;
            if(inicio==null||tipo!=candidato){
                candidato=tipo;inicio=punto;desde=t;return;
            }
            double segundos=(t-desde)/1000.;
            if(segundos<(tipo==BTT?5:9))return;
            double metros=distancia(inicio,punto);
            if(metros>=Math.max(precision,segundos*(tipo==BTT?2.6:0.65))&&
               (tipo==BTT||metros<=segundos*2.7)){
                if(tipo==BTT){perfil=BTT;biciHasta=t+180000;}
                else if(t>biciHasta)perfil=PIE;
            }
            inicio=punto;desde=t;
        }
    }
    int perfil(){return ritmo.perfil;}
    String automatica(int sentido,long ahora,double[] punto,double precision,double velocidad,
                       boolean desviado,boolean fiable,double metro,List<double[]> ruta,double[] acumulado,
                       boolean vozLibre){
        if(revision!=0){limpia();revision=0;}
        if(fiable)ritmo.mide(ahora,punto,precision,velocidad);
        return posicion(perfil(),0,sentido,ahora,punto,precision,velocidad,desviado,fiable,
                        metro,ruta,acumulado,vozLibre);
    }

    ControlDesvio(Executor hilo,Buscador buscador){this.hilo=hilo;this.buscador=buscador;}
    void limpia(){ritmo.limpia();terminaDesvio();}
    private void terminaDesvio(){
        vista=null; lista=null; guia.reinicia(); origen=Double.NaN; fuera=false;
    }
    void malaSenal(){vista=null; lista=null; guia.corta();}
    private Vista actual(long t,int rev){
        Vista v=vista;
        return v!=null&&v.revision==rev&&t>=v.t&&t-v.t<=8000?v:null;
    }
    String estado(long t,int rev){Vista v=actual(t,rev);return v==null?"{}":v.json;}
    String aviso(long t,int rev){Vista v=actual(t,rev);return v==null?"":v.texto;}

    String posicion(int modo,int rev,int sentido,long ahora,double[] punto,double precision,double velocidad,
                    boolean desviado,boolean fiable,double metro,List<double[]> ruta,double[] acumulado){
        return posicion(modo,rev,sentido,ahora,punto,precision,velocidad,desviado,fiable,metro,ruta,acumulado,true);
    }
    private String posicion(int modo,int rev,int sentido,long ahora,double[] punto,double precision,double velocidad,
                    boolean desviado,boolean fiable,double metro,List<double[]> ruta,double[] acumulado,boolean vozLibre){
        if(revision!=rev){limpia();revision=rev;}
        if(!desviado||modo==0){
            if(fuera)terminaDesvio();
            if(modo!=0&&fiable)origen=metro;
            return null;
        }
        fuera=true;
        if(!fiable||!Double.isFinite(metro)){malaSenal();return null;}
        if(!Double.isFinite(origen))origen=metro;
        // A 3-4 s entre lecturas el siguiente cálculo ya toca. Leer primero el anterior
        // y validar su sesión, sentido, perfil y desplazamiento antes de reemplazarlo.
        String voz=null;
        Respuesta r=lista;
        if(r!=null){
            lista=null;
            if(r.q.perfil()==modo&&r.q.sentido()==sentido&&guia.vigente(r.q,ahora,punto)){
                voz=guia.confirma(r.q,r.opciones,distancia(r.q.ultimo(),punto),vozLibre);
                try{vista=representa(r.q.fecha(),rev,guia.opciones());}
                catch(Exception invalido){vista=null;voz=null;}
            }else if(guia.acepta(r.q)){vista=null;guia.descarta();}
        }
        Solicitud nueva=guia.posicion(modo,sentido,ahora,punto,precision,velocidad,origen,ruta,acumulado);
        if(guia.opciones().isEmpty()){vista=null;voz=null;}
        if(nueva!=null&&!ocupado){
            ocupado=true;
            hilo.execute(()->{
                List<Opcion> opciones=Collections.emptyList();
                try{opciones=busca(nueva);}
                catch(Exception | LinkageError sinMapa){/* Sin una respuesta válida no se propone un lado. */}
                finally{lista=new Respuesta(nueva,opciones);ocupado=false;}
            });
        }
        return voz;
    }
    static Solicitud para(Solicitud q,int modo){
        return new Solicitud(q.fecha(),modo,q.sentido(),q.velocidad(),q.rumbo(),q.precision(),q.huella(),q.metas(),q.sesion());
    }
    // A ritmo incierto no se acepta que una alternativa ciclista sea una escalera a pie.
    // Comprobar la geometría completa, no solo el nombre del giro o los extremos.
    private List<Opcion> busca(Solicitud q)throws Exception{
        if(q.perfil()!=AMBOS)return buscador.busca(q);
        List<Opcion> pie=buscador.busca(para(q,PIE));
        if(pie.isEmpty())return Collections.emptyList();
        List<Opcion> bici=buscador.busca(para(q,BTT));
        List<Opcion> comunes=new ArrayList<>();
        for(Opcion a:pie)for(Opcion b:bici){
            if(!Objects.equals(a.orden(),b.orden())||Math.abs(a.metros()-b.metros())>6||
                a.camino().size()!=b.camino().size())continue;
            boolean igual=true;
            for(int i=0;i<a.camino().size();i++){
                if(distancia(a.camino().get(i),b.camino().get(i))>4){igual=false;break;}
            }
            if(igual){comunes.add(a);break;}
        }
        return comunes;
    }
    private static Vista representa(long t,int rev,List<Opcion> opciones) throws Exception {
        if(opciones.isEmpty())return null;
        StringBuilder lineas=new StringBuilder();
        List<Opcion> pintadas=new ArrayList<>();
        for(Opcion o:opciones){
            boolean repetida=false;
            for(Opcion otra:pintadas){
                if(Objects.equals(otra.orden(),o.orden())&&Math.abs(otra.metros()-o.metros())<18
                 &&distancia(otra.camino().get(otra.camino().size()-1),o.camino().get(o.camino().size()-1))<15
                 &&distancia(otra.camino().get(otra.camino().size()/2),o.camino().get(o.camino().size()/2))<20)repetida=true;
            }
            if(repetida)continue;
            if(lineas.length()>0)lineas.append(',');
            // Solo pares numéricos de la propuesta local. No se incluyen las muestras del GPS.
            lineas.append('[');
            int i=0;
            for(double[] p:o.camino()){
                if(!Double.isFinite(p[0])||!Double.isFinite(p[1]))throw new IllegalArgumentException();
                if(i++>0)lineas.append(',');
                lineas.append('[').append(p[0]).append(',').append(p[1]).append(']');
            }
            lineas.append(']');pintadas.add(o);
            if(pintadas.size()==3)break;
        }
        String texto=pintadas.size()>1?"Hay "+pintadas.size()+" opciones de regreso":
            "Posible enlace en "+(Math.max(1,Math.round(opciones.get(0).metros()/10))*10)+" m";
        return new Vista(t,rev,texto,"{\"texto\":\""+texto+"\",\"caminos\":["+lineas+"]}");
    }
}
