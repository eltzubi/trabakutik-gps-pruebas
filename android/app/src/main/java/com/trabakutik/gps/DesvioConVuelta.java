package com.trabakutik.gps;

/**
 * DESVIO CON VUELTA: la unica salida de ruta que cuenta como fallo del navegador.
 *
 * La regla es del autor, 9 de diciembre de 2026: «si salgo de la ruta y continuo es porque lo he
 * hecho queriendo, asi que no seria un error, ni tendrias que registrarlo como error. Solo si
 * avanzo unos metros y vuelvo». Asi que cuenta solo cuando:
 *  - vuelves a la ruta POR DONDE LA DEJASTE (a VUELTA_M por el track del punto de salida, en el
 *    mismo sentido). Volver mucho mas adelante es un atajo o una variante: queriendo.
 *  - te alejaste de verdad (LEJOS_MIN_M): un baile del GPS que roza el corte no es un desvio.
 *  - fue un rato corto (MAX_MS) y sin pararte (PARADA_MS): parado fuera de la ruta es una fuente,
 *    un bar o una foto, tambien queriendo.
 *  - el GPS iba bien durante el desvio (PRECISION_MAX_M).
 * Estos metros no deciden cuando se habla: solo si un sitio es el mismo que otro. Por eso no
 * dependen de la velocidad. Clase pura, sin Android, para probarla sola (tests/desvio_con_vuelta.py).
 */
final class DesvioConVuelta {
 static final double VUELTA_M=60;
 static final double LEJOS_MIN_M=25;
 static final long MAX_MS=300_000;
 static final long PARADA_MS=45_000;
 static final double PARADA_V=0.6;
 static final double PRECISION_MAX_M=20;
 // Si la ultima posicion buena en ruta es de hace mas de esto, no se sabe por donde saliste.
 static final long EN_RUTA_VIEJO_MS=30_000;

 static final class Vuelta {
  final double along;final int sentido;final long ms;final double lejos;
  Vuelta(double along,int sentido,long ms,double lejos){this.along=along;this.sentido=sentido;this.ms=ms;this.lejos=lejos;}
 }

 private double ultimoAlong=Double.NaN;private int ultimoSentido=1;private long ultimoMs=0;
 private double salidaAlong=Double.NaN;private int salidaSentido=1;private long salidaMs=0,paradoDesde=0;
 private boolean descartada=false;private double lejos=0;

 void olvida(){ultimoAlong=Double.NaN;ultimoMs=0;salidaAlong=Double.NaN;descartada=false;lejos=0;paradoDesde=0;}

 /** Cada posicion buena sobre la ruta: es por donde saldrias. */
 void enRuta(double along,int sentido,long ms){
  if(!Double.isFinite(along))return;
  ultimoAlong=along;ultimoSentido=sentido;ultimoMs=ms;
 }

 /** El servicio acaba de dar la salida de ruta. */
 void sale(long ms){
  salidaAlong=Double.isFinite(ultimoAlong)&&ms-ultimoMs<=EN_RUTA_VIEJO_MS?ultimoAlong:Double.NaN;
  salidaSentido=ultimoSentido;salidaMs=ms;paradoDesde=0;descartada=false;lejos=0;
 }

 /** Cada posicion mientras estas fuera. */
 void fuera(long ms,double velocidad,double distancia,double precision){
  if(!Double.isFinite(salidaAlong))return;
  if(!Double.isFinite(precision)||precision>PRECISION_MAX_M)descartada=true;
  if(Double.isFinite(distancia)&&distancia>lejos)lejos=distancia;
  if(ms-salidaMs>MAX_MS)descartada=true;
  if(Double.isFinite(velocidad)&&velocidad<PARADA_V){
   if(paradoDesde==0)paradoDesde=ms;
   else if(ms-paradoDesde>=PARADA_MS)descartada=true;
  }else paradoDesde=0;
 }

 /** El servicio acaba de dar la vuelta a la ruta. Devuelve el desvio si cuenta, o null. */
 Vuelta vuelve(double along,int sentido,long ms){
  Vuelta r=null;
  if(!descartada&&Double.isFinite(salidaAlong)&&Double.isFinite(along)&&sentido==salidaSentido
     &&ms-salidaMs<=MAX_MS&&lejos>=LEJOS_MIN_M&&Math.abs(along-salidaAlong)<=VUELTA_M)
   r=new Vuelta(salidaAlong,salidaSentido,ms-salidaMs,lejos);
  salidaAlong=Double.NaN;descartada=false;lejos=0;paradoDesde=0;
  enRuta(along,sentido,ms);
  return r;
 }
}
