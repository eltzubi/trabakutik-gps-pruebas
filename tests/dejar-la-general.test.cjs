// El cruce donde la general de Trabakua se deja por la pista de Zengotitagane. Nueve rutas salen; ocho siguen por la carretera y
// tenian el aviso por error (captura del autor, 28 dic 2026, Vuelta a Oiz km 1,79).
const test=require('node:test'),assert=require('node:assert');
const rutas=require('../data/avisos-manuales.json').rutas;
const ahi=r=>(rutas[r]?.anadir||[]).filter(a=>a.km>1.6&&a.km<2&&a.lado==='derecha');
test('las que siguen por la general no avisan de un giro',()=>{
 for(const r of ['vueltaoiz','garaigaztelu','galdaraminio','santamanazarandikoa','sancristobalgaraiandikoa','argineta','sancristobaloiz','karabieta'])
  assert.strictEqual(ahi(r).length,0,r);
});
test('las que la dejan si, y solo dicen el giro',()=>{
 for(const r of ['axmakurandikoa','zengotitamaguna','zengotitagarai','gereaiturzuriebike','zengotitagane','sancristobal','maguna','zengotitaosmagain','garaimatiena']){
  assert.strictEqual(ahi(r).length,1,r);assert.strictEqual(ahi(r)[0].hito,undefined,r);
 }
});
