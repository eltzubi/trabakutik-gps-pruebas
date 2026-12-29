// «anadir» con «mantente:true» (9 dic 2026): una correccion por ruta puede añadir «Sigue recto por la derecha»
// (hay un cruce al otro lado y tu camino sigue) y no solo «Gira a la ...». Sin la opcion, todo igual que siempre.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const src=fs.readFileSync(path.join(__dirname,'../src/js/08-cruces.js'),'utf8');
const i=src.indexOf('function aplicaAvisosManuales(cum){');
const funcion=src.slice(i,src.indexOf('\n}\n',i)+3);
function corre(anadir,reves){
 const N=200,ctx={avisosManuales:{rutas:{r:{anadir}}},chosen:0,tracks:[{href:'r.html'}],
  routePoints:Array.from({length:N},(_,k)=>[43+k*1e-5,-2]),junctions:[],junctionsReves:reves?[]:null,CUM:Array.from({length:N},(_,k)=>k*10)};
 vm.createContext(ctx);vm.runInContext(funcion+';aplicaAvisosManuales(CUM)',ctx);return ctx;
}
test('con mantente:true el aviso añadido es de seguir, no de girar, y al reves cambia de lado',()=>{
 const c=corre([{km:1,lado:'derecha',grados:13,mantente:true}],true);
 assert.equal(c.junctions.length,1);
 assert.equal(c.junctions[0].mantente,true);
 assert.equal(c.junctions[0].direction,'derecha');
 assert.equal(c.junctions[0].noRecto,undefined);   // «Sigue recto por la derecha», no «Sigue por la derecha»
 assert.equal(c.junctionsReves[0].mantente,true);
 assert.equal(c.junctionsReves[0].direction,'izquierda');
});
test('sin mantente, o con algo que no es true, sigue siendo un giro',()=>{
 for(const m of [undefined,false,'true',1]){
  const c=corre([{km:1,lado:'izquierda',grados:40,mantente:m}],false);
  assert.equal(c.junctions[0].mantente,false);
 }
});
test('noRecto y soloIda (27 dic 2026): «sigue por la izquierda», y nada al reves',()=>{
 const c=corre([{km:1,lado:'izquierda',grados:15,mantente:true,noRecto:true,soloIda:true}],true);
 assert.equal(c.junctions[0].noRecto,true);
 assert.equal(c.junctionsReves.length,0);
 assert.equal(corre([{km:1,lado:'izquierda',noRecto:true}],false).junctions[0].noRecto,undefined,'sin mantente no cuenta');
});
test('«frase» (28 dic 2026, solo la Pro): lo unico que se dice; la publica no la ve',()=>{
 const N=200,anadir=[{km:1,lado:'izquierda',grados:47,mantente:true,noRecto:true,soloIda:true,frase:'Continúa por este camino'}];
 const corre2=pro=>{
  const ctx={avisosManuales:{rutas:{r:{anadir}}},chosen:0,tracks:[{href:'r.html'}],
   routePoints:Array.from({length:N},(_,k)=>[43+k*1e-5,-2]),junctions:[],junctionsReves:null,CUM:Array.from({length:N},(_,k)=>k*10),
   ...(pro?{window:{TrabakutikMapa:{}}}:{})};
  vm.createContext(ctx);vm.runInContext(funcion+';aplicaAvisosManuales(CUM)',ctx);return ctx;
 };
 assert.equal(corre2(true).junctions[0].frase,'Continúa por este camino');
 assert.equal(corre2(false).junctions[0].frase,undefined,'sin el puente de la Pro no se activa');
 assert.equal(corre2(true).junctions[0].noRecto,true,'el aviso de siempre sigue debajo (la decision no cambia)');
 // y la frase no pasa de 60 letras (el hito, 45)
 anadir[0].frase='x'.repeat(80);
 assert.equal(corre2(true).junctions[0].frase.length,60);
 anadir[0].frase='Continúa por este camino que gira a la derecha';
 assert.equal(corre2(true).junctions[0].frase,'Continúa por este camino que gira a la derecha','la frase del autor cabe entera');
});
test('Garai–Urdaixa PRO y pública · las cuatro curvas de ida del 29 de diciembre y solo esas',()=>{
 const datos=require('../data/avisos-manuales.json');
 const casos=[[5422,'izquierda'],[6895,'derecha'],[6906,'izquierda'],[6915,'derecha']];
 const originales=casos.map(([along,direction])=>({along,direction,curvaNueva:true}));
 const protegidos=[{along:6986,cruce:true},...['manual','cruce','rotonda','hito'].map(k=>({...originales[0],[k]:true})),
  {...originales[0],direction:'derecha'},{...originales[0],along:5428}];
 for(const pro of [true,false]){
  const todos=originales.concat(protegidos);
  const c={avisosManuales:datos,chosen:0,tracks:[{href:'garaiurdaixa.html'}],routePoints:[[],[]],
   junctions:todos.slice(),junctionsReves:todos.slice(),apartesActivos:()=>pro};
  vm.runInNewContext(funcion+';aplicaAvisosManuales([0,7100])',c);
  assert.equal(c.junctions[0].frase,"Continúa por este camino");
  assert.deepStrictEqual(Array.from(c.junctions).slice(1),protegidos);
  assert.deepStrictEqual(c.junctionsReves,todos);
 }
});
test('Urdaixa 5,422 PRO y pública: continúa sin lado en ida y respeta el siguiente giro',()=>{
 const datos=require('../data/avisos-manuales.json');
 for(const pro of [true,false]){
  const curva={i:1,along:5422,direction:'izquierda',curvaNueva:true};
  const giro={along:5506,cruce:true,direction:'izquierda'};
  const c={avisosManuales:datos,chosen:0,tracks:[{href:'garaiurdaixa.html'}],routePoints:[[],[],[],[]],
   junctions:[curva,giro],junctionsReves:[curva],apartesActivos:()=>pro};
  vm.runInNewContext(funcion+';aplicaAvisosManuales([0,5422,5506,7000])',c);
  assert.equal(c.junctions.length,2);
  assert.equal(c.junctions[1],giro);
  assert.equal(c.junctionsReves[0],curva);
  assert.notEqual(c.junctions[0],curva);
  const j=c.junctions[0];
  assert.equal(j.frase,'Continúa por este camino');
  assert.equal(j.deFrente,true);
  assert.equal(j.direction,undefined);
  assert.equal(j.manual,true);
 }
});
