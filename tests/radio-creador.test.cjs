const {test}=require('node:test');
const assert=require('node:assert/strict');
const {recortaFondoCreador}=require('../src/js/15a-radio-creador.js');
const centro={lat:43.2,lng:-2.5};
const punto=(este,norte)=>[centro.lat+norte/111195,centro.lng+este/(111195*Math.cos(centro.lat*Math.PI/180))];
const recorta=(...pts)=>recortaFondoCreador(pts,centro);
const cerca=(a,b)=>assert(Math.abs(a[0]-b[0])<1e-8&&Math.abs(a[1]-b[1])<1e-8);
test('Crear · no dibuja fuera del radio de 5 km ni modifica los originales',()=>{
 const origen=Object.freeze([punto(0,-5100),punto(0,0),punto(3000,3900),punto(5000,5000)]);
 const [tramo]=recortaFondoCreador(origen,centro);
 cerca(tramo[0],punto(0,-5000));
 cerca(tramo[1],origen[1]);
 cerca(tramo[2],origen[2]);
 assert.equal(tramo.length,4);
 assert.deepEqual(recorta(punto(4000,4000),punto(4001,4001)),[]);
 assert.deepEqual(recorta(punto(0,5001),punto(0,5100)),[]);
 assert.deepEqual(recorta(punto(0,0),punto(0,0)),[]);
});
test('Crear · si cruza el radio con ambos extremos fuera conserva la parte interior',()=>{
 const tramos=recorta(punto(-6500,3000),punto(6600,3000));
 assert.equal(tramos.length,1);
 cerca(tramos[0][0],punto(-4000,3000));
 cerca(tramos[0][1],punto(4000,3000));
});
test('Crear · no une salidas y entradas ni atraviesa huecos en un GPX',()=>{
 const ruta=[punto(0,0),punto(8000,0),punto(0,1000),null,punto(0,2000),punto(0,3000)];
 const tramos=recorta(...ruta);
 assert.equal(tramos.length,3);
 cerca(tramos[0].at(-1),punto(5000,0));
 cerca(tramos[1].at(-1),ruta[2]);
 assert.deepEqual(recortaFondoCreador(ruta,{lat:43.4,lng:-2.5}),[]);
});
