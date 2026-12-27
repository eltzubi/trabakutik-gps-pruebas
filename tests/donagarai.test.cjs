// DONAGARAI (27 dic 2026): el mismo giro salia en unas rutas y en otras no. El punto es el nodo publico de OSM.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {pieza}=require('./pieza.cjs');
const R=Math.PI/180;
const dist=(a,b)=>Math.hypot((b[0]-a[0])*111195,(b[1]-a[1])*111195*Math.cos(a[0]*R));
const bearingBetween=(a,b)=>{const y=Math.sin((b[1]-a[1])*R)*Math.cos(b[0]*R),x=Math.cos(a[0]*R)*Math.sin(b[0]*R)-Math.sin(a[0]*R)*Math.cos(b[0]*R)*Math.cos((b[1]-a[1])*R);return (Math.atan2(y,x)/R+360)%360};
const {completaDonagarai}=pieza('08-cruces.js',{R,dist,bearingBetween});
const N=[43.21336,-2.53779],en=(p,r,m)=>[p[0]+m*Math.cos(r*R)/111195,p[1]+m*Math.sin(r*R)/(111195*Math.cos(p[0]*R))];
const C=en(N,0,33);   // el trazado dobla a 33 m del nodo, como en las grabaciones
const pasa=(entra,sale)=>[en(C,entra+180,200),en(C,entra+180,90),C,en(C,sale,90),en(C,sale,200)];
const mide=p=>{const c=[0];for(let i=1;i<p.length;i++)c.push(c[i-1]+dist(p[i-1],p[i]));return c};
const dice=(p,s,l=[])=>completaDonagarai(l,p,mide(p),s).map(j=>j.i+' '+j.direction+' '+j.angle);
test('al ir, se deja la carretera a la izquierda; al reves, derecha',()=>{
 assert.deepEqual(dice(pasa(91,30),1),['2 izquierda 61']);
 assert.deepEqual(dice(pasa(91,30),-1),['2 derecha 61']);
});
test('al volver, derecha; al reves, izquierda',()=>{
 assert.deepEqual(dice(pasa(211,274),1),['2 derecha 63']);
 assert.deepEqual(dice(pasa(211,274),-1),['2 izquierda 63']);
});
test('no repite el cruce que ya esta, y sustituye a la curva',()=>{
 const p=pasa(91,30),c=mide(p),ya={i:2,along:c[2],direction:'izquierda',cruce:true,angle:50};
 assert.deepEqual(dice(p,1,[ya]),['2 izquierda 50']);
 assert.deepEqual(dice(p,1,[{...ya,cruce:false}]),['2 izquierda 61']);
});
test('quien sigue por la carretera o pasa lejos no oye nada',()=>{
 assert.deepEqual(dice(pasa(91,95),1),[]);
 assert.deepEqual(dice(pasa(91,30).map(q=>en(q,0,300)),1),[]);
});
