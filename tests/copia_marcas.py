"""Ejecuta copiaMarcas() y escribeEn() de produccion contra un MediaStore de mentira.

La copia de las marcas en Descargas: un fichero por lista, que se reescribe entero.
"""
from pathlib import Path
import subprocess,tempfile,sys
src=Path('android/app/src/main/java/com/trabakutik/gps/MainActivity.java').read_text()
def metodo(firma):
 a=src.index(firma);i=src.index('{',src.index(')',a))+1;p=1
 while p:
  p+=(src[i]=='{')-(src[i]=='}');i+=1
 return src[a:i]
F={
'android/net/Uri':'package android.net;public class Uri{public final long id;public Uri(long i){id=i;}}',
'android/os/Environment':'package android.os;public class Environment{public static String DIRECTORY_DOWNLOADS="Download";}',
'android/content/ContentValues':'package android.content;public class ContentValues extends java.util.HashMap<String,String>{}',
'android/content/ContentUris':'package android.content;public class ContentUris{public static android.net.Uri withAppendedId(android.net.Uri u,long i){return new android.net.Uri(i);}}',
'android/provider/MediaStore':'package android.provider;public class MediaStore{public static class Downloads{public static final String _ID="_id",DISPLAY_NAME="n",MIME_TYPE="m",RELATIVE_PATH="r";public static android.net.Uri EXTERNAL_CONTENT_URI=new android.net.Uri(-1);}}',
'android/database/Cursor':'package android.database;public class Cursor implements AutoCloseable{final Long id;public Cursor(Long i){id=i;}public boolean moveToFirst(){return id!=null;}public long getLong(int c){return id;}public void close(){}}',
'androidx/annotation/RequiresApi':'package androidx.annotation;public @interface RequiresApi{int value();}',
}
codigo='''import java.util.*;import java.io.*;
public class CopiaTest{
 static class Resolver{
  TreeMap<Long,String> nombre=new TreeMap<>();Map<Long,byte[]> datos=new HashMap<>();Set<Long> rotos=new HashSet<>();long n=0;boolean lleno=false;
  android.database.Cursor query(android.net.Uri u,String[] c,String donde,String[] a,String o){
   for(var e:nombre.entrySet())if(e.getValue().equals(a[0]))return new android.database.Cursor(e.getKey());
   return new android.database.Cursor(null);}
  android.net.Uri insert(android.net.Uri u,android.content.ContentValues v){nombre.put(++n,v.get("n"));datos.put(n,new byte[0]);return new android.net.Uri(n);}
  int delete(android.net.Uri u,String a,String[] b){nombre.remove(u.id);datos.remove(u.id);return 1;}
  OutputStream openOutputStream(android.net.Uri u,String modo)throws IOException{
   if(lleno||rotos.contains(u.id))throw new IOException("no");
   byte[] antes=datos.get(u.id);
   return new ByteArrayOutputStream(){public void close(){byte[] b=toByteArray();
    if(!modo.contains("t")&&b.length<antes.length){byte[] x=antes.clone();System.arraycopy(b,0,x,0,b.length);b=x;}
    datos.put(u.id,b);}};}
 }
 Resolver r=new Resolver();Resolver getContentResolver(){return r;}
'''+metodo('synchronized boolean copiaMarcas(')+'\n'+metodo('boolean escribeEn(')+'''
 static int n=0;static void ok(boolean b,String q){n++;if(!b)throw new AssertionError(q);}
 String lee(long i){return new String(r.datos.get(i),java.nio.charset.StandardCharsets.UTF_8);}
 public static void main(String[] x){
  CopiaTest t=new CopiaTest();String a="20261227-103800",b="20261228-090000";
  ok(t.copiaMarcas(a,"faltó un aviso, y largo"),"la primera se escribe");
  ok("trabakutik-marcas-20261227-103800.txt".equals(t.r.nombre.get(1L)),"con su nombre");
  ok(t.copiaMarcas(a,"corto"),"la segunda tambien");
  ok(t.r.nombre.size()==1,"en el mismo fichero");
  ok("corto".equals(t.lee(1)),"sin la cola del texto anterior");
  ok(t.copiaMarcas(b,"otra")&&t.r.nombre.size()==2&&"corto".equals(t.lee(1)),"otra lista, otro fichero");
  t.r.delete(new android.net.Uri(1),null,null);
  ok(t.copiaMarcas(a,"vuelve")&&"vuelve".equals(t.lee(3)),"si borras el fichero, se crea otra vez");
  t.r.rotos.add(3L);
  ok(t.copiaMarcas(a,"nuevo")&&"nuevo".equals(t.lee(4))&&"vuelve".equals(t.lee(3)),"si el viejo no se deja escribir, uno nuevo");
  t.r.lleno=true;int antes=t.r.nombre.size();
  ok(!t.copiaMarcas("20270101-000000","z"),"sin sitio lo dice");
  ok(t.r.nombre.size()==antes,"y no deja un fichero vacio");
  t.r.lleno=false;
  for(String malo:new String[]{null,"","../../x","20261227","20261227-103800.gpx"})ok(!t.copiaMarcas(malo,"z"),"numero malo: "+malo);
  ok(!t.copiaMarcas(a,null)&&!t.copiaMarcas(a,""),"nunca pisa la copia con nada");
  System.out.println(n+" comprobaciones de la copia de marcas, todas bien");
 }
}
'''
with tempfile.TemporaryDirectory() as d:
 fs=[]
 for k,v in {**F,'CopiaTest':codigo}.items():
  p=Path(d)/(k+'.java');p.parent.mkdir(parents=True,exist_ok=True);p.write_text(v);fs.append(str(p))
 subprocess.run(['javac','-d',d,*fs],check=True)
 r=subprocess.run(['java','-cp',d,'CopiaTest'],capture_output=True,text=True,timeout=120)
 print(r.stdout.strip() or r.stderr.strip());sys.exit(r.returncode)
