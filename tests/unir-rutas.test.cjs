'use strict';
// UNIR TUS RUTAS (pieza 05a): «Crear ruta» con una ruta abierta la carga entera
// y «Añadir ruta mía» la añade al borrador con su enlace. Se prueba con el
// modelo de siempre (anclasGps, tramosGps) y con un planificador de mentira.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {pieza}=require('./pieza.cjs');

const R=Math.PI/180;
const dist=(a,b)=>{const y=(a[0]-b[0])*R,x=(a[1]-b[1])*R;return 6371000*2*Math.asin(Math.min(1,Math.sqrt(Math.sin(y/2)**2+Math.cos(a[0]*R)*Math.cos(b[0]*R)*Math.sin(x/2)**2)))};
// Una ruta de prueba hacia el este, de n puntos, a ~11 m entre punto y punto.
const ruta=(lat,lon,n)=>Array.from({length:n},(_,k)=>[lat,lon+k*0.00014,100+k]);

function entorno(extra={}){
 const red={nodos:[],ady:[]},avisos=[],llamadas=[];
 const e={
  redGps:red,anclasGps:[],tramosGps:[],dist,calculandoMapaGps:false,tramoSinCamino:null,
  fmt:m=>m>=1000?(m/1000).toFixed(2)+' km':Math.round(m)+' m',
  notice:t=>avisos.push(t),estadoMapaGps:()=>{},updateDraw:()=>{llamadas.push('dibuja')},
  nodoManualGps:(lat,lon,h=null)=>{red.nodos.push([lat,lon,h]);red.ady.push([]);return red.nodos.length-1},
  cierraEnElInicio:p=>{const a=e.anclasGps;if(a.length<2||!p)return null;const i=red.nodos[a[0]];return i&&dist(i,p)<5?a[0]:null},
  // El planificador de mentira: un tramo de dos puntos del uno al otro.
  planificaTramoMapa:async(desde,hasta)=>{
   llamadas.push(['planifica',desde,hasta]);
   if(e.sinCamino){globalThis.tramoSinCamino=[desde,hasta,e.anclasGps[e.anclasGps.length-1]];return}
   const ini=e.anclasGps[e.anclasGps.length-1],fin=e.nodoManualGps(hasta[0],hasta[1]);
   const tr=[ini,fin];tr.mapa=true;e.anclasGps.push(fin);e.tramosGps.push(tr);
  },
  routePoints:[],drawLayer:null,map:{fitBounds(){}},chosen:-1,mode:'create',tracks:[],toName:t=>t.nombre,
  fetchRouteJson:async()=>{throw new Error('sin red')},
  ...extra,
 };
 return {e,avisos,llamadas,red};
}
const carga=ent=>pieza('05a-unir-rutas.js',ent.e);
// Cada tramo k va de la ancla k-1 a la ancla k: lo que Deshacer, Rehacer y las letras necesitan.
function coherente(e){
 assert.equal(e.tramosGps.length,e.anclasGps.length);
 for(let k=1;k<e.tramosGps.length;k++){
  assert.equal(e.tramosGps[k][0],e.anclasGps[k-1],'el tramo '+k+' sale de la ancla anterior');
  assert.equal(e.tramosGps[k][e.tramosGps[k].length-1],e.anclasGps[k],'el tramo '+k+' llega a su ancla');
 }
}

test('orienta la ruta: se da la vuelta si su otro extremo esta mas cerca',()=>{
 const c=carga(entorno());
 const r=ruta(43,-2.5,30);
 const cerca=r[r.length-1];
 const o=c.orientaRutaParaUnir(r,[cerca[0]+0.0001,cerca[1]]);
 assert.equal(o.invertida,true);assert.deepEqual(o.pts[0],r[r.length-1]);assert(o.enlace<20);
 const o2=c.orientaRutaParaUnir(r,[43.0001,-2.5]);
 assert.equal(o2.invertida,false);assert.deepEqual(o2.pts[0],r[0]);
});

test('borrador vacio: la ruta entera entra como primer tramo (A y B)',async()=>{
 const ent=entorno(),c=carga(ent),r=ruta(43,-2.5,40);
 assert.equal(await c.unirRutaAlBorrador(r,'Ruta uno'),true);
 const {e}=ent;
 assert.equal(e.anclasGps.length,2);
 assert.equal(e.tramosGps[1].length,40,'el trazado completo, punto por punto');
 assert.deepEqual(ent.red.nodos[e.tramosGps[1][39]].slice(0,2),r[39].slice(0,2));
 assert.equal(ent.red.nodos[e.tramosGps[1][5]][2],105,'con su altura');
 assert.equal(e.tramosGps[1].mapa,true);
 assert(!ent.llamadas.some(x=>x[0]==='planifica'),'no hay enlace que calcular');
 coherente(e);
 assert(ent.avisos.at(-1).includes('Ruta uno'));
});

