// LA PIEZA 01 (base): el salto a la aplicacion, el enlace «intent://», el
// buscador sin tildes y los nombres de ruta. Cerrada el 1 de diciembre de 2026.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {pieza}=require('./pieza.cjs');
function carga({ua='',ruta='',guardado=null,app=false}={}){
 const saltos=[],almacen=new Map(guardado?[['trabakutik-salto','1']]:[]);
 // En Node reciente «navigator» es un accesor de solo lectura de globalThis: una
 // asignacion normal no hace nada y la pieza veria el «Node.js/xx» de verdad.
 const previo=Object.getOwnPropertyDescriptor(globalThis,'navigator');
 Object.defineProperty(globalThis,'navigator',{value:{userAgent:ua},configurable:true,writable:true});
 try{
  const c=pieza('01-base.js',{
   window:app?{TrabakutikAndroid:{}}:{},
   location:{search:ruta?'?ruta='+ruta:'',replace:u=>saltos.push(u)},
   sessionStorage:{getItem:k=>almacen.get(k)??null,setItem:(k,v)=>almacen.set(k,v)}},
   {document:{documentElement:{classList:{add(){}}}}});
  return {c,saltos,almacen};
 }finally{
  if(previo)Object.defineProperty(globalThis,'navigator',previo);else delete globalThis.navigator;
 }
}
test('enlaceApp: abre la app con la ruta y, si no esta instalada, va a la pagina de descarga',()=>{
 const {c}=carga();
 assert.equal(c.enlaceApp('ugunaotzarreta'),
  'intent://navegar?ruta=ugunaotzarreta#Intent;scheme=trabakutikgps;package=com.trabakutik.gps;S.browser_fallback_url='
  +encodeURIComponent('https://eltzubi.github.io/trabakutik-gps-pruebas/instalar.html')+';end');
 assert(c.enlaceApp('a b&c').includes('ruta=a%20b%26c'),'el nombre se codifica');
});
test('Desde la web, en Android y con ?ruta=, salta a la aplicacion una sola vez por pestaña',()=>{
 let {saltos,almacen}=carga({ua:'Mozilla/5.0 (Linux; Android 14)',ruta:'oiz'});
 assert.equal(saltos.length,1);assert(saltos[0].startsWith('intent://navegar?ruta=oiz#Intent'));
 assert.equal(almacen.get('trabakutik-salto'),'1');
 ({saltos}=carga({ua:'Mozilla/5.0 (Linux; Android 14)',ruta:'oiz',guardado:true}));
 assert.equal(saltos.length,0,'ya saltó en esta pestaña: no atrapa a quien vuelve a propósito');
});
test('No salta dentro de la app, en un ordenador, sin ruta o con una ruta rara',()=>{
 const android='Mozilla/5.0 (Linux; Android 14)';
 assert.equal(carga({ua:android,ruta:'oiz',app:true}).saltos.length,0,'dentro de la app');
 assert.equal(carga({ua:'Mozilla/5.0 (X11; Linux x86_64)',ruta:'oiz'}).saltos.length,0,'en un ordenador');
 assert.equal(carga({ua:android}).saltos.length,0,'sin ?ruta=');
 assert.equal(carga({ua:android,ruta:'../../etc'}).saltos.length,0,'una ruta con caracteres raros no se acepta');
});
test('sinTildes, toName y fmt',()=>{
 const {c}=carga();
 assert.equal(c.sinTildes('Dólmenes de Ñandú'),'dolmenes de nandu');
 c.nombresDeRuta={'oiz.html':'Vuelta a Oiz'};
 assert.equal(c.toName({href:'oiz.html'}),'Vuelta a Oiz');
 assert.equal(c.toName({href:'zengotita-garai_x.html'}),'zengotita garai x','sin título: el nombre del archivo, sin guiones');
 assert.equal(c.fmt(950),'950 m');assert.equal(c.fmt(1500),'1,50 km');
});

test('partesCifra separa signo, número y unidad sin perder ni cambiar el texto',()=>{
 const {partesCifra:p}=carga().c;
 assert.deepEqual(p('178 m'),{pre:'',num:'178',uni:' m'});
 assert.deepEqual(p('≈456 m'),{pre:'≈',num:'456',uni:' m'});
 assert.deepEqual(p('46,18 km'),{pre:'',num:'46,18',uni:' km'});
 assert.deepEqual(p('12 min'),{pre:'',num:'12',uni:' min'});
 assert.deepEqual(p('1:05'),{pre:'',num:'1:05',uni:''});
 assert.equal(p('—'),null);assert.equal(p(''),null);assert.equal(p(null),null);
 for(const t of ['178 m','≈456 m','46,18 km','1:05']){const x=p(t);assert.equal(x.pre+x.num+x.uni,t)}
});

test('Búsqueda en euskera y castellano por la misma ruta sin duplicar ni confundir Astarloko',()=>{
 const {c}=carga();
 const {es,eu}=require('../data/rutas.json');
 c.nombresDeRuta=Object.fromEntries(Object.values(es).map(r=>[r.h,r.n]));
 c.indexaIdiomas(es,eu);
 for(const [id,r] of Object.entries(es)){
  const t={href:r.h};
  assert.ok(c.resultadoRuta(t,r.n));
  assert.ok(c.resultadoRuta(t,eu[id].n));
 }
 const t={href:'astarlokoatxa.html'};
 assert.equal(c.resultadoRuta(t,'URJAUZIAK'),eu.astarlokoatxa.n);
 assert.equal(c.resultadoRuta(t,'cascada'),es.astarlokoatxa.n);
 assert.ok(c.buscaGuardada(es.astarlokoatxa.n,'ur jauziak'));
 assert.ok(c.buscaGuardada(eu.astarlokoatxa.n,'cascada'));
 assert.equal(c.resultadoRuta({href:'trabakuaastarlokoatxa.html'},'ur jauziak'),null);
});
