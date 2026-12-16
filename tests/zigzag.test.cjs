// ZIGZAG Y GIROS GEMELOS (16 dic 2026, marca del autor en Elorrio). Tras un «gira» a un lado, un cruce de
// verdad a muy pocos metros donde la ruta tuerce al lado contrario se dice tambien; y dos «gira» del mismo
// lado en dos nodos pegados son uno. Ver docs/especificacion-avisos.md, seccion 2.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {pieza}=require('./pieza.cjs');
const R=Math.PI/180;
const bearingBetween=(a,b)=>{const y=Math.sin((b[1]-a[1])*R)*Math.cos(b[0]*R),x=Math.cos(a[0]*R)*Math.sin(b[0]*R)-Math.sin(a[0]*R)*Math.cos(b[0]*R)*Math.cos((b[1]-a[1])*R);return (Math.atan2(y,x)/R+360)%360};
const {zigzagTrasGiro,girosGemelos}=pieza('08-cruces.js',{R,bearingBetween});
// Un punto a «m» metros del nodo con rumbo «r».
const nodo=[43.0,-2.5];
const en=(r,m)=>[nodo[0]+m*Math.cos(r*R)/111195,nodo[1]+m*Math.sin(r*R)/(111195*Math.cos(nodo[0]*R))];
const cruce=(ramas)=>[nodo[0],nodo[1],ramas];
const ruta=sale=>({llegada:en(180,40),d25:en(sale,25)});   // llegas con rumbo 0
const izq={cruce:true,direction:'izquierda',along:1000};

test('tras una izquierda, la derecha suave del cruce de al lado se dice',()=>{
 const d=zigzagTrasGiro(izq,cruce([[24],[156],[180],[258]]),ruta(24),1019);
 assert.equal(d?.lado,'derecha');assert.equal(d.mantente,false);
 assert(d.grados>=20&&d.grados<30);
});
test('no se dice si va al mismo lado, si esta lejos, si apenas tuerce o si no hay otra rama',()=>{
 const c=cruce([[24],[156],[180],[258]]);
 assert.equal(zigzagTrasGiro({...izq,direction:'derecha'},c,ruta(24),1019),null,'mismo lado');
 assert.equal(zigzagTrasGiro(izq,c,ruta(24),1030),null,'a mas de 25 m');
 assert.equal(zigzagTrasGiro(izq,c,ruta(10),1019),null,'menos de 20 grados');
 assert.equal(zigzagTrasGiro(izq,cruce([[24],[180],[200]]),ruta(24),1019),null,'sin rama hacia la izquierda');
 assert.equal(zigzagTrasGiro(izq,cruce([[24,180]]),ruta(24),1019),null,'dos ramas: no es cruce');
 assert.equal(zigzagTrasGiro({...izq,mantente:true},c,ruta(24),1019),null,'tras un «sigue» no');
});
test('dos «gira» del mismo lado en dos nodos son gemelos; con otro lado, curva o el mismo nodo, no',()=>{
 const a=[1,2,[]],b=[1,2.00001,[]];
 const g=(x,o={})=>({cruce:true,direction:'izquierda',nodo:x,...o});
 assert.equal(girosGemelos(g(a),g(b)),true);
 assert.equal(girosGemelos(g(a),g(b,{direction:'derecha'})),false);
 assert.equal(girosGemelos(g(a),g(b,{cruce:false})),false);
 assert.equal(girosGemelos(g(a),g(b,{mantente:true})),false);
 assert.equal(girosGemelos(g(a),g(a)),false);
});
