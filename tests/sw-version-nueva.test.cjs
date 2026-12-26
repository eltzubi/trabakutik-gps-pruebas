// UNA VERSION NUEVA DE sw.js NO PUEDE DEJAR EL MOVIL PEOR QUE ANTES (26 dic 2026). Con una raya de cobertura bajaba
// sw.js y fallaba lo demas: la instalacion se daba por buena, se borraba la copia que servia y, sin red, la pagina no
// abria. Y con buena cobertura se perdian los trazados finos y los cruces guardados. Se corre el sw.js de verdad.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..'),RAIZ='https://eltzubi.github.io/trabakutik-gps-pruebas/';
const codigo=fs.readFileSync(path.join(root,'sw.js'),'utf8');
const RAW='https://raw.githubusercontent.com/eltzubi/Rutas-Mallabia/main/data/';
const entera=u=>new URL(typeof u==='string'?u:u.url,RAIZ).href;
const texto=async(c,u)=>{const r=await c.match(u);return r?r.text():undefined};
function movil(){
 const todas=new Map();
 const abre=n=>{if(!todas.has(n)){const m=new Map();todas.set(n,{
  match:async u=>m.get(entera(u))?.clone(),put:async(u,r)=>{const cuerpo=await r.blob();m.set(entera(u),new Response(cuerpo,{status:r.status}))},
  add:async function(u){const r=await c.red(entera(u));if(!r.ok)throw TypeError('estado');await this.put(u,r)},
  keys:async()=>[...m.keys()].map(url=>({url})),delete:async u=>m.delete(entera(u))})}return todas.get(n)};
 const caches={open:async n=>abre(n),keys:async()=>[...todas.keys()],delete:async n=>todas.delete(n),
  match:async u=>{for(const x of todas.values()){const r=await x.match(u);if(r)return r}}};
 const c={caches,abre,red:null,
  // Como el navegador: si «install» falla, la version nueva se descarta y no se activa.
  async actualiza(version,red){
   c.red=red;const oye={};
   const ctx={URL,Response,Promise,setTimeout,clearTimeout,caches,fetch:async r=>red(entera(r)),
    Request:class{constructor(u,o){this.url=entera(u);Object.assign(this,o)}},
    self:{location:new URL(RAIZ+'sw.js'),addEventListener:(t,f)=>{oye[t]=f},skipWaiting(){},clients:{claim(){}}}};
   vm.createContext(ctx);
   const s=codigo.replace(/const VERSION_CONCHA = '[^']+'/,"const VERSION_CONCHA = '"+version+"'");
   assert(s.includes("'"+version+"'"));vm.runInContext(s,ctx);
   const lanza=t=>{let p;oye[t]({waitUntil:x=>{p=x}});return p};
   try{await lanza('install')}catch(e){return false}
   await lanza('activate');return true;
  }};
 return c;
}
const buena=v=>async u=>new Response(v+' '+u.slice(RAIZ.length));
const caida=async()=>{throw TypeError('Failed to fetch')};
const error503=async()=>new Response('ocupado',{status:503});
async function conCopia(){const m=movil();assert.equal(await m.actualiza('a',buena('v1')),true);return m}

test('Con la red caida, con 503 o a medias, se queda la version que abria',async()=>{
 const aMedias=async u=>/leaflet\.js|rutas\.json/.test(u)?caida():buena('v2')(u);
 const cortada=async u=>/nuevo\.html/.test(u)?new Response(new ReadableStream({start(x){x.error(TypeError('cortado'))}})):buena('v2')(u);
 for(const [caso,red] of Object.entries({caida,error503,aMedias,cortada})){
  const m=await conCopia();
  assert.equal(await m.actualiza('b',red),false,caso+': la nueva no se instala');
  for(const f of ['nuevo.html','vendor/leaflet/leaflet.js','data/rutas.json'])assert.equal(await texto(m.caches,f),'v1 '+f,caso+': '+f);
  assert.equal(await m.actualiza('b',buena('v2')),true,caso+': con cobertura entra a la siguiente');
  assert.equal(await texto(m.caches,'nuevo.html'),'v2 nuevo.html');
 }
});
test('Sin cambiar el nombre de la concha tampoco se estropea la copia',async()=>{
 const m=await conCopia();
 assert.equal(await m.actualiza('a',async u=>/leaflet/.test(u)?caida():buena('v2')(u)),false);
 assert.equal(await texto(m.caches,'nuevo.html'),'v1 nuevo.html');
});
test('Lo guardado para el monte sobrevive a la version nueva, y lo viejo de la pagina no',async()=>{
 const m=await conCopia(),vieja=m.abre('concha-a');
 await vieja.put(RAW+'oiz.json',new Response('trazado de Oiz'));
 await vieja.put(RAW+'cruces-zona.json',new Response('cruces'));
 await vieja.put('nuevo-qa.html',new Response('pagina retirada'));
 await m.abre('cruces-teselas').put(RAW+'cruces/t_1_2.json?f=x',new Response('cruces de fuera'));
 await m.abre('mapas-gps-1').put('https://www.ign.es/t',new Response('mapa'));
 await m.abre('teselas-gps-2').put('https://www.ign.es/u',new Response('tesela'));
 assert.equal(await m.actualiza('b',buena('v2')),true);
 assert.equal(await texto(m.caches,RAW+'oiz.json'),'trazado de Oiz');
 assert.equal(await texto(m.caches,RAW+'cruces-zona.json'),'cruces');
 assert.equal(await texto(m.caches,RAW+'cruces/t_1_2.json?f=x'),'cruces de fuera');
 assert.equal(await texto(m.caches,'https://www.ign.es/t'),'mapa');
 assert.equal(await texto(m.caches,'https://www.ign.es/u'),'tesela');
 assert.equal(await texto(m.caches,'data/rutas.json'),'v2 data/rutas.json','lo recien bajado manda sobre lo viejo');
 assert.equal(await texto(m.caches,'nuevo-qa.html'),undefined);
 assert(!(await m.caches.keys()).includes('concha-a'));
});
test('Un dato retirado del servidor (404) no bloquea las versiones nuevas para siempre',async()=>{
 const m=await conCopia();
 assert.equal(await m.actualiza('b',async u=>/fuentes\.json/.test(u)?new Response('',{status:404}):buena('v2')(u)),true);
 assert.equal(await texto(m.caches,'nuevo.html'),'v2 nuevo.html');
 assert.equal(await m.actualiza('c',async u=>/nuevo\.html/.test(u)?new Response('',{status:404}):buena('v3')(u)),false,'sin la pagina, no');
});
test('Primera vez: sin un dato se instala igual; sin la pagina, no, y se reintenta',async()=>{
 const m=movil();
 assert.equal(await m.actualiza('a',async u=>/nuevo\.html/.test(u)?caida():buena('v1')(u)),false);
 assert.equal(await m.actualiza('a',async u=>/alturas/.test(u)?caida():buena('v1')(u)),true);
 assert.equal(await texto(m.caches,'nuevo.html'),'v1 nuevo.html');
});
test('Todo script y estilo que la pagina carga de aqui se guarda al instalar',async()=>{
 const m=await conCopia(),html=fs.readFileSync(path.join(root,'nuevo.html'),'utf8');
 const suyos=[...html.matchAll(/<(?:script|link)\b[^>]*?(?:src|href)="(vendor\/[^"]+\.(?:js|css))"/g)].map(x=>x[1]);
 assert(suyos.length>=4,'se han encontrado: '+suyos);
 for(const f of suyos)assert(await texto(m.caches,f),f+' no se guarda: sin red faltaria');
});
