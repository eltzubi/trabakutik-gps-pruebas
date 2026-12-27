// Las galerias piden las fotos a trabakutik.com. Las copias -800.jpg de la web se van a quitar, asi que
// ninguna puede volver a la lista, salvo las que la Pro lleva dentro del APK.
const test=require('node:test'),assert=require('node:assert'),fs=require('node:fs'),path=require('node:path');
const raiz=path.join(__dirname,'..');
const fotos=[...new Set(fs.readFileSync(path.join(raiz,'src/js/12a-galerias.js'),'utf8').match(/"img\/[^"]+"/g).map(x=>x.slice(1,-1)))];
const enLaPro=/^img\/(?:trabakua)?astarlokoatxa-\d{2}-800\.jpg$/;

test('las galerias van en WebP, menos las que lleva la Pro',()=>{
 assert.ok(fotos.length>900);
 assert.deepStrictEqual(fotos.filter(f=>!f.endsWith('.webp')&&!enLaPro.test(f)),[]);
});
const web=[process.env.RUTAS_MALLABIA,path.join(raiz,'../Rutas-Mallabia'),path.join(raiz,'../rutas-mallabia')].find(d=>d&&fs.existsSync(path.join(d,'img')));
test('todas las fotos existen en la web',{skip:!web&&'sin el repositorio de la web al lado'},()=>{
 assert.deepStrictEqual(fotos.filter(f=>!fs.existsSync(path.join(web,f))),[]);
});
