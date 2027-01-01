package com.trabakutik.gps;

import java.util.*;

/** T07. El mapa propone conexiones. Esta clase comprueba la marcha y decide si hablar.
 * Todas las distancias son metros. Los puntos se almacenan en orden latitud, longitud.
 * El trabajo que sale del hilo del GPS solo recibe instantáneas de la zona necesaria. */
final class GuiaDinamica {
    record Meta(double[] punto, List<double[]> vuelta, double metro) {}
    record Solicitud(long fecha, int perfil, int sentido, double velocidad, double rumbo,
                     double precision, List<double[]> huella, List<Meta> metas, int sesion) {
        double[] ultimo() { return huella.get(huella.size()-1); }
    }
    static final int PIE=1, BTT=2, AMBOS=3;
    record Nudo(int indice, int salidas, boolean especial) {}
    record Opcion(List<double[]> camino, double metros, double[] cruce, double falta, String orden, double rumboSegundo) {
        Opcion(List<double[]> camino,double metros,double[] cruce,double falta,String orden){
            this(camino,metros,cruce,falta,orden,Double.NaN);
        }
    }
    private record Muestra(long t, double[] p) {}
    private final Deque<Muestra> muestras = new ArrayDeque<>();
    private int perfil, sentido, sesion;
    private Solicitud solicitada;
    private long ultimaConsulta, anteriorT, avisoT;
    private double[] anterior, avisado;
    private String orden;
    private boolean sinEnlace, adelanta;
    private double rumboAnterior, faltaAnterior, segundoAnterior;
    private List<Opcion> visibles = Collections.emptyList();

    static double distancia(double[] a, double[] b) {
        return 111195*Math.hypot(b[0]-a[0],(b[1]-a[1])*Math.cos(Math.toRadians((a[0]+b[0])/2)));
    }
    static double rumbo(double[] a, double[] b) {
        return (360+Math.toDegrees(Math.atan2((b[1]-a[1])*Math.cos(Math.toRadians(a[0])),b[0]-a[0])))%360;
    }
    static double giro(double a,double b) { return (b-a+540)%360-180; }
    private static double[] entre(double[] a,double[] b,double f) {
        return new double[]{a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f};
    }
    private static double[] sobre(List<double[]> pts,double[] d,double m) {
        int i=Arrays.binarySearch(d,m);
        if(i>=0)return pts.get(i);
        i=-i-1;
        if(i<=0||i>=d.length)return null;
        return entre(pts.get(i-1),pts.get(i),(m-d[i-1])/(d[i]-d[i-1]));
    }

    // Se recorren segmentos en el sentido elegido, sin volver al tramo anterior a la salida.
    // Una segunda pasada por el mismo lugar no sustituye a la primera por unos metros de GPS.
    private static List<Meta> objetivos(List<double[]> pts,double[] d,double[] aqui,double origen,int dir,double rumbo,double velocidad) {
        List<Meta> metas=new ArrayList<>();
        double proximo=Double.NaN, mejor=2000;
        double delante=Double.NaN, alcance=Math.min(600,Math.max(120,velocidad*60));
        double este=Math.sin(Math.toRadians(rumbo)), norte=Math.cos(Math.toRadians(rumbo));
        double cos=Math.cos(Math.toRadians(aqui[0]));
        for(int k=1;k<d.length;k++){
            int i=dir==1?k:d.length-k;
            if((d[i]-origen)*dir < -50)continue;
            if((d[i-1]-origen)*dir > 8000)break;
            double[] a=pts.get(i-1), b=pts.get(i);
            double x=(b[1]-a[1])*cos,y=b[0]-a[0],l=x*x+y*y;
            if(l==0)continue;
            // La prolongación solo elige otra meta para el mapa. No prueba que haya paso.
            // Se recorren las visitas en orden y se conserva la primera en caso de empate.
            double det=x*norte-y*este;
            if(Math.abs(det)>1e-12){
                double ax=(a[1]-aqui[1])*cos, ay=a[0]-aqui[0];
                double u=(ay*este-ax*norte)/det;
                if(u>=0&&u<=1){
                    double avance=((ax+u*x)*este+(ay+u*y)*norte)*111195;
                    double visita=d[i-1]+u*(d[i]-d[i-1]);
                    if(avance>=8&&avance<alcance-5&&(visita-origen)*dir>=15){
                        alcance=avance;delante=visita;
                    }
                }
            }
            double f=Math.min(1,Math.max(0,((aqui[1]-a[1])*cos*x+(aqui[0]-a[0])*y)/l));
            double metros=d[i-1]+f*(d[i]-d[i-1]);
            if((metros-origen)*dir < -50)continue;
            double error=111195*Math.hypot((aqui[1]-a[1])*cos-f*x,aqui[0]-a[0]-f*y);
            if(error<mejor-5){mejor=error;proximo=metros;}
        }
        if(!Double.isFinite(proximo))return metas;
        for(int adelante:new int[]{55,220,550,0}){
            double m=proximo+dir*adelante;
            if(adelante==0){
                if(!Double.isFinite(delante)||Math.abs(delante-proximo)<25)continue;
                m=delante+dir*55;
                boolean existe=false;
                for(Meta otra:metas)if(Math.abs(otra.metro-m)<20)existe=true;
                if(existe)continue;
            }
            if((m-origen)*dir<25)continue;
            double[] p=sobre(pts,d,m);
            if(p==null||distancia(aqui,p)>2000)continue;
            List<double[]> vuelta=new ArrayList<>();
            for(int j=0;j<=adelante+150;j+=5){
                double[] z=sobre(pts,d,m-dir*j);
                if(z==null)break;
                vuelta.add(z);
            }
            if(vuelta.size()>=7)metas.add(new Meta(p,vuelta,m));
        }
        return metas;
    }
    int sesion(){return sesion;}
    void corta() {
        sesion++;
        solicitada=null; muestras.clear(); ultimaConsulta=0; descarta();
    }
    void reinicia() { corta(); avisado=null; avisoT=0; }
    void descarta() { sinEnlace=false; adelanta=false; visibles=Collections.emptyList(); anterior=null; orden=null; }
    List<Opcion> opciones(){ return visibles; }

