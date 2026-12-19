package com.trabakutik.gps;

/** Margen local de carril en una rotonda cartografiada de la ruta.
 * No cambia el recorrido, ni autoriza una salida por otro ramal.
 */
final class ToleranciaRotonda {
    static boolean valido(double lat,double lon,double radio){
        return Double.isFinite(lat)&&Math.abs(lat)<=90&&Double.isFinite(lon)&&Math.abs(lon)<=180
            &&Double.isFinite(radio)&&radio>=6&&radio<=100;
    }
    static boolean enAnillo(double lat,double lon,double radio,double la,double lo,double precision,double avance){
        if(!valido(lat,lon,radio)||!Double.isFinite(precision)||precision<=0||precision>20
            ||!Double.isFinite(avance)||Math.abs(avance)>2*Math.PI*radio+35)return false;
        double d=NavigationMetrics.meters(lat,lon,la,lo);
        return Double.isFinite(d)&&Math.abs(d-radio)<=Math.min(10,4+precision);
    }
}
