const {test}=require('node:test');
const assert=require('node:assert/strict');
const {localDetours,preferEquivalent}=require('../src/js/11-motor-senderismo.js');
const p=(x,y)=>[43+y/111195,-2+x/81320,null];
const straight=[p(0,0),p(20,0),p(40,0),p(60,0),p(80,0),p(100,0)];
const detour=[p(0,0),p(20,0),p(25,16),p(45,16),p(50,0),p(80,0),p(100,0)];
test('acceso lateral corto: se señala sin modificar los puntos',()=>{
 const copy=JSON.stringify(detour);
 assert.ok(localDetours(detour,[])>0);
 assert.equal(JSON.stringify(detour),copy);
 assert.equal(localDetours(straight,[]),0);
});
test('una curva normal y una rotonda declarada no se penalizan',()=>{
 assert.equal(localDetours([p(0,0),p(20,0),p(40,20),p(40,40),p(40,60)],[]),0);
 assert.equal(localDetours(detour,[{maneuver:{type:'roundabout'}}]),0);
});
test('solo se prefiere una alternativa equivalente del mismo perfil',()=>{
 const a={parts:[detour],comparison:{distance:125},localDetours:1};
 const b={parts:[straight],comparison:{distance:100},localDetours:0};
 assert.equal(preferEquivalent(a,b),b);
 assert.equal(preferEquivalent(a,{...b,carretera:true}),a);
 const far={...b,parts:[[p(0,0),p(50,100),p(100,0)]]};
 assert.equal(preferEquivalent(a,far),a);
});
