const {test}=require('node:test');
const assert=require('node:assert/strict');
const {idsHistorial,rutasRecientes}=require('../src/js/13a-historial.js');
const web=[{href:'a.html'},{href:'b.html'}],p=[[43,-2],[43.1,-2.1]];
const propias=[{created:55,name:'A',points:p,imported:true},{created:33,name:'A',points:p,grabacion:'g.gpx'}];
test('Inicio respeta la última importada y la grabación, incluso si comparten nombre',()=>{
 assert.deepEqual(rutasRecientes([33,55,'b.html'],web,propias),[{item:propias[1]},{item:propias[0]},{indice:1}]);
});
test('Una ruta del catálogo se resuelve por href aunque cambie el orden',()=>{
 assert.deepEqual(rutasRecientes(['b.html',33],web.slice().reverse(),propias),[{indice:0},{item:propias[1]}]);
});
test('Eliminar la última recupera la anterior sin inventar visitas',()=>{
 assert.deepEqual(rutasRecientes([66,'ya-no.html',55,55],web,propias),[{item:propias[0]}]);
 assert.deepEqual(rutasRecientes([],web,propias),[]);
});
test('Historial antiguo, corrupto y repetido',()=>{
 assert.deepEqual(idsHistorial({}),[]);
 assert.deepEqual(idsHistorial([null,{},'a.html',55,'a.html',55,0]),['a.html',55]);
 assert.equal(idsHistorial(Array.from({length:20},(_,i)=>i+1)).length,12);
});
