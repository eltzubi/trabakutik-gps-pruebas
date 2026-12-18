const test=require('node:test');
const assert=require('node:assert/strict');
const {galeriaPorTrazado}=require('../src/js/12b-galeria-trazado.js');
const t=require('../data/trailhead.json').tracks.find(t=>t.href==='astarlokoatxa.html');
const medir=(p,q)=>Math.hypot((p[0]-q[0])*111000,(p[1]-q[1])*81000);
const buscar=(p,lista=[t])=>galeriaPorTrazado(p,lista,{[t.href]:['foto'],'otra.html':['otra']},medir);
test('Astarloko conserva su galería con otros puntos intermedios y sentido inverso',()=>{
 const pts=t.points.flatMap((p,i,a)=>i?[a[i-1].map((x,j)=>(x+p[j])/2),p]:[p]);
 assert.equal(buscar(pts),t.href);
 assert.equal(buscar(pts.reverse()),t.href);
});
test('No asigna fotos por compartir salida, por nombre ni por coincidencia ambigua',()=>{
 assert.equal(buscar(t.points.slice(0,40)),null);
 assert.equal(buscar(t.points.map(([y,x])=>[y,2*t.points[0][1]-x])),null);
 assert.equal(buscar(t.points,[t,{...t,href:'otra.html'}]),null);
 assert.equal(buscar([]),null);
});
test('La copia de Astarloko identifica la galería sin depender del punto de salida',()=>{
 const {galeriaAstarloko}=require('../src/js/12b-galeria-trazado.js');
 for(const n of ['Trabakua – Astarloko Atxa','Trabakua - Astarloko Atxa.gpx'])assert.equal(galeriaAstarloko(n),'trabakuaastarlokoatxa.html');
 for(const n of ['Astarloko Atxa','Cascada y Astarloko Atxa'])assert.equal(galeriaAstarloko(n),t.href);
 assert.equal(galeriaAstarloko('Trabakua – Astarloko Atxa – Otro circuito'),null);
});
