// LAS MARCAS ✋ NO LLEVAN COORDENADAS DEL AUTOR.
//
// tests/referencia/marcas-campo.json SI se sube, y la regla de siempre es que
// sus coordenadas no van en nada que se publique. El 25 de noviembre de 2026
// un commit se bloqueo por eso, y al mirarlo habia ya 14 marcas con las suyas
// dentro desde los dias 22, 23 y 24. Cada marca guarda ahora «iPunto», el
// indice de su punto dentro de SU trazado: sin el GPX -que no se sube- un
// numero de punto no dice donde esta nadie, y situa igual de bien.
//
// Esta prueba es la que impide que vuelvan: una marca nueva se pega tal cual
// desde el movil, y lo que el movil exporta TRAE las coordenadas.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');

const fichero=path.join(__dirname,'referencia/marcas-campo.json');

test('ninguna marca del campo lleva coordenadas',()=>{
 const {marcas}=JSON.parse(fs.readFileSync(fichero,'utf8'));
 assert(Array.isArray(marcas)&&marcas.length>0,'el fichero tiene marcas');
 const conPunto=marcas.filter(m=>Array.isArray(m.lugar)&&m.lugar.length>=2);
 assert.deepEqual(conPunto.map(m=>m.ruta+' km '+m.km),[],
   'quita las coordenadas y deja «iPunto», el indice del punto en su trazado');
});

test('y en el fichero no hay ningun par de grados suelto',()=>{
 // Por si algun dia aparecen con otro nombre («p», «coords», dentro de una
 // nota...). La zona del autor es 42,x-43,x de latitud y -1,x a -3,x de
 // longitud: se busca esa forma en todo el texto, no en una clave concreta.
 const texto=fs.readFileSync(fichero,'utf8');
 const pares=texto.match(/4[23]\.\d{3,}\s*,\s*-[123]\.\d{3,}/g)||[];
 assert.deepEqual(pares,[],'hay coordenadas sueltas en el fichero');
});

test('cuando una marca trae iPunto, es un indice entero (las que no lo traen salen en el informe)',()=>{
 const {marcas}=JSON.parse(fs.readFileSync(fichero,'utf8'));
 // Las que no traen ninguna de las dos cosas ya salen en el informe como
 // «SIN PUNTO NI KILOMETRO»; aqui solo se comprueba que «iPunto», cuando
 // esta, es un indice y no otra cosa.
 for(const m of marcas){
  if(m.iPunto===undefined)continue;
  assert(Number.isInteger(m.iPunto)&&m.iPunto>=0,'iPunto es un indice entero: '+m.ruta);
 }
});
