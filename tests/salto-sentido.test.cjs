// Un salto del GPS (60 m adelante y vuelta) no te da la vuelta; volver de verdad, sí. T01 del plan, primero en la Pro.
const {test}=require('node:test');
const assert=require('node:assert');
const {pieza}=require('./pieza.cjs');
const carga=pro=>pieza('07-servicio.js',{velocidadSuave:1.4,junctionWarned:new Set(),hablar(){},notice(){},marcaAlReves(){},navegaNativo:()=>true,
 $:()=>({classList:{add(){},remove(){},toggle(){},contains:()=>false},style:{},setAttribute(){}}),window:{TrabakutikAndroid:{frenoSaltos:()=>pro,setSentido(){}}}});
const anda=(c,v)=>{let t=1000;for(const a of v)c.decideSentido(a,t+=1000)};
const SALTO=[100,101.4,102.8,162,163,107,108.4];
test('un salto de ida y vuelta no cambia el sentido en la Pro',()=>{const c=carga(true);anda(c,SALTO);assert.strictEqual(c.sentidoRuta,1)});
test('apagado o en la publica, sigue como estaba',()=>{const c=carga(false);anda(c,SALTO);assert.strictEqual(c.sentidoRuta,-1)});
test('volver andando de verdad cambia el sentido',()=>{const c=carga(true);anda(c,Array.from({length:30},(_,k)=>200-1.4*k));assert.strictEqual(c.sentidoRuta,-1)});
