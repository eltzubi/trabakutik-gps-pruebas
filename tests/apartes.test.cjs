// Apartarse a mirar el paisaje y volver no es recorrido (el autor, 28 dic 2026, Vuelta a Oiz). Trazados inventados, en metros.
const test=require('node:test'),assert=require('node:assert');
const {pieza}=require('./pieza.cjs');
const R=Math.PI/180,LAT=43.2,aqui=([x,y])=>[LAT+y/111195,-2.6+x/(111195*Math.cos(LAT*R))];
const dist=(a,b)=>Math.hypot((b[0]-a[0])*111195,(b[1]-a[1])*111195*Math.cos(a[0]*R));
const bearingBetween=(a,b)=>Math.atan2((b[1]-a[1])*Math.cos(a[0]*R),b[0]-a[0])/R;
const {apartesDe,quitaApartes}=pieza('08-cruces.js',{R,dist,bearingBetween,junctionWarned:new Set(),junctionZoomOnce:new Set(),junctions:[],junctionsReves:null,routePoints:[],routeCumulative:[],crucesOsm:[],window:{},$:()=>({classList:{add(){},remove(){}},style:{}})});
const mide=xy=>{const pts=xy.map(aqui),cum=[0];for(let k=1;k<pts.length;k++)cum.push(cum[k-1]+dist(pts[k-1],pts[k]));return apartesDe(pts,cum)};
const caseta=[[0,0],[0,100],[15,115],[35,110],[40,95],[25,85],[8,88],[0,102],[0,200]];
test('la vuelta a la caseta: se calla la curva y se queda el cruce',()=>{
 const t=mide(caseta);assert.strictEqual(t.length,1);assert.ok(Math.abs(t[0].giro)<40);
 const curva={along:130,cruce:false},cruce={along:130,cruce:true},lejos={along:20,cruce:false};
 assert.deepStrictEqual(Array.from(quitaApartes([curva,cruce,lejos],t)),[cruce,lejos]);
});
test('una herradura no es un aparte',()=>{
 assert.strictEqual(mide([[0,0],[0,100],[3,106],[8,106],[11,100],[11,0]]).length,0);
});
test('si al volver se cambia de direccion, no se calla nada',()=>{
 const t=mide(caseta.slice(0,-1).concat([[-100,102]])),curva={along:130,cruce:false};
 assert.deepStrictEqual(Array.from(quitaApartes([curva],t)),[curva]);
});
test('un zigzag de verdad no es un aparte',()=>assert.strictEqual(mide([[0,0],[60,10],[0,22],[60,34],[0,46]]).length,0));
test('microapartes PRO: cierre corto, sin cruce, conserva los extremos y el original',()=>{
 const {filtraMicroapartes}=require('../src/js/08-cruces.js');
 const pts=[[0,0],[0,50],[6,52],[6,48],[0,51],[0,100]].map(aqui);
 const cum=[0];for(let i=1;i<pts.length;i++)cum.push(cum[i-1]+dist(pts[i-1],pts[i]));
 const curva={along:56,cruce:false},fin={along:90,cruce:false},cruce={along:56,cruce:true};
 const base=[curva,fin];
 assert.deepEqual(filtraMicroapartes(base,pts,cum,[],[]),[fin]);
 assert.equal(base.length,2);
 assert.deepEqual(filtraMicroapartes(base,pts,cum,[pts[1]],[]),base);
 assert.deepEqual(filtraMicroapartes([cruce,curva],pts,cum,[],[]),[cruce,curva]);
});
