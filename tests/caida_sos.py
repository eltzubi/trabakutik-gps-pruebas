"""Ejecuta el formato real del SOS manual en un teléfono con coma decimal."""
from pathlib import Path
import tempfile, subprocess

pkg = Path('android/app/src/main/java/com/trabakutik/gps')
with tempfile.TemporaryDirectory() as tmp:
    prueba = Path(tmp) / 'PruebaSos.java'
    prueba.write_text(r'''
package com.trabakutik.gps;
import java.util.*;
class PruebaSos {
 public static void main(String[] args) {
  Locale.setDefault(Locale.forLanguageTag("es-ES"));
  TimeZone.setDefault(TimeZone.getTimeZone("UTC"));
  String xy = SosManual.coordenadas(43.125,-2.5);
  if (!xy.equals("43.125000, -2.500000")) throw new AssertionError(xy);
  String texto = SosManual.mensaje(43.125,-2.5,5.6f,3600000);
  String esperado = "Necesito ayuda. Estoy aquí:\n"+xy+
    "\nPrecisión ±6 m · 01:00:00\nhttps://maps.google.com/?q=43.125000,-2.500000";
  if (!texto.equals(esperado)) throw new AssertionError(texto);
 }
}
''')
    subprocess.run(['javac','-encoding','UTF-8','-d',tmp,str(pkg/'SosManual.java'),str(prueba)],check=True)
    subprocess.run(['java','-cp',tmp,'com.trabakutik.gps.PruebaSos'],check=True)
print('OK coordenadas, enlace, precisión y hora de la posición')