test('añadir una segunda ruta: enlace + ruta entera, A + enlace + B',async()=>{
 const ent=entorno(),c=carga(ent),{e}=ent;
 const A=ruta(43,-2.5,30),B=ruta(43.003,-2.4,25);   // B empieza a unos cientos de metros
 await c.unirRutaAlBorrador(A,'A');
 assert.equal(await c.unirRutaAlBorrador(B,'B'),true);
 assert.equal(e.anclasGps.length,4,'inicio A, fin A, inicio B, fin B');
 assert.equal(e.tramosGps[2].length,2,'el enlace es un tramo');
 assert.equal(e.tramosGps[3].length,25,'la ruta B entera');
 const plan=ent.llamadas.find(x=>x[0]==='planifica');
 assert(dist(plan[1],A[29])<1,'el enlace sale del final de A');
 assert(dist(plan[2],B[0])<1,'y llega al extremo mas cercano de B');
 assert(dist(ent.red.nodos[e.anclasGps[3]],B[24])<1,'el borrador acaba en el otro extremo de B');
 coherente(e);
});

test('la ruta se invierte si su otro extremo esta mas cerca',async()=>{
 const ent=entorno(),c=carga(ent),{e}=ent;
 const A=ruta(43,-2.5,30);
 await c.unirRutaAlBorrador(A,'A');
 // B esta al norte del final de A y va hacia el OESTE: su ultimo punto es el cercano.
 const B=ruta(43.002,-2.5+29*0.00014-24*0.00014,25).reverse();
 assert(dist(A[29],B[0])<dist(A[29],B[24]),'comprobacion del caso: el inicio de B esta cerca');
 const Bi=B.slice().reverse();                       // ahora su ultimo punto es el mas lejano... al reves
 assert(dist(A[29],Bi[0])>dist(A[29],Bi[24]));
 await c.unirRutaAlBorrador(Bi,'B');
 const tr=e.tramosGps[3];
 assert.equal(tr.length,25);
 assert(dist(ent.red.nodos[tr[tr.length-1]],Bi[0])<1,'invertida: el borrador acaba donde B empezaba');
 assert(dist(ent.red.nodos[e.tramosGps[2][1]],Bi[24])<1,'y el enlace llega a su extremo cercano');
 coherente(e);
});

test('se pueden encadenar varias rutas',async()=>{
 const ent=entorno(),c=carga(ent),{e}=ent;
 await c.unirRutaAlBorrador(ruta(43,-2.5,20),'A');
 await c.unirRutaAlBorrador(ruta(43.003,-2.4,20),'B');
 await c.unirRutaAlBorrador(ruta(43.006,-2.3,20),'C');
 assert.equal(e.anclasGps.length,6);
 coherente(e);
});

test('si los extremos ya se tocan no se pide ningun enlace',async()=>{
 const ent=entorno(),c=carga(ent),{e}=ent;
 const A=ruta(43,-2.5,20);
 await c.unirRutaAlBorrador(A,'A');
 const B=ruta(A[19][0]+0.00003,A[19][1],20);                  // empieza a unos 3 m
 await c.unirRutaAlBorrador(B,'B');
 assert(!ent.llamadas.some(x=>x[0]==='planifica'));
 assert.equal(e.anclasGps.length,3,'sin tramo de enlace');
 coherente(e);
});

test('sin camino de enlace: no se añade a medias y queda pendiente la recta',async()=>{
 const ent=entorno({sinCamino:true}),c=carga(ent),{e}=ent;
 const A=ruta(43,-2.5,20),B=ruta(43.003,-2.4,20);
 await c.unirRutaAlBorrador(A,'A');
 assert.equal(await c.unirRutaAlBorrador(B,'B'),false);
 assert.equal(e.anclasGps.length,2,'el borrador sigue como estaba');
 assert(c.unirPendiente,'queda pendiente para cuando se acepte la recta');
 assert(c.tramoSinCamino,'y la recta esta ofrecida');
 // El autor acepta la recta (uneEnRectaMapa mete el tramo y avisa).
 const [,hasta]=c.tramoSinCamino;
 const ini=e.anclasGps[1],fin=e.nodoManualGps(hasta[0],hasta[1]);
 const tr=[ini,fin];tr.aMano=true;e.anclasGps.push(fin);e.tramosGps.push(tr);
 assert.equal(c.continuaUnionRuta(hasta),true);
 assert.equal(e.anclasGps.length,4);
 assert.equal(e.tramosGps[3].length,20,'y despues se añade la ruta entera');
 coherente(e);
 assert.equal(c.unirPendiente,null);
});

