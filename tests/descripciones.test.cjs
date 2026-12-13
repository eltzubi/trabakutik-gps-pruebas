const test=require('node:test');
const assert=require('node:assert/strict');
const fichas=require('../data/descripciones.json');
const catalogo=require('../data/rutas.json');

test('Las fichas enlazan con el catálogo y llevan texto bilingüe y esfuerzo de la web',()=>{
 for(const {h} of Object.values(catalogo.es)){
  const ficha=fichas[h];
  assert.ok(ficha,h);
  for(const lang of ['es','eu']){
   assert.ok(ficha.titulos[lang],h);
   assert.ok(ficha[lang].length>0 && ficha[lang].every(p=>typeof p==='string' && p.trim() && !/<[^>]+>/.test(p)),h);
  }
  assert.ok(['Fácil','Media','Difícil'].includes(ficha.esfuerzo),h);
 }
});
