// Los metros y rumbos son del catálogo. No se guarda ningún track personal.
const test=require('node:test'),assert=require('node:assert/strict');
const {pieza}=require('./pieza.cjs');
function caso(pro=true,href='zengotitagarai.html'){
 const pts=Array.from({length:1451},(_,i)=>({i}));
 const cum=Object.assign([],{246:5282,247:5326,250:5361,291:5836,1450:30941});
 const rumbo={245:258,246:264,247:222,249:221,250:238,290:226,291:247};
 const {ramalesGaraiPro}=pieza('08-cruces.js',{
  chosen:0,tracks:[{href}],bearingBetween:a=>rumbo[a.i],
  window:{TrabakutikAndroid:{esAprendizajePrueba:()=>pro}}
 });
 const lista=[246,250,291].map(i=>({i,along:cum[i],direction:'derecha',angle:35,cruce:true,mantente:i===250}));
 lista[1].ramales=Object.assign([[0,0],[1,1]],{entrada:[1,0]});
 return {lista,cum,rumbo,aplica:(l=lista)=>ramalesGaraiPro(l,pts,cum)};
}
test('Garai conserva la decisión, el seguimiento del ramal y una sola frase sin flecha lateral',()=>{
 const {lista,aplica}=caso();
 const salida=aplica();
 assert.deepEqual(salida.map(j=>j.i),[246,250,291]);
 for(const j of salida){
  assert.ok(j.cruce&&j.manual&&j.deFrente&&j.angle===0);
  assert.ok(!j.direction&&!j.mantente&&!j.hacia);
  assert.ok(j.frase.length<=60&&!j.frase.includes('derecha'));
 }
 assert.equal(salida[1].ramales,lista[1].ramales);
 assert.deepEqual(aplica(salida),salida);
 assert.deepEqual(aplica([]).map(j=>j.frase),salida.map(j=>j.frase));
 assert.equal(lista[1].direction,'derecha');
});
test('Garai no traslada las indicaciones a otra ruta, la pública, otro acceso o un track distinto',()=>{
 for(const c of [caso(false),caso(true,'zengotitagane.html')])assert.equal(c.aplica(),c.lista);
 for(const i of [245,246,247,249,250,290,291]){
  const c=caso();
  c.rumbo[i]+=45;
  assert.equal(c.aplica(),c.lista);
 }
 const c=caso();
 c.cum[1450]+=100;
 assert.equal(c.aplica(),c.lista);
});
test('Una corrección posterior o un segundo cruce cercano no se pisan',()=>{
 const {lista,aplica}=caso();
 lista[0].manual=true;
 lista[1].rotonda=true;
 lista.push({i:292,along:5849,cruce:true});
 assert.deepEqual(aplica(),lista);
});
