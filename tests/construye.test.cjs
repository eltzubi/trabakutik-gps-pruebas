// El montaje de nuevo.html no puede tocar el JavaScript de las piezas: ni
// siquiera sus «$&», «$$», «$'» o «$`», que String.replace interpreta como
// patrones si se le da el texto como reemplazo (revision del 1 de diciembre de
// 2026). Hoy ninguna pieza los lleva; el dia que una los lleve, saldria
// corrompida sin que «--comprueba» lo notara, porque regenera con la misma
// funcion y se compara consigo misma.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {spawnSync}=require('node:child_process');
test('construye.cjs deja las piezas tal cual aunque lleven patrones de reemplazo',()=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'construye-'));
 fs.mkdirSync(path.join(tmp,'scripts'));fs.mkdirSync(path.join(tmp,'src','js'),{recursive:true});
 fs.copyFileSync(path.join(__dirname,'../scripts/construye.cjs'),path.join(tmp,'scripts','construye.cjs'));
 const pieza="const a='$&',b='$$',c=\"$'\",d='$`';\n";
 fs.writeFileSync(path.join(tmp,'src','js','01-a.js'),pieza);
 fs.writeFileSync(path.join(tmp,'src','nuevo.plantilla.html'),'<script>\n@@JS@@\n</script>\n');
 const r=spawnSync(process.execPath,[path.join(tmp,'scripts','construye.cjs')],{encoding:'utf8'});
 assert.equal(r.status,0,r.stderr);
 const salida=fs.readFileSync(path.join(tmp,'nuevo.html'),'utf8');
 assert(salida.includes(pieza.trimEnd()),'la pieza sale idéntica: '+salida);
 fs.rmSync(tmp,{recursive:true,force:true});
});
