const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const ctx={};vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname,'../src/js/15b-alargar.js'),'utf8')+';this.api={alargaDenso,alargaRodeos,alargaRuta,alargaElige,alargaLargo,alargaDist,alargaCerca,alargaDelante}',ctx);
const {alargaDenso,alargaRodeos,alargaRuta,alargaElige,alargaLargo,alargaDist,alargaCerca,alargaDelante}=ctx.api;
// Una linea recta de 4 km y otra que sale en el km 1, hace un lazo y vuelve en el km 2.
const p=(x,y)=>[43.2+y/111195,-2.5+x/81000,100];
const base=alargaDenso([p(0,0),p(4000,0)]);
const otra=alargaDenso([p(1000,-10),p(1000,800),p(2000,800),p(2000,-10)].map(q=>q));
const conPies=alargaDenso([p(900,0),p(1000,0),p(1000,800),p(2000,800),p(2000,0),p(2100,0)]);
test('el rodeo sale y vuelve, conservando principio y final',()=>{
 const r=alargaRodeos(base,conPies);
 assert.equal(r.length,1);
 assert.ok(Math.abs(r[0].extra-1600)<80,'extra '+r[0].extra);
 const nueva=alargaRuta(base,r[0]);
 assert.ok(alargaDist(nueva[0],base[0])<1&&alargaDist(nueva.at(-1),base.at(-1))<1);
 for(let i=1;i<nueva.length;i++)assert.ok(alargaDist(nueva[i-1],nueva[i])<=40,'salto en '+i);
 assert.ok(Math.abs(alargaLargo(nueva).at(-1)-5600)<80);
});
test('recorrida al reves da la misma ruta, marcada como contraria',()=>{
 const r=alargaRodeos(base,[...conPies].reverse());
 assert.equal(r.length,1);assert.equal(r[0].reves,true);
 const nueva=alargaRuta(base,r[0]);
 for(let i=1;i<nueva.length;i++)assert.ok(alargaDist(nueva[i-1],nueva[i])<=40);
});
test('no cambia media ruta por otra',()=>{
 const grande=alargaDenso([p(0,0),p(100,0),p(100,900),p(3900,900),p(3900,0),p(4000,0)]);
 assert.equal(alargaRodeos(base,grande).length,0);
});
test('una opcion por tamaño',()=>{
 const e=alargaElige([{extra:700,quita:900},{extra:900,quita:100},{extra:6000,quita:10}]);
 assert.deepEqual(Array.from(e,x=>[x.tipo,x.extra]),[['Corta',900],['Larga',6000]]);
});
test('en el punto que se pide: los que salen cerca, o los mas cercanos avisando',()=>{
 const r=[{salidaM:100},{salidaM:2000},{salidaM:5000}];
 assert.deepEqual(Array.from(alargaCerca(r,1800).rodeos,x=>x.salidaM),[2000]);
 assert.equal(alargaCerca(r,1800).aM,0);
 assert.deepEqual(Array.from(alargaCerca(r,3900).rodeos,x=>x.salidaM),[5000]);
 assert.equal(alargaCerca(r,3900).aM,1100);
});
test('navegando solo se ofrece lo que queda delante, en el sentido en que vas',()=>{
 const r=[{salidaM:500,vueltaM:700},{salidaM:2000,vueltaM:2300},{salidaM:4000,vueltaM:4000}];
 assert.deepEqual(Array.from(alargaDelante(r,1950,false),x=>x.salidaM),[4000]);
 assert.deepEqual(Array.from(alargaDelante(r,1800,false),x=>x.salidaM),[2000,4000]);
 assert.deepEqual(Array.from(alargaDelante(r,2350,true),x=>x.salidaM),[500]);
});
