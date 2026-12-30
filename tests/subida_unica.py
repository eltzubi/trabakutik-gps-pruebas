"""Reproduce recargas y regresos con un perfil sintético, sin usar datos de campo."""
from pathlib import Path
import tempfile, subprocess
j=Path('android/app/src/main/java/com/trabakutik/gps')
s=(j/'TrackingService.java').read_text()
def metodo(firma):
    a=s.index(firma)
    return s[a:s.index('\n }',a)+3]
assert s.count("conservaRutaPro()")==3
assert "if(pro&&wasOff&&!offRoute)metrics.esperaSentidoSubida();" in s
assert "if(pro)metrics.pasoSubida(paso,AVANCE_DECIDE_M);" in s
assert 'if(pro)adjuntaDiagnostico(z,new File(getFilesDir(),"diario-salida.txt")' in (j/'MainActivity.java').read_text()
code='''package com.trabakutik.gps;
import java.util.*;
import java.io.*;
class SubidaUnica {
 boolean pro=true, navigating=true, simulando=false;
 ArrayList<double[]> route=new ArrayList<>();
 NavigationMetrics metrics=new NavigationMetrics();
 File folder;
 File getFilesDir(){return folder;}
 String rutaLeida;
 static void exige(boolean ok,String msg){if(!ok)throw new AssertionError(msg);}
 private File diarioSalida;
 ArrayDeque<String> diario=new ArrayDeque<>();
 '''+metodo(' boolean conservaRutaPro(')+metodo(' void iniciaDiarioSalida(')+'''
 public void registra(String t){
 '''+s[s.index('   if(pro&&diarioSalida'):s.index('   diario.addLast(t);')]+'''
 }
 public static void main(String[] args)throws Exception{
  var t=new SubidaUnica();t.folder=new File(args[0]);
  var f=new File(t.folder,"ruta-activa.json").toPath();
  t.rutaLeida="[[1,2],[3,4]]";java.nio.file.Files.writeString(f,t.rutaLeida);
  for(int i=0;i<=100;i++)t.route.add(new double[]{i*.00018,0,500-i*2.5});
  var m=t.metrics;m.configure(t.route,List.of());
  double fin=m.total();
  exige(m.nextNotice(fin,-1)!=null,"falta la subida inversa");
  for(int i=1;i<=10;i++){
   if(!t.conservaRutaPro())m.configure(t.route,List.of());
   exige(m.nextNotice(fin-i*100,-1)==null,"subida repetida al recargar "+i);
  }
  t.navigating=false;exige(!t.conservaRutaPro(),"otra salida");t.navigating=true;
  t.pro=false;exige(!t.conservaRutaPro(),"se alteró la pública");t.pro=true;
  java.nio.file.Files.writeString(f,"[[1,2],[3,5]]");
  exige(!t.conservaRutaPro(),"cambio de trazado");
  m.configure(t.route,List.of());
  m.esperaSentidoSubida();
  m.pasoSubida(-80,30); // puente entre la última posición antes del desvío y el regreso
  exige(m.nextNotice(fin-100,-1)==null,"habló nada más volver");
  for(int i=1;i<=6;i++){
   m.pasoSubida(5,30);
   exige(m.nextNotice(fin-100+i*5,-1)==null,"usó el sentido anterior");
  }
  exige(m.nextNotice(fin-70,1)==null,"subida en bajada");
  m.esperaSentidoSubida();m.pasoSubida(0,30);
  for(int i=1;i<=6;i++)m.pasoSubida(-5,30);
  exige(m.nextNotice(fin-110,-1)!=null,"perdió la subida tras confirmar el sentido");
  m.esperaSentidoSubida();m.pasoSubida(0,30);m.pasoSubida(-30,30);
  exige(m.nextNotice(fin-160,-1)==null,"repite tras el segundo desvío");
  m.configure(t.route,List.of());
  exige(m.nextNotice(fin,-1)!=null,"nueva salida silenciada");
  t.iniciaDiarioSalida();
  for(int i=0;i<101;i++)t.registra("aviso "+i);
  t.simulando=true;t.registra("simulado");t.simulando=false;
  var diario=java.nio.file.Files.readAllLines(t.diarioSalida.toPath());
  exige(diario.size()==102&&diario.get(1).equals("aviso 0")&&diario.get(101).equals("aviso 100"),"diario truncado");
  t.iniciaDiarioSalida();
  exige(java.nio.file.Files.readAllLines(t.diarioSalida.toPath()).size()==1,"mezcla salidas");
  System.out.println("OK subida única y diario de salida");
 }
}'''
with tempfile.TemporaryDirectory() as d:
    p=Path(d)/'SubidaUnica.java'
    p.write_text(code)
    subprocess.run(['javac','-d',d,str(p),str(j/'NavigationMetrics.java')],check=True)
    subprocess.run(['java','-cp',d,'com.trabakutik.gps.SubidaUnica',d],check=True)
