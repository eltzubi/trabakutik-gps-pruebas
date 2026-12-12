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

 static String mensaje(double lat, double lon, float precision, long hora) {
  String punto = coordenadas(lat, lon);
  String tiempo = new SimpleDateFormat("HH:mm:ss", Locale.ROOT).format(new Date(hora));
  return "Necesito ayuda. Estoy aquí:\n" + punto
    + "\nPrecisión ±" + Math.round(precision) + " m · " + tiempo
    + "\nhttps://maps.google.com/?q=" + punto.replace(" ", "");
 }
}
