'use strict';
// Los nudos del GPX no son curvas (22 de noviembre de 2026).
const test=require('node:test'),assert=require('node:assert');
const {pieza}=require('./pieza.cjs');
const R=Math.PI/180;
const dist=(a,b)=>{const q=Math.sin((b[0]-a[0])*R/2)**2+Math.cos(a[0]*R)*Math.cos(b[0]*R)*Math.sin((b[1]-a[1])*R/2)**2;return 12742000*Math.asin(Math.sqrt(q))};
const bearingBetween=(a,b)=>{const lat1=a[0]*R,lat2=b[0]*R,dlon=(b[1]-a[1])*R;const y=Math.sin(dlon)*Math.cos(lat2),x=Math.cos(lat1)*Math.sin(lat2)-Math.sin(lat1)*Math.cos(lat2)*Math.cos(dlon);return (Math.atan2(y,x)*180/Math.PI+360)%360};
const c=pieza('08-cruces.js',{R,dist,bearingBetween});
const O=[43.2,-2.5];
const xy=(x,y)=>[O[0]+y/111195,O[1]+x/(111195*Math.cos(O[0]*R))];
const cumDe=p=>{const c=[0];for(let i=1;i<p.length;i++)c.push(c[i-1]+dist(p[i-1],p[i]));return c};

test('un baile parado de 40 m en 10 m es un nudo',()=>{
 const p=[];for(let y=-100;y<=0;y+=10)p.push(xy(0,y));
 for(const [x,y] of [[5,3],[-4,6],[6,-2],[-5,-4],[3,7],[0,1]])p.push(xy(x,y));
 for(let y=10;y<=100;y+=10)p.push(xy(0,y));
 const t=c.nudosDe(p,cumDe(p));
 assert.strictEqual(t.length,1);
 assert.ok(t[0][1]-t[0][0]>=30);
});

test('una herradura de verdad no es un nudo',()=>{
 const p=[];for(let y=-60;y<=0;y+=5)p.push(xy(0,y));
 p.push(xy(5,4),xy(10,0));for(let y=-5;y>=-60;y-=5)p.push(xy(10,y));
 assert.deepStrictEqual(c.nudosDe(p,cumDe(p)),[]);
});

test('una recta no tiene nudos',()=>{
 const p=[];for(let y=0;y<=500;y+=10)p.push(xy(0,y));
 assert.deepStrictEqual(c.nudosDe(p,cumDe(p)),[]);
});

test('en un nudo se callan las curvas, no los cruces',()=>{
 const lista=[{along:100,cruce:false},{along:105,cruce:true},{along:400,cruce:false},{along:990,cruce:true}];
 const out=c.quitaCurvasDeNudos(lista,[[90,130]]);
 assert.strictEqual(JSON.stringify(out.map(j=>j.along)),JSON.stringify([105,400,990]));
});

test('dar vueltas junto al coche al llegar cuenta como nudo',()=>{
 const p=[];for(let y=-200;y<=-20;y+=10)p.push(xy(0,y));
 for(const [x,y] of [[0,-10],[2,0],[3,15],[1,5],[0,1],[0,0]])p.push(xy(x,y));
 const t=c.nudosDeExtremos(p,cumDe(p));
 assert.strictEqual(t.length,1);
});

// LOS GARABATOS PEQUEÑOS DEL GPS PARADO (8 dic 2026, el autor: «son pasos o giros sobre si mismo en parado; ni siquiera deberian
// indicarlos»). Vertices a 1-5 m con el rumbo doblandose a un lado y a otro, en plena recta: se callan las curvas.
test('un garabato de GPS parado de 10 m en plena recta es un nudo pequeño y calla las curvas',()=>{
 const p=[];for(let y=-100;y<=0;y+=10)p.push(xy(0,y));
 for(const [x,y] of [[2,3],[0.5,3.5],[2.5,1.5],[0,2],[1.5,5]])p.push(xy(x,y));
 for(let y=15;y<=115;y+=10)p.push(xy(0,y));
 const cum=cumDe(p),g=c.garabatosDe(p,cum);
 assert.strictEqual(g.length,1,'un garabato: '+JSON.stringify(g));
 assert.ok(g[0][1]-g[0][0]>=8&&g[0][1]-g[0][0]<=40);
 // y entra en nudosDe, que es lo que usa quitaCurvasDeNudos
 assert.ok(c.nudosDe(p,cum).length>=1);
});

test('una herradura de verdad con baile en el vertice NO es un garabato: se llega por un lado y se sale por el otro',()=>{
 const p=[];for(let y=-100;y<=0;y+=10)p.push(xy(0,y));
 for(const [x,y] of [[2,3],[0.5,3.5],[2.5,1.5],[0,2],[1.5,5]])p.push(xy(x,y));
 // ...y se vuelve por donde se vino
 for(let y=5;y>=-95;y-=10)p.push(xy(4,y));
 assert.deepStrictEqual(c.garabatosDe(p,cumDe(p)),[],'una herradura real se avisa');
});

test('una curva lenta con los vertices juntos (siempre hacia el mismo lado) no es un garabato',()=>{
 const p=[];for(let y=-100;y<=0;y+=10)p.push(xy(0,y));
 for(let a=0;a<=90;a+=15)p.push(xy(3-3*Math.cos(a*R),3*Math.sin(a*R)));
 for(let x=10;x<=110;x+=10)p.push(xy(x,3));
 assert.deepStrictEqual(c.garabatosDe(p,cumDe(p)),[]);
});
