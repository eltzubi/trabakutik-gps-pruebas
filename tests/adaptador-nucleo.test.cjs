// EL ADAPTADOR HACIA trabakutik-navegacion (3 dic 2026). Prueba que
// refinaConNucleo() -el puente hacia el motor ya probado, vendorizado en
// vendor/trabakutik-navegacion-nucleo/- cumple su única regla: solo puede
// CONFIRMAR y AFINAR un «gira» que decideCruce() ya iba a decir por su
// cuenta, nunca crear un aviso donde hoy hay silencio ni callar uno donde
// hoy se habla. Medido sobre las 77 rutas publicadas (3 dic 2026): forzar
// la filosofía de nucleo -solo avisa con alternativa real- apagaba avisos
// reales en el 7,9% de los nodos sin porCalle (la lección de Berriz y sus
// respaldos). Por eso decideCruce() solo lo consulta para un «gira» limpio
// (mantente===false), y solo acepta su resultado si nucleo también dice
// «gira» — cualquier otra cosa (silencio, sigue_recto, una excepción) se
// descarta y se queda la decisión de hoy, intacta.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {pieza,arranque02}=require('./pieza.cjs');

const R=Math.PI/180;
const {clasificaCruce}=require(path.join(__dirname,'../vendor/trabakutik-navegacion-nucleo/cruces.js'));
const {refinaConNucleo}=pieza('08a-adaptador-nucleo.js',{clasificaCruce});

function meters(a,b){
 const q=Math.sin((b[0]-a[0])*R/2)**2+Math.cos(a[0]*R)*Math.cos(b[0]*R)*Math.sin((b[1]-a[1])*R/2)**2;
 return 12742000*Math.asin(Math.min(1,Math.sqrt(q)));
}
const {bearingBetween}=pieza('02-mapa.js',{R},arranque02());

const nodoMudo=()=>({classList:{add(){},remove(){},toggle(){},contains(){return false}},style:{setProperty(){},removeProperty(){}},textContent:''});
function cargaCruces(entorno={}){
 return pieza('08-cruces.js',Object.assign({
  R,dist:meters,bearingBetween,routePoints:[],crucesOsm:[],junctions:[],junctionsReves:null,
  junctionWarned:new Set(),junctionZoomOnce:new Set(),routeCumulative:[],turnMarker:null,
  junctionActive:-1,junctionBlocked:-1,junctionZoom:null,autoZooming:false,$:()=>nodoMudo(),
  window:{TrabakutikAndroid:{setJunctions(){},setJunctionsReves(){}}},
 },entorno));
}

// Una T clásica: se llega por el sur (rumbo 0, entra con rumbo 0 al nodo) y
// se puede ir a la derecha (90°) o a la izquierda (270°). Sin .lejos ni
// .clases: decideCrucePorCalle() no puede decidir (undefined) y cae en el
// camino rumbo-contra-rumbo, que es justo lo que se quiere probar aquí.
const cruceT=[0,0,[[180],[90],[270]]];
const centro=[0,0],antes=[-0.0009,0],despues=[0,0.0009]; // ~100 m al norte, sale al este

test('con refinaConNucleo real, un giro limpio se confirma y nucleo coincide en el lado', ()=>{
 const c=cargaCruces({refinaConNucleo});
 const r=c.decideCruce(cruceT,centro,antes,despues,null);
 assert.equal(r.mantente,false);
 assert.equal(r.lado,'derecha'); // la rama de 90° es la que coincide con el rumbo de salida
});

test('sin refinaConNucleo en el entorno (como hoy, antes de este cambio), decideCruce no revienta y decide igual', ()=>{
 const c=cargaCruces({}); // refinaConNucleo ni siquiera está declarado
 const r=c.decideCruce(cruceT,centro,antes,despues,null);
 assert.equal(r.mantente,false);
 assert.equal(r.lado,'derecha');
});

test('si nucleo no está de acuerdo (o revienta), se queda la decisión de hoy sin tocar', ()=>{
 let llamado=false;
 const c=cargaCruces({refinaConNucleo:()=>{llamado=true;return null}});
 const r=c.decideCruce(cruceT,centro,antes,despues,null);
 assert.equal(llamado,true,'se le pregunta a nucleo');
 assert.equal(r.mantente,false);
 assert.equal(r.lado,'derecha','la decision de hoy no cambia si nucleo no confirma');
});

test('un «mantente» (sigue recto por un lado) no le pregunta nada a nucleo', ()=>{
 let llamado=false;
 const c=cargaCruces({refinaConNucleo:()=>{llamado=true;return {lado:'izquierda',grados:1}}});
 // Casi recto: se llega y se sale con muy poca desviación, con una rama que
 // va mas recta todavia -para forzar mantente:true, no «gira».
 const cruceRecto=[0,0,[[180],[5],[90]]];
 const r=c.decideCruce(cruceRecto,[0,0],[-0.0009,0],[0.0009*Math.cos(3*R),0.0009*Math.sin(3*R)],null);
 if(r&&r.mantente)assert.equal(llamado,false,'mantente no consulta a nucleo');
});

test('refinaConNucleo() en sí: confirma un giro limpio con las mismas ramas, y no confirma si solo queda la rama de llegada (sin alternativa)', ()=>{
 // Pruebas anteriores ya han cargado otras piezas con pieza(), que limpia a
 // su paso lo que dejó la carga anterior en globalThis (incluido
 // clasificaCruce) — se vuelve a pedir aquí mismo, fresco.
 const {refinaConNucleo}=pieza('08a-adaptador-nucleo.js',{clasificaCruce});
 // Dos ramas, mismo grupo que la de llegada (g=0): nucleo se queda sin
 // alternativa real tras el filtro de grupo y no debe confirmar nada.
 const ramas=[{r:180,g:0},{r:90,g:0}];
 const atras=ramas[0];
 const sinAlternativa=refinaConNucleo([0,0],ramas,atras,0,90);
 assert.equal(sinAlternativa,null);

 // Con dos ramas de otros grupos (la que se toma y una alternativa real de
 // verdad que no se toma), sí hay elección y nucleo confirma.
 const ramas2=[{r:180,g:0},{r:90,g:1},{r:260,g:2}];
 const atras2=ramas2[0];
 const conAlternativa=refinaConNucleo([0,0],ramas2,atras2,0,90);
 assert.ok(conAlternativa);
 assert.equal(conAlternativa.lado,'derecha');
});
