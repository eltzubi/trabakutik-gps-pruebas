package com.trabakutik.gps;

import java.util.concurrent.Executor;
import static com.trabakutik.gps.GuiaDinamica.*;

/** Lectura local sin destino. Conserva solo el rastro reciente en memoria.
 * Nunca ajusta el punto GPS ni emite órdenes de giro. */
final class CaminoLibre {
    record Via(long id,String nombre) {}
    interface Buscador { Via via(Solicitud q) throws Exception; }
    private record Resultado(Solicitud q,Via via) {}
    private final GuiaDinamica marcha=new GuiaDinamica();
    private final ControlDesvio.Ritmo ritmo=new ControlDesvio.Ritmo();
    private final Executor hilo;
    private final Buscador buscador;
    private volatile boolean ocupado;
    private volatile Resultado lista;
    private Via anterior;
    private long instante;
    private String lectura="";

    CaminoLibre(Executor hilo,Buscador buscador){this.hilo=hilo;this.buscador=buscador;}
    synchronized void limpia(){
        marcha.reinicia();ritmo.limpia();lista=null;olvida();
    }
    private void olvida(){anterior=null;lectura="";instante=0;}
    synchronized String nombre(long t){return t>=instante&&t-instante<=8000?lectura:"";}
    private Via lee(Solicitud q)throws Exception{
        if(q.perfil()!=AMBOS)return buscador.via(q);
        Via pie=buscador.via(ControlDesvio.para(q,PIE));
        if(pie==null)return null;
        Via bici=buscador.via(ControlDesvio.para(q,BTT));
        return pie.equals(bici)?pie:null;
    }
    synchronized void posicion(long t,double[] punto,double precision,double v){
        if(!(precision>0&&precision<=16&&v>=0.7&&v<=20)){olvida();marcha.corta();lista=null;return;}
        ritmo.mide(t,punto,precision,v);
        Resultado r=lista;
        if(r!=null){
            lista=null;
            if(r.via!=null&&r.q.perfil()==ritmo.perfil&&marcha.vigente(r.q,t,punto)){
                lectura=r.via.equals(anterior)&&r.q.fecha()>instante&&r.q.fecha()-instante<=8000?r.via.nombre:"";
                anterior=r.via;instante=r.q.fecha();
            }else olvida();
        }
        int antes=marcha.sesion();
        Solicitud nueva=marcha.libre(ritmo.perfil,t,punto,precision,v);
        if(antes!=marcha.sesion())olvida();
        if(nueva==null||ocupado)return;
        ocupado=true;
        hilo.execute(()->{
            Via via=null;
            try{via=lee(nueva);}
            catch(Exception | LinkageError sinMapa){/* Se mantiene la posición original. */}
            finally{lista=new Resultado(nueva,via);ocupado=false;}
        });
    }
}
