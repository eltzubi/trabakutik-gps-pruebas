package com.trabakutik.gps;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/** Solo la posición elegida. No consulta contactos, perfil ni ruta activa. */
final class SosManual {
 private SosManual() {}

 static String coordenadas(double lat, double lon) {
  return String.format(Locale.ROOT, "%.6f, %.6f", lat, lon);
 }

 static final float PRECISA_M = 35;            // como la que se da al momento en MainActivity
 static final long DE_AHORA_MS = 60_000;       // mas vieja se dice con su hora
 static final long SIRVE_MS = 2 * 3600_000L;   // mas vieja puede ser de otro sitio: no se da

 static boolean sirve(double lat, double lon, float precision, long edadMs) {
  return edadMs >= 0 && edadMs <= SIRVE_MS && precision >= 0
    && Math.abs(lat) <= 90 && Math.abs(lon) <= 180;
 }

 /** Metros de duda: su margen mas lo que se puede andar desde entonces, a 1 m/s. */
 static double duda(float precision, long edadMs) {
  return precision + edadMs / 1000.0;
 }

 static boolean precisaYDeAhora(float precision, long edadMs) {
  return precision <= PRECISA_M && edadMs <= DE_AHORA_MS;
 }

 /** El de siempre si es precisa y de ahora; si no, dice que es aproximada, que es anterior, o las dos cosas. */
 static String mensaje(double lat, double lon, float precision, long hora, long edadMs) {
  boolean aproximada = precision > PRECISA_M, anterior = edadMs > DE_AHORA_MS;
  if (precisaYDeAhora(precision, edadMs)) return mensaje(lat, lon, precision, hora);
  SimpleDateFormat reloj = new SimpleDateFormat("HH:mm:ss", Locale.ROOT);
  String punto = coordenadas(lat, lon), tomada = reloj.format(new Date(hora));
  return "Necesito ayuda. Estoy cerca de aquí:\n" + punto
    + (aproximada ? "\nPosición APROXIMADA, margen ±" : "\nPrecisión ±") + Math.round(precision) + " m"
    + (anterior ? "\nPosición ANTERIOR: tomada a las " + tomada + ", mensaje de las " + reloj.format(new Date(hora + edadMs))
      : " · " + tomada)
    + "\nhttps://maps.google.com/?q=" + punto.replace(" ", "");
 }

 static String mensaje(double lat, double lon, float precision, long hora) {
  String punto = coordenadas(lat, lon);
  String tiempo = new SimpleDateFormat("HH:mm:ss", Locale.ROOT).format(new Date(hora));
  return "Necesito ayuda. Estoy aquí:\n" + punto
    + "\nPrecisión ±" + Math.round(precision) + " m · " + tiempo
    + "\nhttps://maps.google.com/?q=" + punto.replace(" ", "");
 }
}
