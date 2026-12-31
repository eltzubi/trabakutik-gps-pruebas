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

    ControlDesvio(Executor hilo,Buscador buscador){this.hilo=hilo;this.buscador=buscador;}
    void limpia(){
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
        if(revision!=rev){limpia();revision=rev;}
        if(!desviado||modo==0){
            if(fuera)limpia();
            if(modo!=0&&fiable)origen=metro;
            return null;
        }
        fuera=true;
        if(!fiable||!Double.isFinite(metro)){malaSenal();return null;}
        if(!Double.isFinite(origen))origen=metro;
        Solicitud nueva=guia.posicion(modo,sentido,ahora,punto,precision,velocidad,origen,ruta,acumulado);
        if(guia.opciones().isEmpty())vista=null;
        String voz=null;
        Respuesta r=lista;
        if(r!=null){
            lista=null;
            if(guia.vigente(r.q,ahora,punto)){
                voz=guia.confirma(r.q,r.opciones,distancia(r.q.ultimo(),punto));
                try{vista=representa(r.q.fecha(),rev,guia.opciones());}
                catch(Exception invalido){vista=null;voz=null;}
            }else if(guia.acepta(r.q)){vista=null;guia.descarta();}
        }
        if(nueva!=null&&!ocupado){
            ocupado=true;
            hilo.execute(()->{
                List<Opcion> opciones=Collections.emptyList();
                try{opciones=buscador.busca(nueva);}
                catch(Exception | LinkageError sinMapa){/* Sin una respuesta válida no se propone un lado. */}
                finally{lista=new Respuesta(nueva,opciones);ocupado=false;}
            });
        }
        return voz;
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
