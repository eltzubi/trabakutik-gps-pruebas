// ELORRIO, CAMINO DE ELGETA (27 dic 2026). El autor: «izquierda y enseguida a la derecha, o al reves segun direccion».
// Los puntos son de los dos nodos publicos de OSM, no de ninguna grabacion.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {pieza}=require('./pieza.cjs');
const R=Math.PI/180;
const dist=(a,b)=>Math.hypot((b[0]-a[0])*111195,(b[1]-a[1])*111195*Math.cos(a[0]*R));
const bearingBetween=(a,b)=>{const y=Math.sin((b[1]-a[1])*R)*Math.cos(b[0]*R),x=Math.cos(a[0]*R)*Math.sin(b[0]*R)-Math.sin(a[0]*R)*Math.cos(b[0]*R)*Math.cos((b[1]-a[1])*R);return (Math.atan2(y,x)/R+360)%360};
const {completaElorrioConfirmado}=pieza('08-cruces.js',{R,dist,bearingBetween});
const A=[43.12781,-2.53955],B=[43.1281,-2.53966];
const en=(p,r,m)=>[p[0]+m*Math.cos(r*R)/111195,p[1]+m*Math.sin(r*R)/(111195*Math.cos(p[0]*R))];
const pasa=(entra,sale)=>[en(A,entra+180,120),en(A,entra+180,40),A,B,en(B,sale,40),en(B,sale,120)];
const mide=pts=>{const c=[0];for(let i=1;i<pts.length;i++)c.push(c[i-1]+dist(pts[i-1],pts[i]));return c};
const dice=(pts,sentido,lista=[])=>completaElorrioConfirmado(lista,pts,mide(pts),sentido).map(j=>j.i+' '+j.direction);

test('a la ida, izquierda y enseguida derecha',()=>assert.deepEqual(dice(pasa(31,18),1),['2 izquierda','3 derecha']));
test('a la vuelta, tambien izquierda y luego derecha, en el orden en que se pasan',()=>
 assert.deepEqual(dice(pasa(31,18),-1),['3 izquierda','2 derecha']));
test('si ya hay un aviso en el sitio, no se repite',()=>{
 const pts=pasa(31,18),c=mide(pts);
 assert.deepEqual(dice(pts,1,[{i:2,along:c[2],direction:'izquierda'}]),['2 izquierda','3 derecha']);
});
test('quien sale por otra calle o solo pasa cerca no oye nada',()=>{
 assert.deepEqual(dice(pasa(31,258),1),[]);
 assert.deepEqual(dice(pasa(100,18),1),[]);
 assert.deepEqual(dice([en(A,211,120),A,en(A,31,120)],1),[]);
});
