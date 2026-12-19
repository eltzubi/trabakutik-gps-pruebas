"""El diagnostico lleva la ultima grabacion CON recorrido.

El 14 dic 2026 el diagnostico del autor salio con una «ultima-grabacion.gpx»
de 164 bytes: una grabacion recien empezada, solo la cabecera, mas nueva que
la salida de verdad. Ejecuta ultimaGrabacionConPuntos() de produccion.
"""
from pathlib import Path
import subprocess, tempfile

src = Path('android/app/src/main/java/com/trabakutik/gps/MainActivity.java').read_text()


def metodo(firma):
    a = src.index(firma)
    i = src.index('{', src.index(')', a)) + 1
    h = 1
    while h:
        h += (src[i] == '{') - (src[i] == '}')
        i += 1
    return src[a:i]


code = '''import java.io.*;
public class DiagnosticoGrabacionTest {
''' + metodo('  static File ultimaGrabacionConPuntos(') + '\n' + metodo('  static boolean tienePuntos(') + '''
 static void require(boolean b,String s){if(!b)throw new AssertionError(s);}
 static File gpx(File d,String n,String cuerpo,long t)throws Exception{File f=new File(d,n);try(FileWriter w=new FileWriter(f)){w.write(cuerpo);}f.setLastModified(t);return f;}
 public static void main(String[] a)throws Exception{
  File d=java.nio.file.Files.createTempDirectory("grab").toFile();
  String cab="<?xml version=\\"1.0\\" encoding=\\"UTF-8\\"?><gpx version=\\"1.1\\"><trk><name>Grabacion</name><trkseg>\\n";
  StringBuilder largo=new StringBuilder(cab);for(int i=0;i<3000;i++)largo.append("<!-- relleno para que el punto caiga lejos -->\\n");
  File buena=gpx(d,"salida.gpx",largo+"<trkpt lat=\\"1\\" lon=\\"2\\"><ele>3</ele></trkpt></trkseg></trk></gpx>",1000000L);
  gpx(d,"recien-empezada.gpx",cab,2000000L);
  gpx(d,"vacia.gpx","",3000000L);
  File r=ultimaGrabacionConPuntos(d.listFiles());
  require(r!=null&&r.getName().equals("salida.gpx"),"tenia que ser la salida con puntos, no "+(r==null?"ninguna":r.getName()));
  File otra=gpx(d,"otra-salida.gpx",cab+"<trkpt lat=\\"1\\" lon=\\"2\\"></trkpt></trkseg></trk></gpx>",1500000L);
  require(ultimaGrabacionConPuntos(d.listFiles()).getName().equals("otra-salida.gpx"),"de las que tienen puntos, la mas nueva");
  File d2=java.nio.file.Files.createTempDirectory("grab2").toFile();gpx(d2,"recien.gpx",cab,1L);
  require(ultimaGrabacionConPuntos(d2.listFiles())==null,"sin recorrido no se adjunta nada");
  require(ultimaGrabacionConPuntos(null)==null,"sin carpeta, nada");
  System.out.println("OK: el diagnostico lleva la ultima grabacion con recorrido, no la recien empezada");
 }
}
'''
with tempfile.TemporaryDirectory() as t:
    Path(t, 'DiagnosticoGrabacionTest.java').write_text(code)
    subprocess.run(['javac', 'DiagnosticoGrabacionTest.java'], cwd=t, check=True)
    r = subprocess.run(['java', 'DiagnosticoGrabacionTest'], cwd=t, capture_output=True, text=True)
    print(r.stdout.strip() or r.stderr.strip())
    raise SystemExit(r.returncode)
