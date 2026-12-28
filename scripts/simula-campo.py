"""SIMULADOR DE CAMPO (T10 del plan del autor, 27 dic 2026).

Hace pasar el codigo de produccion del servicio (NavigationMetrics.project, checkDeviation, decideSentido, checkTurns y
checkCurvas) por las rutas publicadas, en los dos sentidos, con un GPS que falla como en el monte. Como la posicion de verdad
se conoce -siempre va por la ruta-, lo que sale mal se cuenta solo:
 - omitidos: cruces por los que se pasa sin una sola frase;
 - tarde: el «ahora» suena con menos de 1 s, o ya pasado el cruce;
 - repetidos: el mismo aviso dos veces;
 - fuera: veces que dice «fuera del recorrido» sin haber salido;
 - vuelta: veces que cree que vas en sentido contrario, y cuantos segundos.
El ruido es siempre el mismo (semilla por ruta), asi que dos versiones se comparan una a una.

  python3 scripts/simula-campo.py                    las 86 rutas, como la publica
  python3 scripts/simula-campo.py --pro              como la Pro
  python3 scripts/simula-campo.py --rapido --candado las de la bateria; falla si algo empeora
  python3 scripts/simula-campo.py --rapido --escribe-base
  ... --solo saltos,bosque   solo esos GPS
  ... --detalle   que cruces y en que ruta        ... --salida f.json   para comparar dos versiones
NO mide: el retraso del GPS ni lo que tarda la voz. NavigationMetrics caduca el rumbo por reloj real, y aqui no corre.
"""
import json, os, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BASE = ROOT / 'tests/referencia/simula-campo.json'
RAPIDAS = ('mendibilatzetik', 'iturreta', 'asuntzabira', 'dhbide', 'urko', 'aixola', 'longa', 'arteta')
# nombre: error tipico en m, precision que dice el GPS, un salto de 60 m cada tantos s, un corte de 60 s cada tantos s
ESCENARIOS = {'limpio': (1, 5, 0, 0), 'normal': (4, 8, 0, 0), 'bosque': (9, 20, 0, 0), 'saltos': (4, 8, 300, 0), 'cortes': (4, 8, 0, 600)}
VELOCIDADES = (5, 18, 40)
CAMPO = r'''
 static final class Aviso{double v=Double.NaN,ya=Double.NaN;int veces=0;}
 public static void main(String[] a) throws Exception {
  double kmh=Double.parseDouble(a[0]),sig=Double.parseDouble(a[1]);float acc=Float.parseFloat(a[2]);int salto=Integer.parseInt(a[3]),corte=Integer.parseInt(a[4]);
  for(int f=5;f<a.length;f++)for(int dir:new int[]{1,-1})simula(new java.io.File(a[f]),kmh,sig,acc,salto,corte,dir);
 }
 static void simula(java.io.File f,double kmh,double sig,float acc,int salto,int corte,int dir)throws Exception{
  NativeTurnsTest c=new NativeTurnsTest();c.hayReves=true;c.velocidadSuave=kmh/3.6;
  try(Scanner in=new Scanner(new java.io.BufferedReader(new java.io.FileReader(f))).useLocale(Locale.ROOT)){
   int n=in.nextInt();for(int i=0;i<n;i++)c.route.add(new double[]{in.nextDouble(),in.nextDouble()});
   for(ArrayList<double[]> l:Arrays.asList(c.turns,c.turnsReves)){
    int k=in.nextInt();for(int i=0;i<k;i++)c.leeGiro(in,l);
   }
  }
  c.metrics.configure(c.route,Collections.emptyList());
  double[] d=c.metrics.distance;double total=d[d.length-1],v=kmh/3.6;
  c.ponSentido(dir);
  Random r=new Random(f.getName().hashCode()*31L+dir);
  double k=Math.exp(-1/20.0),q=Math.sqrt(1-k*k)*sig,e=0,no=0,se=0,sn=0;int quedaSalto=0,quedaCorte=0,i=0;
  ArrayList<double[]> lista=dir>0?c.turns:c.turnsReves;String pre=dir>0?"":"r";
  Map<String,Aviso> dichos=new HashMap<>();Set<String> antes=new HashSet<>();ArrayList<double[]> cortes=new ArrayList<>();
  int fuera=0,vuelta=0,segVuelta=0,segFuera=0;boolean off=false;int sen=dir;
  SystemClock.reloj=1000;
  for(double m=0;m<=total;m+=v){
   SystemClock.reloj+=1000;int s=(int)(SystemClock.reloj/1000);
   e=k*e+q*r.nextGaussian();no=k*no+q*r.nextGaussian();
   if(corte>0&&s%corte==0){quedaCorte=60;cortes.add(new double[]{m,m+60*v});}
   if(quedaCorte>0){quedaCorte--;continue;}
   if(salto>0&&s%salto==0){double g=r.nextDouble()*2*Math.PI;se=60*Math.cos(g);sn=60*Math.sin(g);quedaSalto=3;}
   double along=dir>0?m:total-m;
   if(dir>0)while(i<d.length-2&&d[i+1]<along)i++;else{if(m==0)i=d.length-2;while(i>0&&d[i]>along)i--;}
   double l=d[i+1]-d[i],t=l>0?(along-d[i])/l:0;double[] p=c.route.get(i),z=c.route.get(i+1);
   double la=p[0]+t*(z[0]-p[0]),lo=p[1]+t*(z[1]-p[1]);
   Location g=new Location(0);
   g.lat=la+(no+(quedaSalto>0?sn:0))/111195;g.lon=lo+(e+(quedaSalto>0?se:0))/(111195*Math.cos(Math.toRadians(la)));g.acc=acc;g.speed=(float)v;
   if(quedaSalto>0)quedaSalto--;
   c.actualizaVelocidad(g);c.posicion(g);
   if(c.offRoute){segFuera++;if(!off)fuera++;}off=c.offRoute;
   if(c.sentido!=dir){segVuelta++;if(sen==dir)vuelta++;}sen=c.sentido;
   if(!c.warnedTurns.equals(antes)){
    for(String w:c.warnedTurns)if(!antes.contains(w)&&w.startsWith(pre)&&(dir>0?!w.startsWith("r"):true)&&!w.startsWith("curva")){
     int b=w.lastIndexOf(':');String fase=w.substring(b+1);if(fase.equals("curva"))continue;
     int n=Integer.parseInt(w.substring(pre.length(),b));if(n>=lista.size())continue;
     double falta=(d[(int)lista.get(n)[0]]-along)*dir/v;
     Aviso x=dichos.computeIfAbsent(String.valueOf(n),y->new Aviso());
     if(fase.equals("3")){if(!Double.isNaN(x.ya))x.veces++;else x.ya=falta;}
     else if(Double.isNaN(x.v))x.v=falta;
    }
    antes=new HashSet<>(c.warnedTurns);
   }
  }
  int cruces=0,omit=0,tarde=0,rep=0;StringBuilder det=new StringBuilder();
  for(int n=0;n<lista.size();n++){
   double[] g=lista.get(n);if(g[2]==0||g[2]==3||(g[2]==5&&g[3]==0&&g[4]==1))continue;
   double al=dir>0?d[(int)g[0]]:total-d[(int)g[0]];if(al<60||al>total-60)continue;
   boolean tapado=false;for(double[] x:cortes)if(al>=x[0]&&al-v*6<=x[1])tapado=true;if(tapado)continue;
   cruces++;Aviso x=dichos.get(String.valueOf(n));
   if(x==null){omit++;det.append(String.format(Locale.ROOT," O%.3f",d[(int)g[0]]/1000));}
   else{rep+=x.veces;if(!Double.isNaN(x.ya)?x.ya<1:!(x.v>=1)){tarde++;det.append(String.format(Locale.ROOT," T%.3f",d[(int)g[0]]/1000));}}
  }
  System.out.printf(Locale.ROOT,"%s\t%d\t%.1f\t%d\t%d\t%d\t%d\t%d\t%d\t%d\t%d\t%s%n",f.getName().replace(".txt",""),dir,total/1000,cruces,omit,tarde,rep,fuera,segFuera,vuelta,segVuelta,det.toString().trim());
 }
 public static void repeticion(String[] args) throws Exception {'''