    Solicitud posicion(int modo,int dir,long t,double[] p,double acc,double v,double origen,
                        List<double[]> ruta,double[] d) {
        return muestra(modo,dir,t,p,acc,v,origen,ruta,d,false);
    }
    Solicitud libre(int modo,long t,double[] punto,double acc,double v){
        return muestra(modo,1,t,punto,acc,v,0,null,null,true);
    }
    private Solicitud muestra(int modo,int dir,long t,double[] p,double acc,double v,double origen,
                               List<double[]> ruta,double[] d,boolean libre){
        if(sentido!=dir){reinicia();sentido=dir;}
        // Un cambio de ritmo invalida el camino, pero no permite repetir el mismo cruce.
        if(perfil!=modo){sesion++;solicitada=null;ultimaConsulta=0;descarta();perfil=modo;}
        if((modo!=PIE&&modo!=BTT&&modo!=AMBOS)||Math.abs(dir)!=1||!(acc>0&&acc<=16)||!(v>=0.7&&v<=20)
                ||!Double.isFinite(origen)||(!libre&&(ruta.size()!=d.length||d.length<2))){corta();return null;}
        Muestra ultima=muestras.peekLast();
        if(ultima!=null){
            double dt=(t-ultima.t)/1000.;
            if(dt<=0||dt>4||distancia(ultima.p,p)>Math.max(10,2*v*dt+acc)){corta();return null;}
        }
        muestras.addLast(new Muestra(t,p));
        while(muestras.size()>1&&(t-muestras.peekFirst().t>20000||muestras.size()>24))
            muestras.removeFirst();
        if(muestras.size()<3||t-ultimaConsulta<(adelanta?1000:3000))return null;
        List<double[]> huella=new ArrayList<>();
        Iterator<Muestra> it=muestras.descendingIterator();
        double bearing=Double.NaN;
        while(it.hasNext()){
            double[] q=it.next().p;
            double m=distancia(q,p);
            if(!Double.isFinite(bearing)&&m>=Math.max(9,acc*1.3))bearing=rumbo(q,p);
            if(huella.isEmpty()||distancia(huella.get(huella.size()-1),q)>=2)huella.add(q);
            if(m>=Math.max(28,v*5)&&huella.size()>=3)break;
        }
        if(huella.size()<3||!Double.isFinite(bearing))return null;
        if(solicitada!=null&&distancia(p,solicitada.ultimo())<4)return null;
        Collections.reverse(huella);
        adelanta=false;
        ultimaConsulta=t;
        List<Meta> metas=libre?Collections.emptyList():objetivos(ruta,d,p,origen,dir,bearing,v);
        if(!libre&&metas.isEmpty()){descarta();return null;}
        solicitada=new Solicitud(t,modo,dir,v,bearing,acc,huella,metas,sesion);
        return solicitada;
    }
    // Al volver del cálculo no basta que el GPX siga cargado. Hay que seguir en el mismo ramal.
    boolean acepta(Solicitud q){return q!=null&&q.sesion==sesion&&q==solicitada;}
    boolean vigente(Solicitud q,long t,double[] p) {
        if(!acepta(q)||t<q.fecha||t-q.fecha>4000)return false;
        double m=distancia(q.ultimo(),p);
        return m<=q.velocidad*(t-q.fecha)/1000.*1.8+5&&(m<5||Math.abs(giro(q.rumbo,rumbo(q.ultimo(),p)))<40);
    }

