// POR UNA RAMA DE SENTIDO PROHIBIDO NO SE SALE SI EL MISMO CAMINO SIGUE (21 dic 2026, el autor a la salida de
// Elorrio: «aquí ya había que bajar de frente», y se le dijo «sigue por la izquierda»). El nodo de OSM: la otra
// calzada entra a 54° (sentido unico, prohibida para salir) y la suya sigue a 72°, con la llegada a 246°.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {pieza,arranque02}=require('./pieza.cjs');
const R=Math.PI/180;
function meters(a,b){
 const q=Math.sin((b[0]-a[0])*R/2)**2+Math.cos(a[0]*R)*Math.cos(b[0]*R)*Math.sin((b[1]-a[1])*R/2)**2;
 return 12742000*Math.asin(Math.min(1,Math.sqrt(q)));
}
const {bearingBetween}=pieza('02-mapa.js',{R},arranque02());
const nodoMudo=()=>({classList:{add(){},remove(){},toggle(){},contains(){return false}},style:{setProperty(){},removeProperty(){}},textContent:''});
const c=pieza('08-cruces.js',{R,dist:meters,bearingBetween,routePoints:[],crucesOsm:[],junctions:[],junctionsReves:null,
 junctionWarned:new Set(),junctionZoomOnce:new Set(),routeCumulative:[],turnMarker:null,junctionActive:-1,junctionBlocked:-1,
 junctionZoom:null,autoZooming:false,$:()=>nodoMudo(),window:{TrabakutikAndroid:{setJunctions(){},setJunctionsReves(){}}}});
const O=[43.2,-2.5],KX=111195*Math.cos(O[0]*R);
const P=(x,y)=>[O[0]+y/111195,O[1]+x/KX];
const enRumbo=(g,m)=>P(m*Math.sin(g*R),m*Math.cos(g*R));
const antes=enRumbo(246,30),despues=enRumbo(58,30);   // llega desde 246° (rumbo 66°) y sale a 58°

test('sale a 58° entre la prohibida de 54° y su camino a 72°: calla (sigue por su camino)',()=>{
 const cruce=[O[0],O[1],[[54],[72,246]]];cruce.prohibidas=[true,false,false];
 assert.equal(c.decideCruce(cruce,O,antes,despues,null),null);
});
test('sin la marca de prohibida, la de 54° sigue siendo la suya (no cambia nada mas)',()=>{
 const cruce=[O[0],O[1],[[54],[72,246]]];
 const r=c.decideCruce(cruce,O,antes,despues,null);
 assert.ok(r&&r.lado==='izquierda');
});
test('si la legal es otra rama, y no su mismo camino, no se toca',()=>{
 const cruce=[O[0],O[1],[[54],[72],[246]]];cruce.prohibidas=[true,false,false];
 const r=c.decideCruce(cruce,O,antes,despues,null);
 assert.ok(r&&r.lado==='izquierda');
});
