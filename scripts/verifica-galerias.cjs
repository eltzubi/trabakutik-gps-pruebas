const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const script=fs.readFileSync('src/js/12a-galerias.js','utf8');
const fotos=vm.runInNewContext(script+'\ngaleriasTrabakutik');
const rutas=require('../data/trailhead.json').tracks;
for(const t of rutas)assert(fotos[t.href]?.length,'Falta la galería del catálogo para '+t.href);
for(const [slug,n] of [['astarlokoatxa',17],['trabakuaastarlokoatxa',18]]){
 const rutasFotos=fotos[slug+'.html'];
 assert.equal(new Set(rutasFotos).size,n);
 for(const ruta of rutasFotos){
  assert(ruta.startsWith('img/'+slug+'-'));
  assert.equal(fs.readFileSync('android/app/src/main/assets/'+ruta).readUInt16BE(),0xffd8);
 }
}
console.log(rutas.length+' rutas con galería en el catálogo de compilación');