    static Opcion interpreta(Solicitud q, Meta meta,List<double[]> forma,List<Nudo> nudos){
        int n=forma.size();
        if(n<2||n>5000||distancia(forma.get(0),q.ultimo())>Math.min(10,q.precision+3))return null;
        double[] d=new double[n];
        for(int i=1;i<n;i++)d[i]=d[i-1]+distancia(forma.get(i-1),forma.get(i));
        double total=d[n-1];
        if(!(total>=40&&total<=3500)||total>3*distancia(q.ultimo(),meta.punto)+120)return null;
        if(Math.abs(giro(q.rumbo,rumbo(forma.get(0),sobre(forma,d,12))))>48)return null;
        // Seguir el track durante los últimos 30 m, en orden. Un puente o un
        // cruce transversal que solo toca el punto final no es una conexión.
        double unido=0;
        for(int i=0;i<meta.vuelta.size()&&5*i<=total;i++){
            if(distancia(sobre(forma,d,total-5*i),meta.vuelta.get(i))>9)break;
            unido=5*i;
        }
        if(unido<30)return null;
        // Final de la sugerencia al incorporarse. El resto del GPX conserva sus propios avisos.
        double enlace=total-unido;
        if(enlace<8)return null;
        // El margen de encaje puede adelantar el enlace 9 m. Mantener suficiente
        // salida para contrastar el rumbo después del nudo real, incluso con pocos puntos.
        List<double[]> enlaceMapa=new ArrayList<>();
        for(int i=0;i<n&&d[i]<enlace+18;i++)enlaceMapa.add(forma.get(i));
        enlaceMapa.add(sobre(forma,d,enlace+18));
        double[] cruce=null;
        String orden=null;
        double falta=Double.NaN;
        double segundo=Double.NaN;
        for(int k=0;k<nudos.size();k++){
            Nudo nodo=nudos.get(k);
            int i=nodo.indice;
            if(i<=0||i>=n-1||d[i]>enlace+9)continue;
            if(nodo.especial||nodo.salidas<1)return null;
            if(d[i]<5&&nodo.salidas>1)break;
            double[] centro=forma.get(i);
            Nudo otro=k+1<nudos.size()?nudos.get(k+1):null;
            int j=otro==null?-1:otro.indice;
            boolean cerca=j>i&&j<n-1&&d[j]-d[i]<=12&&d[j]<=enlace+9&&otro.salidas>1;
            double[] llega=sobre(forma,d,Math.max(0,d[i]-12)), sale=cerca?forma.get(j):sobre(forma,d,d[i]+12);
            double delta=giro(rumbo(llega,centro),rumbo(centro,sale));
            double ang=Math.abs(delta);
            if(ang>=150)return null;
            if(nodo.salidas<2&&ang<65)continue;
            cruce=centro; falta=d[i];
            if(ang<18){
                orden="sigue de frente";
                // Una bifurcación recta justo antes de entrar no puede ocultar la entrada.
                // Medir la salida del primer nudo sin invadir el segundo.
                if(cerca){
                    if(otro.especial||d[j]-d[i]<5||nodo.salidas<2)return null;
                    double sale2=rumbo(sale,sobre(forma,d,d[j]+12));
                    double delta2=giro(rumbo(centro,sale),sale2);
                    if(Math.abs(delta2)>=150)return null;
                    if(Math.abs(delta2)>=35){
                        segundo=sale2;
                        orden+=" y enseguida gira a la "+(delta2<0?"izquierda":"derecha");
                    }else if(Math.abs(delta2)>=18)orden=null;
                }
            }
            else if(ang>=35)orden=(nodo.salidas>1?"gira":"curva")+" a la "+(delta<0?"izquierda":"derecha");
            break;
        }
        // En una pista sin bifurcación, avisa solo de curvas claras, no de quiebros
        // de unos pocos metros. No atribuir una curva al cruce siguiente.
        for(int k=1;k<n-1;k++){
            double m=d[k];
            if(m<12||m>enlace-15||cruce!=null&&m>falta-22)continue;
            double[] a=sobre(forma,d,m-12), b=forma.get(k), c=sobre(forma,d,m+12);
            if(distancia(a,b)<9||distancia(b,c)<9)continue;
            double delta=giro(rumbo(a,b),rumbo(b,c));
            if(Math.abs(delta)<65||Math.abs(delta)>=150)continue;
            cruce=b; falta=m; segundo=Double.NaN; orden="curva a la "+(delta<0?"izquierda":"derecha");break;
        }
        return new Opcion(enlaceMapa,enlace,cruce,falta,orden,segundo);
    }
    private static boolean mismoSegundo(double a,double b){
        return Double.isNaN(a)&&Double.isNaN(b)||Math.abs(giro(a,b))<20;
    }
    // En una horquilla dos salidas pueden ser ambas «a la izquierda».
    private static double salida(Opcion o) {
        boolean visto=false;
        for(double[] p:o.camino){
            if(visto&&distancia(p,o.cruce)>=5)return rumbo(o.cruce,p);
            if(distancia(p,o.cruce)<1)visto=true;
        }
        return Double.NaN;
    }
    String confirma(Solicitud q,List<Opcion> resultados){
        return confirma(q,resultados,0);
    }
    String confirma(Solicitud q,List<Opcion> resultados,double avance){
        return confirma(q,resultados,avance,true);
    }
    String confirma(Solicitud q,List<Opcion> resultados,double avance,boolean vozLibre){
        if(q==null||q!=solicitada||q.sesion!=sesion)return null;
        ArrayList<Opcion> opciones=new ArrayList<>();
        for(Opcion o:resultados)if(o!=null)opciones.add(o);
        opciones.sort(Comparator.comparingDouble(Opcion::metros));
        boolean recuperado=sinEnlace;
        sinEnlace=false;
        if(opciones.isEmpty()){descarta();sinEnlace=true;return null;}
        visibles=opciones;
        Opcion a=opciones.get(0);
        if(a.orden==null){anterior=null;return null;}
        double sale=salida(a);
        for(Opcion b:opciones){
            if(!a.orden.equals(b.orden)||!mismoSegundo(a.rumboSegundo,b.rumboSegundo)||distancia(a.cruce,b.cruce)>10
                    ||!(Math.abs(giro(sale,salida(b)))<20)){anterior=null;return null;}
        }
        boolean fiable=anterior!=null&&a.orden.equals(orden)&&distancia(anterior,a.cruce)<=10
            &&anteriorT<q.fecha&&q.fecha-anteriorT<=10000
            &&Math.abs(giro(rumboAnterior,sale))<20&&mismoSegundo(segundoAnterior,a.rumboSegundo)&&a.falta<faltaAnterior;
        rumboAnterior=sale; segundoAnterior=a.rumboSegundo; faltaAnterior=a.falta;
        anterior=a.cruce; anteriorT=q.fecha; orden=a.orden;
        // El mapa vuelve a reconocer el ramal. El ciclo normal de 3 s más la
        // lectura del resultado en el siguiente GPS puede dejar el aviso fuera
        // de tiempo. Adelantar una confirmación si aún cabe, sin saltarse filtros.
        double quedan=a.falta-avance;
        double minimo=Math.max(7,q.velocidad*3);
        if(recuperado&&q.precision<=8&&a.falta<minimo+4*q.velocidad
            &&quedan>=minimo+q.velocidad&&
            (avisado==null||distancia(avisado,a.cruce)>=14))adelanta=true;
        if(!vozLibre||!fiable||quedan<minimo||quedan>Math.max(32,q.velocidad*12))return null;
        if(avisado!=null&&(q.fecha-avisoT<8000||distancia(avisado,a.cruce)<14&&q.fecha-avisoT<120000))return null;
        avisado=a.cruce; avisoT=q.fecha;
        return "Para volver a la ruta, en "+(Math.round(quedan/5)*5)+" metros, "+orden;
    }
}
