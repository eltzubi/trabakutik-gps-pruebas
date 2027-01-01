"""Simula la marcha fuera de la ruta. Posiciones en metros inventadas, sin Android ni red."""
from pathlib import Path
import tempfile,subprocess
carpeta=Path('android/app/src/pro/java/com/trabakutik/gps')
pruebas="""package com.trabakutik.gps;
import java.util.*;
import static com.trabakutik.gps.GuiaDinamica.*;
class Marcha {
 static double[] p(double x,double y){return new double[]{y/111195.,x/111195.};}
 static void exige(boolean si,String msg){if(!si)throw new AssertionError(msg);}
 static final ArrayList<double[]> ruta=new ArrayList<>();
 static final double[] dist=new double[151];
 static {for(int i=0;i<dist.length;i++){ruta.add(p(100,i*10-500));dist[i]=10*i;}}
 static Solicitud marcha(GuiaDinamica g,int perfil,int sentido,int i,double acc){
  return g.posicion(perfil,sentido,1000+i*1000,p(5*i,0),acc,5,500,ruta,dist);
 }
 static Opcion vuelta(Solicitud q,int lado){
  // Via conectada hasta x=100 y luego salida norte o sur sobre el track.
  Meta m=q.metas().get(0);
  ArrayList<double[]> forma=new ArrayList<>(Arrays.asList(q.ultimo(),p(100,0),p(100,lado*25),m.punto()));
  return interpreta(q,m,forma,List.of(new Nudo(1,2,false)));
 }
 public static void main(String[] args){
  for(int lado:new int[]{1,-1})for(int perfil:new int[]{1,2}){
   GuiaDinamica g=new GuiaDinamica();int veces=0,consultas=0;
   for(int i=0;i<15;i++){
    Solicitud q=marcha(g,perfil,lado,i,5);
    if(q==null)continue;
    consultas++;
    exige(q.perfil()==perfil&&q.sentido()==lado,"perfil y sentido");
    Opcion o=vuelta(q,lado);
    exige(o!=null,"conexión sobre el track");
    String frase=g.confirma(q,List.of(o));
    if(consultas==1)exige(frase==null,"no hablar con una sola lectura");
    if(frase!=null){
     veces++;
     exige(frase.contains(lado==1?"izquierda":"derecha"),"lado desde el atajo "+frase);
    }
   }
   exige(veces==1,"un aviso por cruce, hubo "+veces+" en "+consultas+" consultas");
   exige(ruta.size()==151&&dist[50]==500,"GPX intacto");
  }
  System.out.println("OK: a pie y BTT en ambos sentidos, frase confirmada y sin repetir");
  // Dos alternativas opuestas, un cruce dudoso o un puente no justifican una orden.
  GuiaDinamica g=new GuiaDinamica();
  int veces=0;
  for(int i=0;i<15;i++){
   Solicitud q=marcha(g,1,1,i,5);if(q==null)continue;
   Opcion a=vuelta(q,1);
   Opcion b=new Opcion(a.camino(),a.metros(),a.cruce(),a.falta(),"gira a la derecha");
   exige(g.confirma(q,Arrays.asList(a,b))==null&&g.opciones().size()==2,"conflicto sin lado");
   exige(interpreta(q,q.metas().get(0),List.of(q.ultimo(),p(100,0),p(155,0)),List.of())==null,"cruce a otra altura");
   exige(interpreta(q,q.metas().get(0),List.of(q.ultimo(),p(100,0),p(100,25),q.metas().get(0).punto()),List.of(new Nudo(1,2,true)))==null,"rotonda o bifurcación dudosa");
   exige(!g.vigente(q,q.fecha()+5000,q.ultimo()),"cálculo vencido");
   exige(!g.vigente(q,q.fecha()+1500,p(0,200)),"cambio brusco");
   exige(g.vigente(q,q.fecha()+1000,p(i*5+5,0)),"resultado reciente");
   exige(g.confirma(q,List.of())==null&&g.opciones().isEmpty(),"sin cartografía");
   veces++;
  }
  exige(veces>=3,"recalcular al avanzar");
  for(int i=15;i<20;i++)exige(marcha(g,1,1,i,45)==null,"mala señal");
  for(int i=20;i<28;i++)exige(marcha(g,0,1,i,5)==null,"apagado");
  for(int i=0;i<12;i++)
   exige(g.posicion(2,1,1000+i*1000,p(0,0),5,0,500,ruta,dist)==null,"parado");
  Solicitud pasada=null;
  for(int i=0;i<10;i++){Solicitud q=marcha(g,1,1,i,5);if(q!=null)pasada=q;}
  exige(pasada!=null,"retoma tras la parada");
  g.reinicia();
  exige(!g.vigente(pasada,pasada.fecha(),pasada.ultimo()),"volver, detener o cambiar de ruta");
  exige(g.confirma(pasada,List.of(vuelta(pasada,1)))==null&&g.opciones().isEmpty(),"no reaparece el cálculo anterior");
  System.out.println("OK: sin mapa, cruces sin conexión, ramales enfrentados, posición dudosa, reinicio y parada");
  // Dos caminos a la izquierda desde EL MISMO nudo no son un lado inequívoco.
  g.reinicia();
  for(int i=0;i<15;i++){
   Solicitud q=marcha(g,2,1,i,5);if(q==null)continue;
   Opcion a=vuelta(q,1);
   Opcion b=new Opcion(Arrays.asList(q.ultimo(),p(100,0),p(85,10)),a.metros(),p(100,0),a.falta(),a.orden());
   exige(g.confirma(q,Arrays.asList(a,b))==null,"dos salidas distintas a un mismo lado");
  }
  // El servicio lee el cálculo anterior al siguiente fix sin esperar en el hilo del GPS.
  ControlDesvio control=new ControlDesvio(Runnable::run,q->List.of(vuelta(q,1)));
  int cantadas=0;
  for(int i=0;i<15;i++){
   String f=control.posicion(1,1,1,1000+i*1000,p(i*5,0),5,5,true,true,500,ruta,dist);
   if(f!=null){cantadas++;exige(f.contains("izquierda"),"única salida confirmada "+f);}
  }
  exige(cantadas==1&&!control.estado(15000,1).equals("{}"),"enlace visible y una orden");
  exige(control.estado(25000,1).equals("{}")&&control.estado(15000,2).equals("{}"),"caducidad y cambio de opción");
  control.posicion(1,1,1,16000,p(100,0),5,5,false,true,500,ruta,dist);
  exige(control.estado(16000,1).equals("{}"),"desaparece al volver");
  ArrayList<Runnable> cola=new ArrayList<>();
  ControlDesvio lento=new ControlDesvio(cola::add,q->List.of(vuelta(q,1)));
  for(int i=0;i<12;i++)
   exige(lento.posicion(2,1,1,i*1000,p(i*5,0),5,5,true,true,500,ruta,dist)==null,"no adelantar");
  exige(cola.size()==1,"no acumular tareas");
  lento.limpia();cola.get(0).run();
  lento.posicion(2,1,1,12000,p(60,0),5,5,true,true,500,ruta,dist);
  exige(lento.estado(12000,1).equals("{}"),"no recuperar un enlace antiguo");
  System.out.println("OK: bifurcación por el mismo lado, pantalla, voz y respuesta tardía");
  // PRO 31/12. No se pulsa nada antes de salir. Se aprende el ritmo sobre la ruta.
  for(int lado:new int[]{1,-1})for(int modo:new int[]{1,2}){
   double v=modo==1?1.4:5;
   List<Integer> consultas=new ArrayList<>();
   ControlDesvio auto=new ControlDesvio(Runnable::run,q->{consultas.add(q.perfil());return List.of(vuelta(q,lado));});
   for(int i=1;i<=16;i++)
    auto.automatica(lado,i*1000,p(100,(i-16)*v),5,v,false,true,500,ruta,dist,true);
   exige(consultas.isEmpty()&&auto.perfil()==modo,"aprende antes de desviarse sin calcular enlaces");
   int frases=0;
   for(int i=0;i*v<93;i++){
    String f=auto.automatica(lado,(i+17)*1000,p(i*v,0),5,v,true,true,500,ruta,dist,true);
    if(f!=null){frases++;exige(f.contains(lado==1?"izquierda":"derecha"),"lado desde el ramal real");}
   }
   exige(frases==1&&new HashSet<>(consultas).equals(Set.of(modo)),"un solo giro automático en el perfil esperado "+consultas);
   auto.limpia();
   exige(auto.perfil()==3&&auto.estado(100000,0).equals("{}"),"ruta nueva sin el perfil anterior");
  }
  ControlDesvio auto=new ControlDesvio(Runnable::run,q->List.of(vuelta(q,1)));
  for(int i=0;i<16;i++)
   auto.automatica(1,i*1000,p(i*1.4,0),4,i==13?7:1.4,false,true,500,ruta,dist,true);
  exige(auto.perfil()!=2,"un salto de velocidad no convierte la marcha en bici");
  for(int i=0;i<15;i++)auto.automatica(1,20000+i*1000,p(5*i,0),5,5,false,true,500,ruta,dist,true);
  for(int i=0;i<35;i++)auto.automatica(1,35000+i*1000,p(75+i,0),5,1,false,true,500,ruta,dist,true);
  exige(auto.perfil()==2,"la bici conserva el perfil al subir despacio");
  auto.limpia();
  // El aviso de salida se solapa con el primer giro. Se reevalúa, nunca se repite a destiempo.
  int cantos=0;
  for(int i=0;i<17;i++){
   String f=auto.automatica(1,1000+i*1000,p(5*i,0),5,5,true,true,500,ruta,dist,i>=14);
   if(f!=null){exige(i>=14,"voz bloqueada");cantos++;}
  }
  exige(cantos==1,"la salida no consume una orden aún válida "+cantos);
  for(boolean coincide:new boolean[]{false,true}){
   ControlDesvio dudoso=new ControlDesvio(Runnable::run,q->{
    Opcion a=vuelta(q,1);
    return List.of(coincide||q.perfil()==1?a:new Opcion(a.camino(),a.metros(),a.cruce(),a.falta(),"gira a la derecha"));
   });
   int voces=0;
   for(int i=0;i<34;i++){
    String f=dudoso.automatica(1,1000+i*1000,p(2.8*i,0),4,2.8,true,true,500,ruta,dist,true);
    if(f!=null)voces++;
   }
   exige(dudoso.perfil()==3&&voces==(coincide?1:0),"a ritmo incierto ambos perfiles deben coincidir");
  }
  System.out.println("OK: guía automática, dos sentidos, picos, cuesta, perfiles dudosos y solapamiento");
  // El tramo más cercano está detrás, en la vía de salida. La reincorporación
  // queda 1,3 km más adelante en el GPX, pero solo 100 m de frente por el atajo.
  for(int dir:new int[]{1,-1}){
   List<double[]> lazo=new ArrayList<>(List.of(p(0,0),p(0,-600),p(100,-600),p(100,0),p(100,300)));
   if(dir<0)Collections.reverse(lazo);
   double[] ds=new double[lazo.size()];
   for(int i=1;i<ds.length;i++)ds[i]=ds[i-1]+distancia(lazo.get(i-1),lazo.get(i));
   GuiaDinamica salto=new GuiaDinamica();
   Solicitud q=null;
   for(int i=0;i<5;i++){
    Solicitud x=salto.posicion(2,dir,20000+i*1000,p(i*5,0),4,5,dir>0?0:ds[4],lazo,ds);
    if(x!=null)q=x;
   }
   exige(q!=null&&q.metas().stream().anyMatch(m->Math.abs(m.punto()[0]*111195-55)<1&&
     Math.abs(m.punto()[1]*111195-100)<1),"faltó la salida en el sentido de la ruta después del atajo");
  }
  // En el mismo cruce la salida elegida por el GPX se combina con la entrada real.
  // Al invertir la ruta cambia el lado. En el ocho solo vale la visita que queda por delante.
  for(int lado:new int[]{1,-1})for(int dir:new int[]{1,-1}){
   ControlDesvio regreso=new ControlDesvio(Runnable::run,q->{
    Meta meta=q.metas().get(0);
    List<double[]> via=List.of(q.ultimo(),p(100,0),p(100,25*dir),meta.punto());
    Opcion o=interpreta(q,meta,via,List.of(new Nudo(1,2,false)));
    return o==null?List.of():List.of(o);
   });
   int avisos=0;
   for(int i=0;i<18;i++){
    String f=regreso.automatica(dir,20000+i*1000,p(100+lado*(i*5-100),0),4,5,true,true,500,ruta,dist,true);
    if(f!=null){
     avisos++;
     exige(f.contains(lado*dir==1?"izquierda":"derecha"),"el ramal y sentido deciden el lado "+f);
    }
   }
   exige(avisos==1,"una indicación para esta entrada, con la salida del GPX");
   regreso.automatica(dir,39000,p(100,15*dir),4,5,false,true,500+15*dir,ruta,dist,true);
   exige(regreso.estado(39000,0).equals("{}"),"se retira el enlace al regresar");
  }
  for(int dir:new int[]{1,-1}){
   List<double[]> och=new ArrayList<>(List.of(p(100,-400),p(100,0),p(100,200),p(300,200),p(300,-200),
     p(100,-200),p(100,0),p(100,400)));
   if(dir<0)Collections.reverse(och);
   double[] ds=new double[och.size()];
   for(int i=1;i<ds.length;i++)ds[i]=ds[i-1]+distancia(och.get(i-1),och.get(i));
   for(int k:new int[]{1,6}){
    int indice=dir>0?k:7-k;
    double m=ds[indice];
    GuiaDinamica misma=new GuiaDinamica();
    Solicitud q=null;
    for(int i=0;i<6;i++){
     Solicitud x=misma.posicion(2,dir,20000+i*1000,p(i*5,0),4,5,m-dir*80,och,ds);
     if(x!=null)q=x;
    }
    exige(q!=null&&Math.abs(q.metas().get(0).metro()-m-dir*55)<1,"usar la visita y el sentido correctos");
   }
  }
  System.out.println("OK: lazo largo y retorno por delante en ambos sentidos");
  // Sin ruta cargada se identifica la vía sin proponer una dirección.
  for(boolean acuerdo:new boolean[]{false,true}){
   CaminoLibre libre=new CaminoLibre(Runnable::run,q->{
    exige(q.metas().isEmpty(),"sin inventar destino");
    return new CaminoLibre.Via(acuerdo?12:q.perfil(),"Pista del monte");
   });
   for(int i=1;i<=13;i++)libre.posicion(i*1000,p(i*2.7,0),4,2.7);
   exige(libre.nombre(13000).equals(acuerdo?"Pista del monte":""),"sin ruta, acuerdo a ritmo incierto");
   exige(libre.nombre(30000).isEmpty(),"la lectura caduca");
   libre.posicion(14000,p(650,0),44,2.7);
   exige(libre.nombre(14000).isEmpty(),"quitar el nombre al perder señal");
  }
  List<Runnable> tareas=new ArrayList<>();
  CaminoLibre libre=new CaminoLibre(tareas::add,q->new CaminoLibre.Via(1,"Camino"));
  for(int i=0;i<20;i++)libre.posicion(1000+i*1000,p(i*5,0),4,5);
  exige(tareas.size()==1,"sin cola de consultas");
  libre.limpia();tareas.get(0).run();
  exige(libre.nombre(21000).isEmpty(),"respuesta vieja tras cambiar de ruta");
  System.out.println("OK: camino sin GPX, alternativas y señal caducada");
  // Un GPS que actualiza cada tres segundos debe poder leer el resultado anterior.
  ControlDesvio espaciado=new ControlDesvio(Runnable::run,q->List.of(vuelta(q,1)));
  int dice=0;
  for(int i=1;i<=7;i++){
   String f=espaciado.automatica(1,i*3000,p((i-1)*15,0),4,5,true,true,500,ruta,dist,true);
   if(f!=null){exige(f.contains("izquierda"),"lado con GPS espaciado");dice++;}
  }
  exige(dice==1,"la consulta siguiente no debe borrar el giro confirmado cada tres segundos");
  // El mapa vuelve a reconocer el ramal cuando solo faltan 28 m a 5 m/s.
  // El siguiente ciclo normal tardaría 3 s y su resultado llegaría tras otros 5 m.
  for(int lado:new int[]{1,-1})for(boolean conflicto:new boolean[]{false,true}){
   List<Long> fechas=new ArrayList<>();
   ControlDesvio justo=new ControlDesvio(Runnable::run,q->{
    fechas.add(q.fecha());
    if(q.ultimo()[1]*111195<71||q.ultimo()[1]*111195>=100)return List.of();
    Opcion a=vuelta(q,lado);
    if(conflicto&&q.ultimo()[1]*111195>74)
     return List.of(a,new Opcion(a.camino(),a.metros(),a.cruce(),a.falta(),"dudosa"));
    return List.of(a);
   });
   int frases=0;
   for(int i=0;i<13;i++){
    String f=justo.posicion(2,1,lado,1000+i*1000,p(47+i*5,0),5,5,true,true,500,ruta,dist);
    if(f!=null){
     frases++;
     exige(i==7&&f.contains("en 20 metros, gira a la "+(lado==1?"izquierda":"derecha")),"anticipar sin cambiar de lado "+f);
    }
   }
   exige(frases==(conflicto?0:1),"confirmación a tiempo tras recuperar la vía "+fechas);
   exige(fechas.equals(List.of(3000L,6000L,7000L,10000L,13000L)),"un solo cálculo adelantado "+fechas);
  }
  System.out.println("OK: al recuperar la vía, confirmar a tiempo o abstenerse ante conflicto");
  // Una bifurcación recta 9 m antes de la entrada no puede tapar el giro.
  for(int dir:new int[]{1,-1}){
   GuiaDinamica seguida=new GuiaDinamica();int vecesDoble=0;
   for(int i=0;i<16;i++){
    Solicitud q=marcha(seguida,2,dir,i,5);if(q==null)continue;
    Meta m=q.metas().get(0);
    List<double[]> via=List.of(q.ultimo(),p(91,0),p(100,0),p(100,25*dir),m.punto());
    Opcion o=interpreta(q,m,via,List.of(new Nudo(1,2,false),new Nudo(2,2,false)));
    String frase=seguida.confirma(q,List.of(o));
    if(frase!=null){
     vecesDoble++;
     exige(frase.contains("sigue de frente y enseguida gira a la "+(dir==1?"izquierda":"derecha")),"no terminar en sigue de frente "+frase);
    }
   }
   exige(vecesDoble==1,"avisar de los dos cruces una vez");
  }
  // La ventana de coincidencia con el GPX puede empezar 7 m antes del cruce real.
  // El rumbo de salida requiere ver parte de la vía DESPUÉS del cruce.
  GuiaDinamica ajustada=new GuiaDinamica();int cantosAjuste=0;
  for(int i=0;i<16;i++){
   Solicitud q=marcha(ajustada,2,1,i,5);if(q==null)continue;
   List<double[]> via=List.of(q.ultimo(),p(100,0),p(100,25),p(100,58));
   List<double[]> regreso=new ArrayList<>();
   for(int k=0;k<=18;k++)regreso.add(p(k>=12?98:100,58-5*k));
   Opcion o=interpreta(q,new Meta(p(100,58),regreso,558),via,List.of(new Nudo(1,2,false)));
   exige(Math.abs(o.falta()-o.metros()-7)<0.1,"el encaje se adelanta 7 m en el ensayo");
   if(ajustada.confirma(q,List.of(o))!=null)cantosAjuste++;
  }
  exige(cantosAjuste==1,"la línea de la propuesta no recorta la salida");
  System.out.println("OK: una única orden con el GPS cada tres segundos");




 }
}"""
with tempfile.TemporaryDirectory() as d:
 p=Path(d)/'Marcha.java'
 p.write_text(pruebas,encoding='utf8')
 subprocess.run(['javac','-d',d,carpeta/'GuiaDinamica.java',carpeta/'ControlDesvio.java',carpeta/'CaminoLibre.java',p],check=True)
 subprocess.run(['java','-cp',d,'com.trabakutik.gps.Marcha'],check=True)

# Contrato de la aplicación instalada. Los dos interruptores antiguos no pueden reaparecer.
servicio=Path('android/app/src/main/java/com/trabakutik/gps/TrackingService.java').read_text()
mapa=(carpeta/'MapaRutas.java').read_text()
assert 'ponPerfilDesvio' not in mapa and 'getInt("perfilDesvio"' not in mapa
assert 'getBoolean("sentidoFuera"' not in servicio
assert 'control.automatica(' in mapa and 'mapaDesvio.posicionLibre(' in servicio
assert 'desvioConMapa=mapaDesvio!=null&&!simulando;' in servicio
