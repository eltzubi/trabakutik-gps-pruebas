const {test}=require('node:test');
const assert=require('node:assert/strict');
const {detectaRetrocesos}=require('../src/js/08c-retrocesos.js');
function ruta(xy){
 const pts=xy.map(([x,y])=>[y/111195,x/111195]),cum=[0];
 for(let i=1;i<xy.length;i++)cum.push(cum.at(-1)+Math.hypot(xy[i][0]-xy[i-1][0],xy[i][1]-xy[i-1][1]));
 return detectaRetrocesos(pts,cum);
}
test('ida y vuelta de unos 21 m, con un pequeño desfase al volver',()=>{
 const pts=[[64,-39],[29,-18],[7,-3],[-21,-3],[-6,-2],[0,0],[0,7],[-2,12],[-14,19],[-33,40]];
 for(const sentido of [pts,pts.slice().reverse()]){
  const copia=structuredClone(sentido),r=ruta(sentido);
  assert.equal(r.length,1);
  assert.deepEqual(sentido[r[0].i],[-21,-3]);
  assert.ok(Math.abs(r[0].metros-21)<=3);
  assert.deepEqual(sentido,copia);
 }
});
test('descarta el ruido, una herradura, un giro normal y un retorno largo o sin salida posterior',()=>{
 for(const pts of [
  [[0,0],[60,0],[54,0],[54,60]],
  [[0,0],[60,0],[63,3],[60,6],[0,6]],
  [[0,0],[60,0],[60,70]],
  [[0,0],[150,0],[40,0],[40,100]],
  [[0,0],[70,0],[49,0]],
  [[0,0],[60,0],[60,0],[60,0],[90,0]]
 ])assert.deepEqual(ruta(pts),[]);
});
test('dos retrocesos distintos y una sola marca por punta con puntos repetidos',()=>{
 const p=[[0,0],[80,0],[80,0],[60,0],[60,120],[60,90],[160,90]];
 const r=ruta(p);
 assert.equal(r.length,2);
 assert.deepEqual(r.map(e=>e.m),[80,220]);
});
test('la revisión previa separa los retrocesos de los avisos y descarta el análisis al cambiar de ruta',()=>{
 const {pieza,arranque09}=require('./pieza.cjs');
 const nodos={};
 const $=id=>nodos[id]??={classList:{contains:()=>true,toggle(k,s){this[k]=s}}};
 const pts=[[0,0],[0,120],[0,70],[100,70]].map(p=>p.map(m=>m/111195));
 const junctions=Object.freeze([{along:170}]);
 let espera=true,centro;
 const c=pieza('09-navegacion.js',{
  window:{},$,document:{body:{classList:{contains:k=>k==='tbApp'}}},
  detectaRetrocesos,esperandoRutaFina:()=>espera,
  routePoints:pts,routeCumulative:[0,120,170,270],junctions,junctionsReves:[],
  selectedRouteRequest:1,followGps:false,manualMapUntil:0,dimensionaMapa(){},
  map:{getCenter:()=>[0,0],getZoom:()=>12,setView:p=>{centro=p}}
 },arranque09());
 c.pintaGirosRuta();
 assert.equal($('tbRetrocesos').hidden,true);
 espera=false;
 c.pintaGirosRuta();
 assert.equal($('girosRetrocesos').textContent,'Revisar 1 posible desvío');
 assert.equal($('tbRetrocesos').hidden,false);
 c.abreRetrocesos(true);
 assert.equal($('visorKm').textContent,'km 0,15');
 assert.equal($('visorNavegar').classList.hidden,true);
 assert.equal($('visorMarcas').classList.hidden,true);
 assert.ok(Math.abs(centro[1]*111195-95)<3,'el mapa se centra en el tramo');
 assert.deepEqual(c.junctions,[{along:170}]);
 c.cierraVisorAviso();
 c.routePoints=[[0,0],[0,1]];
 c.abreRetrocesos(false);
 assert.equal($('visorAviso').classList.hidden,true);
 c.routeCumulative=[0,100];
 c.pintaGirosRuta();
 assert.equal($('tbRetrocesos').hidden,true);
});
test('el ramal del búnker de Mallukitoko es una visita y en otro track sigue siendo revisable',()=>{
 const pts=[[43.270268,-2.513855],[43.270363,-2.513983],[43.270392,-2.513979],[43.270488,-2.513888],
  [43.270478,-2.513777],[43.270462,-2.513744],[43.270484,-2.513718],[43.270464,-2.513786],
  [43.270491,-2.513909],[43.270515,-2.513918],[43.270904,-2.514332]];
 const general=require('../data/trailhead.json').tracks.find(t=>t.href==='mallukitoko.html').points;
 for(const p of [pts,general]){
  const cum=[0];
  for(let i=1;i<p.length;i++)cum.push(cum.at(-1)+111195*Math.hypot(p[i][0]-p[i-1][0],Math.cos(p[i][0]*Math.PI/180)*(p[i][1]-p[i-1][1])));
  const r=detectaRetrocesos(p,cum,'mallukitoko').filter(t=>t.visita);
  assert.equal(r.length,1);
  assert.equal(r[0].visita,'búnker');
  assert.equal(p[r[0].i][0],43.270484);
  assert.ok(!detectaRetrocesos(p,cum,'otra').some(t=>t.visita));
 }
});
test('un salto atrás del GPS en zeta (ida, vuelta e ida por la misma línea) no es un desvío',()=>{
 // El caso de la autovía del 21 dic 2026: 29 m atrás y otra vez adelante.
 for(const pts of [
  [[0,0],[100,0],[71,0],[250,0]],
  [[0,0],[100,0],[71,1],[100,2],[250,2]],
  [[0,0],[40,0],[60,0],[31,0],[45,0],[60,0],[200,0]]
 ]){
  assert.deepEqual(ruta(pts),[]);
  assert.deepEqual(ruta(pts.slice().reverse()),[]);
 }
});
test('la fuente de Arantzazu-Aizkorri (km 12,8) es una visita, con su nota; en otro track, revisable',t=>{
 // El trazado fino esta en Rutas-Mallabia (RUTAS_MALLABIA); sin el, solo la linea general.
 const fino=require('path').join(process.env.RUTAS_MALLABIA||'../Rutas-Mallabia','data/arantzazuaizkorri.json');
 const fuentes=[null];
 if(require('fs').existsSync(fino))fuentes.unshift(JSON.parse(require('fs').readFileSync(fino)));
 else t.diagnostic('sin '+fino+': solo la linea general');
 for(const fuente of fuentes){
  const p=fuente?fuente.tracks.flatMap(t=>t.points):require('../data/trailhead.json').tracks.find(t=>t.href==='arantzazuaizkorri.html').points;
  const cum=[0];
  for(let i=1;i<p.length;i++)cum.push(cum.at(-1)+111195*Math.hypot(p[i][0]-p[i-1][0],Math.cos(p[i][0]*Math.PI/180)*(p[i][1]-p[i-1][1])));
  const r=detectaRetrocesos(p,cum,'arantzazuaizkorri');
  if(!fuente&&!r.length)continue; // en la linea general puede no verse el solapamiento
  const v=r.filter(t=>t.visita);
  assert.equal(v.length,1);
  assert.equal(v[0].visita,'fuente');assert.equal(v[0].a,'a la');assert.match(v[0].nota,/todo el año/);
  assert.ok(Math.abs(v[0].m-12830)<60);
  assert.ok(!detectaRetrocesos(p,cum,'otra').some(t=>t.visita));
 }
});
