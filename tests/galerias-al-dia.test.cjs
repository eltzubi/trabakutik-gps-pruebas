const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
// La lista de fotos se escribe a mano: tres rutas nuevas salieron sin ellas (25 dic 2026).
test('toda ruta publicada tiene sus fotos en la app',()=>{
 const ctx={};vm.createContext(ctx);
 vm.runInContext(fs.readFileSync(path.join(__dirname,'../src/js/12a-galerias.js'),'utf8')+';this.g=galeriasTrabakutik',ctx);
 const rutas=JSON.parse(fs.readFileSync(path.join(__dirname,'../data/trailhead.json'),'utf8')).tracks;
 const sin=rutas.map(t=>t.href.split('?')[0]).filter(h=>!ctx.g[h]?.length);
 assert.deepEqual(sin,[],'sin fotos en src/js/12a-galerias.js');
});
