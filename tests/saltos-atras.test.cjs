// SALTOS ATRAS DEL GPS (21 dic 2026). Marca ✋ del autor en una grabacion suya, en coche: «Da la vuelta» sobraba.
// El GPX iba 116 m hacia delante, volvia 28 m por la misma linea y seguia. quitaRetrocesos quita esa punta; un
// zigzag de verdad (cada tramo por su lado) y una vuelta de verdad se quedan.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {pieza,arranque02}=require('./pieza.cjs');
const R=Math.PI/180;
function meters(a,b){
 const q=Math.sin((b[0]-a[0])*R/2)**2+Math.cos(a[0]*R)*Math.cos(b[0]*R)*Math.sin((b[1]-a[1])*R/2)**2;
 return 12742000*Math.asin(Math.min(1,Math.sqrt(q)));
}
const bearingBetween=pieza('02-mapa.js',{R},arranque02()).bearingBetween;
const {quitaRetrocesos,quitaRetrocesosLargos}=pieza('08-cruces.js',{R,dist:meters,bearingBetween});
const O=[43.2,-2.5],KX=111195*Math.cos(O[0]*R);
const P=(x,y)=>[O[0]+y/111195,O[1]+x/KX];
const todos=pts=>pts.map((_,i)=>i);

test('el GPS va 116 m, vuelve 28 m por la misma recta y sigue: la punta se quita',()=>{
 const pts=[P(0,0),P(116,0),P(88,1),P(132,1),P(180,1),P(230,0)];
 assert.deepEqual(quitaRetrocesos(pts,todos(pts)),[0,2,3,4,5]);
});
test('un zigzag de cuesta (cada tramo 8 m mas arriba) no se toca',()=>{
 const pts=[P(0,0),P(100,0),P(70,8),P(130,16),P(180,16),P(230,16)];
 assert.deepEqual(quitaRetrocesos(pts,todos(pts)),todos(pts));
});
test('una vuelta de verdad (se vuelve y no se sigue hacia delante) no se toca',()=>{
 const pts=[P(0,0),P(100,0),P(60,1),P(20,1),P(-30,1),P(-80,0)];
 assert.deepEqual(quitaRetrocesos(pts,todos(pts)),todos(pts));
});
test('un temblor de 5 m (menos de 10) no lo coge esta regla',()=>{
 const pts=[P(0,0),P(40,0),P(35,0.5),P(60,0.5),P(100,0.5),P(150,0)];
 assert.deepEqual(quitaRetrocesos(pts,todos(pts)),todos(pts));
});

// RETROCESOS DE VARIOS PUNTOS (25 dic 2026). garaimatiena km 10,4-10,6, marca ✋ del autor: «casi es linea recta».
test('retroceso de varios puntos en una recta: se cose y sigue recto',()=>{
 const pts=[P(0,0),P(30,0),P(60,0),P(80,0),P(70,1),P(58,1),P(90,0.5),P(120,0),P(150,0)];
 assert.deepEqual(quitaRetrocesosLargos(pts,todos(pts)),[0,1,6,7,8]);
});
test('pasarse de un cruce y volver a el para girar: el giro se queda',()=>{
 const pts=[P(0,0),P(30,0),P(60,0),P(80,0),P(65,0.5),P(60,1),P(60,30),P(60,60),P(60,90)];
 assert.deepEqual(quitaRetrocesosLargos(pts,todos(pts)),todos(pts));
});
test('un desvio de mas de 40 m y vuelta (un ramal de verdad) no se toca',()=>{
 const pts=[P(0,0),P(30,0),P(60,0),P(90,0),P(120,0),P(100,1),P(75,1),P(50,1),P(130,0.5),P(160,0),P(190,0)];
 assert.deepEqual(quitaRetrocesosLargos(pts,todos(pts)),todos(pts));
});
