// CURVA SOLA (27 dic 2026): la Pro solo dice una curva si hay que frenar, y para callarla hay que estar seguro de que
// ahi no hay cruce. Ver esCurvaSola en 08-cruces.js y checkCurvas en el servicio.
const test=require('node:test'),assert=require('node:assert/strict');
const {pieza}=require('./pieza.cjs');
const M=1/111195,tres=[[0,120],[240]];
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])/M;
function envia(j,cruces){
 let e=null;
 const c=pieza('08-cruces.js',{dist,window:{TrabakutikAndroid:{getAppVersion:()=>'9.9.99',setJunctions(s){e=JSON.parse(s)},setJunctionsReves(){}}}});
 c.crucesOsm=cruces;c.junctions=[j];c.junctionsReves=null;c.enviaGirosNativos();return e[0];
}
const curva=o=>Object.assign({i:5,point:[0,0],along:50,direction:'derecha',hacia:'derecha',angle:120,cruce:false,curvaNueva:true},o);
const lejos=[[500*M,0,tres]];
test('una curva sin ningun cruce cerca va marcada',()=>{
 assert.equal(envia(curva(),lejos).cs,1);
 assert.equal(envia(curva({direction:'vuelta',curvaNueva:false}),lejos).cs,1,'y la herradura');
});
test('con un cruce del mapa a menos de 60 m no se marca',()=>{
 assert.equal(envia(curva(),[[50*M,0,tres]]).cs,undefined);
 assert.equal(envia(curva(),[[70*M,0,tres]]).cs,1);
 assert.equal(envia(curva(),[[50*M,0,[[0],[180]]]]).cs,1,'dos ramas no es un cruce');
});
test('ni lo que es cruce, ida y vuelta, aviso a mano, o sin cruces cargados',()=>{
 for(const o of [{cruce:true},{nodo:[0,0]},{direction:'vuelta',retorno:true},{manual:true},{hito:'Dejamos el asfalto'}])
  assert.equal(envia(curva(o),lejos).cs,undefined,JSON.stringify(o));
 assert.equal(envia(curva(),[]).cs,undefined,'sin mapa no se calla nada');
});
