// LA PUERTA DE NOMBRES NO SE ABRE SOLA (revision del 1 de diciembre de 2026).
// revisa-tipos.cjs daba por buena cualquier salida de tsc sin una linea mortal:
// si tsc moria (sin memoria, opcion mal puesta, salida demasiado grande) contaba
// «0 de nombres» y salia con 0, y la bateria pasaba sin mirar nada.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {spawnSync}=require('node:child_process');
function corre(cuerpoTsc){
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'rt-'));
 fs.mkdirSync(path.join(tmp,'scripts'));fs.mkdirSync(path.join(tmp,'bin'));
 fs.copyFileSync(path.join(__dirname,'../scripts/revisa-tipos.cjs'),path.join(tmp,'scripts','revisa-tipos.cjs'));
 fs.copyFileSync(path.join(__dirname,'../nuevo.html'),path.join(tmp,'nuevo.html'));
 fs.writeFileSync(path.join(tmp,'bin','tsc'),'#!/bin/sh\nif [ "$1" = "--version" ]; then echo 5.6.3; exit 0; fi\n'+cuerpoTsc+'\n',{mode:0o755});
 const r=spawnSync(process.execPath,[path.join(tmp,'scripts','revisa-tipos.cjs')],
  {encoding:'utf8',env:{...process.env,PATH:path.join(tmp,'bin')+path.delimiter+process.env.PATH}});
 fs.rmSync(tmp,{recursive:true,force:true});
 return r;
}
test('si tsc muere sin diagnosticos, la puerta falla',()=>{
 const r=corre('exit 134');
 assert.notEqual(r.status,0,'no puede salir verde: '+r.stdout+r.stderr);
});
test('si tsc da avisos que no son de nombres, la puerta sigue verde',()=>{
 const r=corre('echo "app.js(1,1): error TS2322: tipo" ; exit 2');
 assert.equal(r.status,0,r.stdout+r.stderr);
});
test('si tsc da un fallo de nombre, la puerta falla',()=>{
 const r=corre('echo "app.js(1,1): error TS2304: Cannot find name x" ; exit 2');
 assert.notEqual(r.status,0);
});