CAMPOS = ('km', 'cruces', 'omitidos', 'tarde', 'repetidos', 'fuera', 'seg_fuera', 'vuelta', 'seg_vuelta')


def simula(pro, rapido, java='java'):
    with tempfile.TemporaryDirectory() as tmp:
        tmp = Path(tmp)
        (tmp / 'rutas').mkdir()
        subprocess.run(['node', 'scripts/auditoria-avisos.cjs', '--saca-giros', str(tmp / 'rutas')] + (['--oficial'] if pro else []), cwd=ROOT, check=True)
        if '--candado' in sys.argv:
            # La entrada del simulador se valida ANTES de reducir a las rutas rápidas.
            subprocess.run([sys.executable, 'tests/cruces_simulador.py', str(tmp / 'rutas')] +
                           (['--pro'] if pro else []), cwd=ROOT, check=True)
        fuente = tmp / 'NativeTurnsTest.java'
        subprocess.run([sys.executable, 'scripts/test-native-turns.py', '--replay', '--saca', str(fuente)] + (['--pro'] if pro else []), cwd=ROOT, check=True)
        texto = fuente.read_text()
        marca = ' public static void main(String[] args) throws Exception {'
        if texto.count(marca) != 1:
            raise SystemExit('el arnes ha cambiado: no encuentro su main')
        # sin la voz por pantalla: aqui se cuentan los avisos, no las frases
        texto = texto.replace(marca, CAMPO).replace(' System.out.printf(Locale.ROOT,"%d\\t%s\\t%s%n"', ' if(false)System.out.printf(Locale.ROOT,"%d\\t%s\\t%s%n"')
        fuente.write_text(texto)
        subprocess.run(['javac', '-nowarn', '-d', str(tmp), str(fuente)], check=True, stderr=subprocess.DEVNULL)
        rutas = sorted(p for p in (tmp / 'rutas').glob('*.txt') if not rapido or p.stem in RAPIDAS)

        def una(caso):
            nombre, kmh = caso
            orden = [java, '-XX:+UseSerialGC', '-cp', str(tmp), 'com.trabakutik.gps.NativeTurnsTest', str(kmh), *map(str, ESCENARIOS[nombre]), *map(str, rutas)]
            r = subprocess.run(orden, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
            if r.returncode:
                raise SystemExit(r.stderr[-1500:])
            return caso, [x.split('\t') for x in r.stdout.splitlines()]
        solo = sys.argv[sys.argv.index('--solo') + 1].split(',') if '--solo' in sys.argv else ESCENARIOS
        casos = [(n, k) for n in ESCENARIOS if n in solo for k in VELOCIDADES]
        with ThreadPoolExecutor(os.cpu_count() or 2) as hilos:
            return dict(hilos.map(una, casos))


def suma(filas):
    t = dict.fromkeys(CAMPOS, 0)
    for f in filas:
        for c, x in zip(CAMPOS, f[2:11]):
            t[c] += float(x)
    return {c: round(x) for c, x in t.items()}


def main():
    pro, rapido = '--pro' in sys.argv, '--rapido' in sys.argv
    res = simula(pro, rapido)
    tabla = {f'{n} {k}': suma(f) for (n, k), f in res.items()}
    print(f"{'Pro' if pro else 'Publica'}, {len(next(iter(res.values()))) // 2} rutas en los dos sentidos")
    print(f"{'GPS':8}{'km/h':>5}{'cruces':>8}{'omitidos':>10}{'tarde':>7}{'repet.':>8}{'«fuera»':>9}{'(s)':>7}{'al reves':>10}{'(s)':>7}")
    for (n, k), f in res.items():
        t = tabla[f'{n} {k}']
        print(f"{n:8}{k:5}{t['cruces']:8}{t['omitidos']:10}{t['tarde']:7}{t['repetidos']:8}{t['fuera']:9}{t['seg_fuera']:7}{t['vuelta']:10}{t['seg_vuelta']:7}")
    if '--detalle' in sys.argv:
        for (n, k), f in res.items():
            for x in f:
                if any(int(y) for y in x[4:11]):
                    print(n, k, x[0], 'ida' if x[1] == '1' else 'vuelta', dict(zip(CAMPOS[2:], map(int, x[4:11]))), x[11] if len(x) > 11 else '')
    if '--salida' in sys.argv:
        Path(sys.argv[sys.argv.index('--salida') + 1]).write_text(json.dumps({f'{n} {k}': f for (n, k), f in res.items()}))
    clave = 'pro' if pro else 'publica'
    base = json.loads(BASE.read_text()) if BASE.exists() else {}
    if '--escribe-base' in sys.argv:
        base[clave] = tabla
        BASE.write_text(json.dumps(base, ensure_ascii=False, indent=1) + '\n')
        print('Base escrita.')
    if '--candado' in sys.argv:
        # Un cambio de reglas mueve algun cruce: se deja un margen de 2 o del 5 %, y nada mas.
        mal = []
        for caso, t in tabla.items():
            for c in CAMPOS[2:]:
                antes = base.get(clave, {}).get(caso, {}).get(c)
                if antes is None:
                    mal.append(f'{caso}: falta la base')
                    break
                if t[c] > antes + max(30 if c.startswith('seg') else 2, antes * .05):
                    mal.append(f'{caso}: {c} {antes} -> {t[c]}')
        print('\n'.join(mal) if mal else 'Candado de campo: nada empeora')
        return 1 if mal else 0
    return 0


if __name__ == '__main__':
    sys.exit(main())