test('una recta de otro sitio no arrastra la ruta pendiente',async()=>{
 const ent=entorno({sinCamino:true}),c=carga(ent),{e}=ent;
 await c.unirRutaAlBorrador(ruta(43,-2.5,20),'A');
 await c.unirRutaAlBorrador(ruta(43.003,-2.4,20),'B');
 const ini=e.anclasGps[1],fin=e.nodoManualGps(43.1,-2.1);
 const tr=[ini,fin];tr.aMano=true;e.anclasGps.push(fin);e.tramosGps.push(tr);
 assert.equal(c.continuaUnionRuta([43.1,-2.1]),false);
 assert.equal(e.anclasGps.length,3,'no se añade B');
});

test('mientras se calcula no se une nada',async()=>{
 const ent=entorno({calculandoMapaGps:true}),c=carga(ent);
 assert.equal(await c.unirRutaAlBorrador(ruta(43,-2.5,20),'A'),false);
 assert.equal(ent.e.anclasGps.length,0);
});

test('«Crear ruta» con una ruta abierta la carga como base del borrador',async()=>{
 const A=ruta(43,-2.5,50);
 const ent=entorno({routePoints:A,$:()=>({textContent:'Ruta abierta'})}),c=carga(ent),{e}=ent;
 assert.equal(await c.creaDesdeRutaAbierta(),true);
 assert.equal(e.anclasGps.length,2);
 assert.equal(e.tramosGps[1].length,50);
 // Pulsarlo otra vez con la misma ruta no la duplica.
 assert.equal(await c.creaDesdeRutaAbierta(),false);
});

test('«Crear ruta» sin ruta abierta, o con borrador, no toca nada',async()=>{
 let ent=entorno({routePoints:[],$:()=>({textContent:''})}),c=carga(ent);
 assert.equal(await c.creaDesdeRutaAbierta(),false);
 assert.equal(ent.e.anclasGps.length,0);
 ent=entorno({routePoints:ruta(43,-2.5,20),$:()=>({textContent:''})});c=carga(ent);
 ent.e.anclasGps.push(ent.e.nodoManualGps(43,-2.5));ent.e.tramosGps.push([0]);
 assert.equal(await c.creaDesdeRutaAbierta(),false);
 assert.equal(ent.e.anclasGps.length,1,'el borrador que habia se respeta');
});

test('de la lista se usa el trazado fino de la ficha y, si no llega, el general',async()=>{
 const general=ruta(43,-2.5,10),fino=ruta(43,-2.5,100);
 const tracks=[{href:'ruta-x.html',nombre:'X',points:general}];
 let ent=entorno({tracks,fetchRouteJson:async()=>({tracks:[{points:fino}]})}),c=carga(ent);
 assert.equal((await c.trazadoDeRutaPropia(0)).length,100);
 ent=entorno({tracks});c=carga(ent);
 assert.equal((await c.trazadoDeRutaPropia(0)).length,10,'sin red, el trazado general');
 ent=entorno({tracks:[{href:'../malo.html',nombre:'M',points:general}],fetchRouteJson:async()=>{throw Error('no debe pedirse')}});c=carga(ent);
 assert.equal((await c.trazadoDeRutaPropia(0)).length,10,'un nombre raro no se pide');
});

test('elegir una ruta de la lista la añade (cualquier actividad)',async()=>{
 const A=ruta(43,-2.5,20),B=ruta(43.003,-2.4,20);
 const clases=new Set(),fichas={};
 const $=id=>fichas[id]||(fichas[id]={classList:{add:k=>clases.add(id+k),remove:k=>clases.delete(id+k),contains:()=>false},textContent:''});
 const tracks=[{href:'a.html',nombre:'A',color:'teal',points:A},{href:'b.html',nombre:'B ebike',color:'teal',points:B}];
 const ent=entorno({tracks,$}),c=carga(ent);
 await c.unirRutaAlBorrador(A,'A');
 assert.equal(await c.eligeRutaParaUnir(1),true);
 assert.equal(ent.e.anclasGps.length,4);
});

test('el cableado: boton del creador, «Crear ruta» y la lista en modo unir',()=>{
 const r=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
 const html=r('src/nuevo.plantilla.html'),rutas=r('src/js/03-rutas.js'),tramos=r('src/js/05-creador-tramos.js');
 assert(/id="creaAnadirRuta"/.test(html),'hay boton de añadir ruta mía');
 assert(/#creadorModo button\{min-height:44px\}/.test(html),'y mide al menos 44 px (como los de su fila)');
 assert(/crearDesdeRuta'\)\.onclick=\(\)=>\{changeMode\('create'\);if\(typeof creaDesdeRutaAbierta/.test(rutas));
 assert(/uniendo\?eligeRutaParaUnir\(i\):selectRoute\(i\)/.test(rutas));
 assert(/continuaUnionRuta\(hasta\)/.test(tramos),'la recta en el enlace termina de añadir la ruta');
 assert(fs.existsSync(path.join(__dirname,'..','src/js/05a-unir-rutas.js')));
});
