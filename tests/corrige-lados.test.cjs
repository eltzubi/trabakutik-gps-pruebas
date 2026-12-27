// EL LADO CONTRARIO (27 dic 2026). Ver corrigeLados en 08-cruces.js.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {pieza}=require('./pieza.cjs');
const R=Math.PI/180;
const dist=(a,b)=>Math.hypot((b[0]-a[0])*111195,(b[1]-a[1])*111195*Math.cos(a[0]*R));
const bearingBetween=(a,b)=>{const y=Math.sin((b[1]-a[1])*R)*Math.cos(b[0]*R),x=Math.cos(a[0]*R)*Math.sin(b[0]*R)-Math.sin(a[0]*R)*Math.cos(b[0]*R)*Math.cos((b[1]-a[1])*R);return (Math.atan2(y,x)/R+360)%360};
const {corrigeLados}=pieza('08-cruces.js',{R,dist,bearingBetween});
const C=[43.3,-2.5],en=(p,r,m)=>[p[0]+m*Math.cos(r*R)/111195,p[1]+m*Math.sin(r*R)/(111195*Math.cos(p[0]*R))];
const pasa=(entra,sale)=>[en(C,entra+180,200),en(C,entra+180,90),C,en(C,sale,90),en(C,sale,200)];
const mide=p=>{const k=[0];for(let i=1;i<p.length;i++)k.push(k[i-1]+dist(p[i-1],p[i]));return k};
const dice=(p,avisos,s=1)=>{const k=mide(p);return corrigeLados(avisos.map(a=>({i:2,along:k[2],cruce:true,hacia:a.direction,angle:40,...a})),p,k,s).map(j=>j.direction+' '+j.hacia)};
test('el camino dobla a la derecha y el aviso decia izquierda: derecha; y al reves, izquierda',()=>{
 assert.deepEqual(dice(pasa(0,80),[{direction:'izquierda'}]),['derecha derecha']);
 assert.deepEqual(dice(pasa(0,80),[{direction:'derecha'}],-1),['izquierda izquierda']);
});
test('lo que esta bien no se toca',()=>assert.deepEqual(dice(pasa(0,80),[{direction:'derecha'}]),['derecha derecha']));
test('doblas poco, o es ida y vuelta: no se sabe y no se toca',()=>{
 assert.deepEqual(dice(pasa(0,25),[{direction:'izquierda'}]),['izquierda izquierda']);
 assert.deepEqual(dice(pasa(0,178),[{direction:'izquierda'}]),['izquierda izquierda']);
});
test('«sigue por», lo puesto a mano y las rotondas mandan',()=>{
 for(const o of [{mantente:true},{manual:true},{rotonda:true}])assert.deepEqual(dice(pasa(0,80),[{direction:'izquierda',...o}]),['izquierda izquierda']);
});
test('si al lado ya esta el bueno, el malo sobra',()=>assert.deepEqual(dice(pasa(0,80),[{direction:'izquierda'},{direction:'derecha'}]),['derecha derecha']));
