// HORQUILLA DE RAMALES DE AUTOVIA (21 dic 2026, enlace de Matiena). Se llega por un ramal de sentido unico (rumbo
// ~335°) y se abren dos ramales: el suyo, que sigue el mismo camino, a 342°, y el de la autopista a 336°.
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
const en=(g,m)=>[O[0]+m*Math.cos(g*R)/111195,O[1]+m*Math.sin(g*R)/KX];
const cruce=(autovia)=>{const x=[O[0],O[1],[[150,342],[336]]];x.prohibidas=[true,false,false];if(autovia)x.autovia=true;return x};

test('en un enlace de autovia, si su ramal no es el mas recto: «sigue recto por la derecha»',()=>{
 const r=c.decideCruce(cruce(true),O,en(155,30),en(340,30),null);   // llega a 335° y sale a 340°
 assert.ok(r&&r.mantente&&r.lado==='derecha');
});
test('el mismo cruce sin la marca de autovia: se calla como antes (sigue el mismo camino)',()=>{
 assert.equal(c.decideCruce(cruce(false),O,en(155,30),en(340,30),null),null);
});
test('pasar de largo una salida (sigue el mismo camino y es el mas recto): se calla',()=>{
 assert.equal(c.decideCruce(cruce(true),O,en(162,30),en(342,30),null),null);   // llega a 342°
});
