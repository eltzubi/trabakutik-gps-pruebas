const {test}=require('node:test');
const assert=require('node:assert/strict');
const {pieza,arranque10}=require('./pieza.cjs');
function carga(app){
 return pieza('10-aplicacion.js',{window:{TrabakutikAndroid:app},$:()=>null},arranque10());
}
test('SOS abre una sola vista previa y no pide permisos de SMS ni agenda',()=>{
 const eventos=[];
 const c=carga({shareSos(){eventos.push('manual')},requestSmsPermission(){eventos.push('sms')},
  pickSosContact(){eventos.push('agenda')}});
 assert.deepEqual(eventos,[]);
 c.abreSos();
 assert.deepEqual(eventos,['manual']);
});
test('Sin Android no hay envío alternativo',()=>{
 assert.doesNotThrow(()=>carga(undefined).abreSos());
});
test('Si la configuración antigua falla se puede compartir igualmente',()=>{
 let veces=0;
 carga({shareSos(){veces++},getSosConfig(){throw Error('versión antigua')}}).abreSos();
 assert.equal(veces,1);
});

test('Una APK antigua con aviso activo permite desactivarlo sin enviar nada',()=>{
 const eventos=[],nodos={sosAnterior:{classList:{add(){},remove(){}}},sosContinuar:{focus(){}},sosCerrar:{},sosDesactivar:{},sos:{focus(){}}};
 const app={getSosConfig:()=>JSON.stringify({activo:true,contactos:[{}]}),
  setFallDetection:v=>eventos.push(v),shareSos:()=>eventos.push('compartir')};
 const c=pieza('10-aplicacion.js',{window:{TrabakutikAndroid:app},$:id=>nodos[id]},arranque10());
 c.abreSos();
 assert.deepEqual(eventos,[]);
 nodos.sosDesactivar.onclick();
 assert.deepEqual(eventos,[false]);
});
