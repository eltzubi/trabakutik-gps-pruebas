// MIRA LOS NOMBRES ANTES DE QUE CORRA NADA.
//
// El JavaScript de nuevo.html son 3.698 lineas en un solo ambito, y el fallo
// que mas me repito al tocarlo es de nombres: llamar a algo que no existe en
// ese ambito, escribirlo mal, o usar una variable antes de declararla. Eso no
// se ve hasta que corre esa rama concreta, y a veces no corre en ninguna
// prueba. TypeScript lo dice en dos segundos leyendo el fichero, SIN cambiar
// ni una linea de lo que se publica: aqui solo se usa como corrector.
//
// Lo que tumba la comprobacion son los fallos de nombre, que hoy son cero:
//   TS2304 no existe ese nombre      TS2552 no existe, ¿querias decir...?
//   TS2448 usado antes de declarar   TS2454 usado sin asignar
//   TS2300 declarado dos veces       TS2588 asignar a una constante
//   TS2451 const/let repetido en el mismo ambito
//   TS2323 el mismo nombre declarado dos veces (dos funciones, p.ej.)
// TS2451 se anadio el 23 de noviembre de 2026: un «const JUNTOS_M» nuevo en la
// pieza 08 choco con el de la 04, las diez piezas comparten un ambito y la
// pagina entera murio al cargar. Esto decia «0 de nombres» y el fallo salio
// en Chromium, tres minutos mas tarde y sin decir por que.
// TS2323 se anadio el 29 de noviembre de 2026, y por la misma razon pero con
// una funcion en vez de un const: las piezas 08 y 10 declaraban las dos
// «teselasDeRuta», cosas distintas, y en la pagina ganaba la de la 10. La de
// los cruces dejo de existir y las rutas de fuera de la caja de Mallabia se
// quedaron sin datos de cruces. TS2451 no lo cogia -ese es de const y let- y
// TS2300 tampoco. Lo decia TS2323, «cannot redeclare exported variable», que
// estaba contado entre los avisos que no cortan: los 144 de entonces eran los
// 142 de ahora mas estos dos. Las pruebas no podian verlo porque
// cargan cada pieza por separado.
// Lo demas -propiedades sobre any, un numero donde se espera un texto- sale
// como aviso y no corta: en JavaScript funciona y el codigo lleva asi años.
const {execFileSync}=require('node:child_process');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const raiz=path.resolve(__dirname,'..');
const MORTALES=new Set(['TS2451','TS2304','TS2552','TS2448','TS2454','TS2300','TS2588','TS2323']);
const html=fs.readFileSync(path.join(raiz,'nuevo.html'),'utf8');
const a=html.indexOf('<script>'),b=html.lastIndexOf('</script>');
if(a<0||b<a){console.error('No encuentro el bloque de JavaScript de nuevo.html');process.exit(1)}
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'tipos-'));
fs.writeFileSync(path.join(dir,'app.js'),html.slice(a+8,b));
// Lo que el navegador trae puesto y el fichero no declara: Leaflet y los
// puentes que mete la aplicacion de Android.
fs.writeFileSync(path.join(dir,'globales.d.ts'),`declare const L: any;
declare const clasificaCruce: any;
interface Window {
  TrabakutikAndroid?: any; TrabakutikRoutes?: any; webkitAudioContext?: any;
  trabakutikSyncNative?: any; trabakutikNativeGpxSaved?: any;
  __creator?: any; __sinRed?: any; __native?: any; __m?: any; __avisaMapaTamano?: any;
}
`);
// En esta maquina tsc esta en el PATH; en un runner limpio, no. Se prueba
// primero el binario y si no esta se tira de npx, que lo baja.
function corre(orden,args){return execFileSync(orden,args,{cwd:dir,encoding:'utf8'})}
let salida='';
try{
 try{corre('tsc',['--version'])}catch(e){corre('npx',['-y','-p','typescript@5.6.3','tsc','--version'])}
}catch(e){console.error('No hay TypeScript y no se ha podido bajar: '+e.message);process.exit(1)}
let cual='tsc';
try{corre('tsc',['--version'])}catch(e){cual='npx'}
// «-p typescript tsc» y no «typescript» a secas: el paquete se llama
// typescript pero su programa es tsc, y «npx typescript» falla siempre con
// «could not determine executable to run». Asi estuvo fallando en GitHub en
// todas las subidas del 15 y 16 de noviembre de 2026 sin que se notara aqui,
// donde tsc ya esta instalado.
const antes=cual==='npx'?['-y','-p','typescript@5.6.3','tsc']:[];
try{
 corre(cual,[...antes,'--noEmit','--allowJs','--checkJs','--noImplicitAny','false',
   '--strictNullChecks','false','--target','es2022','--lib','es2022,dom',
   'globales.d.ts','app.js']);
}catch(e){
 salida=(e.stdout||'')+(e.stderr||'');
 // tsc sale con 2 cuando hay avisos de tipos, y eso es lo normal aqui. Lo que NO
 // es normal es salir mal SIN un solo diagnostico: es que ha muerto (sin
 // memoria, opcion mal puesta, salida demasiado grande) y no ha mirado nada.
 if(!/error TS\d+/.test(salida)){
  console.error('tsc ha fallado sin dar diagnosticos (estado '+e.status+', senal '+e.signal+'): no se ha comprobado nada.\n'+salida.slice(0,500));
  process.exit(1);
 }
}
const lineas=salida.split('\n').filter(l=>/error TS\d+/.test(l));
const mortales=lineas.filter(l=>MORTALES.has((l.match(/error (TS\d+)/)||[])[1]));
for(const l of mortales)console.error('FALLO  '+l);
console.log('revisa-tipos: %d avisos, %d de nombres',lineas.length-mortales.length,mortales.length);
if(mortales.length){
 console.error('\nSon fallos de nombre: algo que no existe en ese ámbito, mal escrito o usado antes de declararlo.');
 process.exit(1);
}
