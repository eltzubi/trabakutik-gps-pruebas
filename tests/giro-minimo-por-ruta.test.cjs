// «giroMinimo» de las correcciones por ruta (9 dic 2026): en UNA ruta no se avisa de un giro ni de una curva que
// sigue por debajo de esos grados. Solo esa ruta, y solo esos avisos; todo lo demas se queda donde estaba.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const src=fs.readFileSync(path.join(__dirname,'../src/js/08-cruces.js'),'utf8');
const i=src.indexOf('function aplicaAvisosManuales(cum){');
const fin=src.indexOf('\n}\n',i)+3;
const funcion=src.slice(i,fin);

const av=(along,extra={})=>Object.assign({i:Math.round(along/10),along,direction:'izquierda',angle:30,cruce:true,mantente:false},extra);
function corre(avisosManuales,href,ida,reves){
 const ctx={avisosManuales,chosen:0,tracks:[{href}],routePoints:Array.from({length:200},(_,k)=>[43+k*1e-5,-2]),
  junctions:ida,junctionsReves:reves};
 vm.createContext(ctx);
 vm.runInContext(funcion+';aplicaAvisosManuales(CUM)',Object.assign(ctx,{CUM:Array.from({length:200},(_,k)=>k*10)}));
 return ctx;
}
const lista=()=>[
 av(100,{angle:30}),                       // giro flojo: se va
 av(200,{angle:44,sigue:true}),            // sigue-curva flojo: se va
 av(300,{angle:45}),                       // justo el minimo: se queda
 av(400,{angle:90}),                       // giro claro: se queda
 av(500,{angle:20,mantente:true}),         // horquilla: se queda
 av(600,{angle:179,direction:'vuelta'}),   // vuelta: se queda
 av(700,{angle:30,rotonda:true}),          // rotonda: se queda
 av(800,{angle:30,cruce:false}),           // curva del track: se queda
 av(900,{angle:30,manual:true})            // añadido a mano: se queda
];
test('giroMinimo quita solo los giros y curvas flojos de esa ruta, tambien al reves',()=>{
 const cfg={rutas:{miruta:{giroMinimo:45}}};
 const c=corre(cfg,'miruta.html',lista(),lista());
 assert.deepEqual(c.junctions.map(j=>j.along),[300,400,500,600,700,800,900]);
 assert.deepEqual(c.junctionsReves.map(j=>j.along),[300,400,500,600,700,800,900]);
});
test('sin giroMinimo, o en otra ruta, no cambia nada',()=>{
 const sin=corre({rutas:{miruta:{quitar:[]}}},'miruta.html',lista(),null);
 assert.equal(sin.junctions.length,9);
 const otra=corre({rutas:{miruta:{giroMinimo:45}}},'otra.html',lista(),null);
 assert.equal(otra.junctions.length,9);
});
test('un giroMinimo que no es numero se ignora',()=>{
 const c=corre({rutas:{miruta:{giroMinimo:'45'}}},'miruta.html',lista(),null);
 assert.equal(c.junctions.length,9);
});
