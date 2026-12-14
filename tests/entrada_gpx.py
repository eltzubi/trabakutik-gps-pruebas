#!/usr/bin/env python3
"""EntradaGpx.java: un GPX que llega con file:// no puede ser un fichero de la
propia app. Revision de seguridad del puente con el autor, 14 dic 2026.

Se prueba la clase de produccion tal cual, con carpetas de verdad: dentro, en
subcarpetas, escapando con «..», por un enlace simbolico, y una carpeta vecina
que empieza igual (app2) que SI se puede abrir.
"""
import subprocess, tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / 'android/app/src/main/java/com/trabakutik/gps/EntradaGpx.java'

prueba = r'''
package com.trabakutik.gps;
import java.io.File;import java.nio.file.Files;
public class EntradaGpxTest{
 static void require(boolean ok,String m){if(!ok)throw new AssertionError(m);}
 public static void main(String[] a)throws Exception{
  File base=Files.createTempDirectory("entrada").toFile().getCanonicalFile();
  File app=new File(base,"app"),otra=new File(base,"app2"),sd=new File(base,"sdcard");
  new File(app,"files/grabaciones").mkdirs();otra.mkdirs();sd.mkdirs();
  String c=app.getPath();
  require(EntradaGpx.esPrivada(new File(app,"files/grabaciones/x.gpx").getPath(),c),"dentro de la app");
  require(EntradaGpx.esPrivada(new File(app,"shared_prefs/tracking_live.xml").getPath(),c),"preferencias de la app");
  require(EntradaGpx.esPrivada(c,c),"la carpeta misma");
  require(EntradaGpx.esPrivada(sd.getPath()+"/../app/files/x.gpx",c),"escapando con ..");
  File enlace=new File(base,"enlace");Files.createSymbolicLink(enlace.toPath(),app.toPath());
  require(EntradaGpx.esPrivada(new File(enlace,"files/x.gpx").getPath(),c),"por un enlace simbolico");
  require(!EntradaGpx.esPrivada(new File(sd,"Download/ruta.gpx").getPath(),c),"un GPX de Descargas se abre");
  require(!EntradaGpx.esPrivada(new File(otra,"ruta.gpx").getPath(),c),"una carpeta vecina que empieza igual se abre");
  require(EntradaGpx.esPrivada(null,c),"sin ruta, no");
  System.out.println("ok: un file:// de la propia app no se abre como GPX");
 }
}
'''
with tempfile.TemporaryDirectory() as tmp:
    t = Path(tmp) / 'EntradaGpxTest.java'; t.write_text(prueba)
    subprocess.run(['javac', '-d', tmp, str(SRC), str(t)], check=True)
    subprocess.run(['java', '-cp', tmp, 'com.trabakutik.gps.EntradaGpxTest'], check=True)
