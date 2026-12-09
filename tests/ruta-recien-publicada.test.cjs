// UNA RUTA RECIEN PUBLICADA LLEGABA SIN TRAZADO (9 dic 2026). Al darle a
// «Navegar con la app» en una ficha nueva, el service worker podia entregar
// la copia vieja de trailhead.json -plazo de 4 s- y la ruta no estaba. Si la
// ruta pedida no esta, se vuelve a pedir la lista con un parametro que no
// tiene copia guardada, y se elige al llegar.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {pieza,arranque10}=require('./pieza.cjs');
function contexto(respuesta){
 const pedidas=[],elegidas=[];
 const c=pieza('10-aplicacion.js',{
  fetchRouteJson:async(url,op)=>{pedidas.push([url,op]);if(respuesta instanceof Error)throw respuesta;return respuesta},
  selectRoute:i=>elegidas.push(i),refreshRouteLayers:()=>{},showRoutesIfOpen:()=>{},
  mode:'nav',routePoints:[],tracks:[]},arranque10());
 return {c,pedidas,elegidas};
}
const pt=[[43.2,-2.5],[43.21,-2.51]];
test('El índice de una ruta no depende de «.html»',()=>{
 const {c}=contexto(null);
 const lista=[{href:'iturreta.html'},{href:'barinagazuzen.html'}];
 assert.equal(c.indiceDeRuta(lista,'barinagazuzen'),1);
 assert.equal(c.indiceDeRuta(lista,'barinagazuzen.html'),1);
 assert.equal(c.indiceDeRuta(lista,'otra'),-1);
 assert.equal(c.indiceDeRuta(lista,null),-1);
});
test('Si la ruta llega en la segunda petición, se elige',async()=>{
 const {c,pedidas,elegidas}=contexto({tracks:[{href:'iturreta.html',points:pt},{href:'barinagazuzen.html',points:pt}]});
 assert.equal(await c.rutaNuevaSinCopia('barinagazuzen'),true);
 assert.deepEqual(elegidas,[1]);
 const [url,op]=pedidas.at(-1);
 assert.match(url,/^data\/trailhead\.json\?ruta=barinagazuzen&t=\d+$/,'tiene que llevar parametro: asi no hay copia que devolver');
 assert.equal(op.cache,'no-store');
});
test('Si tampoco está, o no hay red, no se elige nada y se avisa fuera',async()=>{
 let r=contexto({tracks:[{href:'iturreta.html',points:pt}]});
 assert.equal(await r.c.rutaNuevaSinCopia('barinagazuzen'),false);
 assert.deepEqual(r.elegidas,[]);
 r=contexto(new Error('sin red'));
 assert.equal(await r.c.rutaNuevaSinCopia('barinagazuzen'),false);
});
