// EL RAMAL DEL MAPA OFICIAL (27 dic 2026, solo la Pro). Ver completaRamalesOficiales en 08-cruces.js.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {pieza}=require('./pieza.cjs');
const R=Math.PI/180;
const dist=(a,b)=>Math.hypot((b[0]-a[0])*111195,(b[1]-a[1])*111195*Math.cos(a[0]*R));
const bearingBetween=(a,b)=>{const y=Math.sin((b[1]-a[1])*R)*Math.cos(b[0]*R),x=Math.cos(a[0]*R)*Math.sin(b[0]*R)-Math.sin(a[0]*R)*Math.cos(b[0]*R)*Math.cos((b[1]-a[1])*R);return (Math.atan2(y,x)/R+360)%360};
const c=pieza('08-cruces.js',{R,dist,bearingBetween});
const C=[43.3,-2.5],en=(p,r,m)=>[p[0]+m*Math.cos(r*R)/111195,p[1]+m*Math.sin(r*R)/(111195*Math.cos(p[0]*R))];
const pasa=(entra,sale)=>[en(C,entra+180,200),en(C,entra+180,90),C,en(C,sale,90),en(C,sale,200)];
const mide=p=>{const k=[0];for(let i=1;i<p.length;i++)k.push(k[i-1]+dist(p[i-1],p[i]));return k};
const dice=(p,rumbo,l=[],s=1)=>{c.ramalesOficiales=rumbo===null?null:[[C[0],C[1],rumbo]];return c.completaRamalesOficiales(l,p,mide(p),s).map(j=>j.direction+(j.mantente?' sigue':'')+(j.cruce?'':' curva'))};
test('sin el mapa oficial (la publica) no cambia nada',()=>assert.deepEqual(dice(pasa(200,270),null),[]));
test('la ruta dobla y hay un ramal delante: gira, en los dos sentidos',()=>{
 assert.deepEqual(dice(pasa(200,270),300),['derecha']);
 assert.deepEqual(dice(pasa(200,270),130,[],-1),['izquierda']);
});
test('la «curva» que habia pasa a ser el giro, y un cruce del mapa manda',()=>{
 const p=pasa(200,270),k=mide(p),curva={i:2,along:k[2],direction:'derecha',hacia:'derecha',cruce:false};
 assert.deepEqual(dice(p,300,[curva]),['derecha']);
 assert.deepEqual(dice(p,300,[{...curva,direction:'izquierda',cruce:true}]),['izquierda']);
});
test('doblas poco y el ramal va mas recto: sigue por tu lado',()=>assert.deepEqual(dice(pasa(0,35),0),['derecha sigue']));
test('si vas recto, o el ramal queda a la espalda, nada',()=>{
 assert.deepEqual(dice(pasa(0,5),60),[]);
 assert.deepEqual(dice(pasa(0,70),190),[]);
});
test('los datos: puntos de la zona, con su rumbo y la licencia',()=>{
 const d=JSON.parse(fs.readFileSync(path.join(__dirname,'../data/ramales-ign.json'),'utf8'));
 assert.match(d.fuente,/IGR-RT.*CC-BY 4\.0 scne\.es/);
 assert(d.ramales.length>500&&d.ramales.every(q=>q.length===3&&q[0]>42.7&&q[0]<43.6&&q[1]>-3.3&&q[1]<-2&&q[2]>=0&&q[2]<=360));
});
