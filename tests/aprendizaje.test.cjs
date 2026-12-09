'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {creaMemoriaCruces,opinionRamalLocal,comparaRamalLocal,importaObservacionesCruces}=require('../src/js/08b-aprendizaje.js');
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)}};
const evento={real:true,simulado:false,precision:5,t:1000000,sentido:1,entrada:[42.9998,-2],ramales:[[43,-2],[43.0002,-2],[43.0001,-1.9998]],confirmado:1};
test('Consentimiento, persistencia y deduplicación',()=>{
 const s=storage(),m=creaMemoriaCruces(s);assert.equal(m.observa(evento),false);assert.equal(m.activar(true),true);assert.equal(m.observa(evento),true);assert.equal(m.observa({...evento,t:evento.t+1000}),false);
 const n=creaMemoriaCruces(s);assert.equal(n.resumen().cruces[0].pasos,1);assert.equal(n.observa({...evento,t:evento.t+120001}),true);assert.equal(n.resumen().cruces[0].pasos,2);
});
test('Simulación, GPS impreciso y evidencia inválida se descartan',()=>{
 const m=creaMemoriaCruces(storage());m.activar(true);for(const x of [{simulado:true},{real:false},{precision:20},{confirmado:0},{confirmado:-3},{sentido:0},{t:NaN}])assert.equal(m.observa({...evento,...x}),false);assert.equal(m.resumen().cruces.length,0);
});
test('Las entradas distintas no se mezclan; la alternativa no prueba un fallo',()=>{
 const m=creaMemoriaCruces(storage());m.activar(true);m.observa(evento);m.observa({...evento,sentido:-1,entrada:[42.9998,-2.0002],confirmado:-2});assert.equal(m.resumen().cruces.length,2);assert.equal(m.resumen().cruces[0].alternativos,1);assert.equal(m.resumen().cruces[0].pasos,0);
 m.borrar();assert.equal(m.resumen().cruces.length,0);assert.equal(m.resumen().activo,true);
});
test('Almacenamiento inaccesible no rompe el navegador',()=>{
 const m=creaMemoriaCruces({getItem(){throw Error()},setItem(){throw Error()}});assert.equal(m.activar(true),false);assert.equal(m.observa(evento),false);
});

test('Una misma maniobra se reutiliza aunque cambie el sentido nominal de la ruta',()=>{
 const m=creaMemoriaCruces(storage());m.activar(true);assert.equal(m.observa(evento),true);assert.equal(m.observa({...evento,sentido:-1,t:evento.t+120001}),true);assert.equal(m.resumen().cruces.length,1);assert.equal(m.resumen().cruces[0].pasos,2);
});
test('Sin entrada identificada no se aprende',()=>{const m=creaMemoriaCruces(storage());m.activar(true);assert.equal(m.observa({...evento,entrada:null}),false)});

test('Bifurcación suave distingue izquierda y derecha respecto a los ramales',()=>{
 const o=[43,-2],e=[42.9998,-2],iz=[43.0002,-2.00009],de=[43.0002,-1.99991];
 assert.equal(opinionRamalLocal(e,[o,iz,de]),'mantente_izquierda');
 assert.equal(opinionRamalLocal(e,[o,de,iz]),'mantente_derecha');
});
test('Geometría insuficiente, casi paralela o retorno no inventa instrucciones',()=>{
 const o=[43,-2],e=[42.9998,-2];
 assert.equal(opinionRamalLocal(e,[o,[43.0002,-2],[43.0002,-1.99999]]),'indeterminado');
 assert.equal(opinionRamalLocal(e,[o,e,[43.0002,-2]]),'indeterminado');
 assert.equal(opinionRamalLocal(null,[o,e,[43.0002,-2]]),'indeterminado');
});
test('La segunda opinión queda registrada sin alterar los contadores de paso',()=>{
 const m=creaMemoriaCruces(storage());m.activar(true);m.observa(evento);
 const c=m.resumen().cruces[0];assert.equal(c.pasos,1);assert.equal(c.alternativos,0);assert.equal(typeof c.opinion,'string');
});

test('Comparación distingue discrepancia de lado y de tipo sin cambiar la maniobra',()=>{
 const turno=Object.freeze({direction:'izquierda',cruce:true,mantente:true});
 assert.equal(comparaRamalLocal(turno,'mantente_izquierda'),'coincide');
 assert.equal(comparaRamalLocal(turno,'gira_izquierda'),'diferencia_tipo');
 assert.equal(comparaRamalLocal(turno,'mantente_derecha'),'diferencia_lado');
 assert.equal(comparaRamalLocal({...turno,rotonda:true},'mantente_derecha'),'no_comparable');
 assert.equal(comparaRamalLocal(turno,'indeterminado'),'no_comparable');
 assert.equal(turno.direction,'izquierda');
});
test('La memoria conserva la discrepancia como diagnóstico, no como corrección',()=>{
 const m=creaMemoriaCruces(storage());m.activar(true);
 m.observa({...evento,ramales:[[43,-2],[43.0002,-2.00009],[43.0002,-1.99991]],maniobra:{direction:'derecha',cruce:true,mantente:true}});
 const c=m.resumen().cruces[0];assert.equal(c.pasos,1);assert.equal(c.comparacion,'diferencia_lado');
});

test('Informe explícito exporta discrepancias sin fechas ni trayectoria',()=>{
 const m=creaMemoriaCruces(storage());m.activar(true);
 m.observa({...evento,ramales:[[43,-2],[43.0002,-2.00009],[43.0002,-1.99991]],maniobra:{direction:'derecha',cruce:true,mantente:true}});
 m.observa({...evento,entrada:[42.9998,-2.0002]});
 const i=m.informe();assert.equal(i.total,2);assert.equal(i.pasos,2);assert.equal(i.discrepancias.length,1);
 assert.equal(i.discrepancias[0].comparacion,'diferencia_lado');
 assert.equal('ultimo' in i.discrepancias[0],false);assert.equal('ultimoRamal' in i.discrepancias[0],false);
 i.discrepancias[0].pasos=999;assert.equal(m.informe().discrepancias[0].pasos,1);
});
test('Informe vacío tras borrar la memoria',()=>{const m=creaMemoriaCruces(storage());m.activar(true);m.observa(evento);m.borrar();assert.deepEqual(m.informe(),{version:2,total:0,pasos:0,discrepancias:[]})});

test('Una salida recta con ramal lateral pronunciado no fuerza discrepancia',()=>{
 assert.equal(opinionRamalLocal(evento.entrada,evento.ramales),'indeterminado');
 const m=creaMemoriaCruces(storage());m.activar(true);m.observa({...evento,maniobra:{direction:'derecha',cruce:true,mantente:true}});assert.equal(m.informe().discrepancias.length,0);
});

test('recupera las observaciones de Android al volver y confirma sin duplicar',()=>{
 const m=creaMemoriaCruces(storage());m.activar(true);
 const confirmadas=[];
 const puente={observacionesCrucesPendientes:()=>JSON.stringify([{...evento,seq:7}]),
  confirmaObservacionesCruces:seq=>confirmadas.push(seq)};
 importaObservacionesCruces(m,puente);importaObservacionesCruces(m,puente);
 assert.equal(m.informe().pasos,1);
 assert.deepEqual(confirmadas,[7,7]);
});
test('si falla la escritura, deja la observación pendiente en Android',()=>{
 const s=storage(),m=creaMemoriaCruces(s);m.activar(true);
 s.setItem=()=>{throw Error('sin espacio')};
 const puente={observacionesCrucesPendientes:()=>JSON.stringify([{...evento,seq:8}]),
  confirmaObservacionesCruces:()=>assert.fail('se perdió una observación sin guardar')};
 assert.throws(()=>importaObservacionesCruces(m,puente),/No se pudo guardar/);
 assert.equal(m.informe().pasos,0);
});

const vm=require('node:vm'),fs=require('node:fs');
function iniciaApp(s,prueba=true){
 const estados=[];
 const ctx=vm.createContext({localStorage:s,window:{TrabakutikAndroid:{esAprendizajePrueba:()=>prueba,observacionesCrucesPendientes:()=>JSON.stringify([{...evento,seq:1}]),confirmaObservacionesCruces:()=>{},activaObservacionCruces:si=>{estados.push(si);return true}}}});
 vm.runInContext(fs.readFileSync(require.resolve('../src/js/08b-aprendizaje.js'),'utf8'),ctx);
 return {ctx,estados};
}
test('APK de aprendizaje nueva recoge cruces desde el primer inicio',()=>{
 const {ctx,estados}=iniciaApp(storage());
 assert.equal(vm.runInContext('aprendizajeLocal().resumen().activo',ctx),true);
 assert.equal(vm.runInContext('aprendizajeLocal().informe().pasos',ctx),1);
 assert.deepEqual(estados,[true]);
});
test('Respeta desactivación explícita y mantiene la web sin aprendizaje por defecto',()=>{
 const s=storage();creaMemoriaCruces(s).activar(false);
 const {ctx,estados}=iniciaApp(s);
 assert.equal(vm.runInContext('aprendizajeLocal().resumen().activo',ctx),false);
 assert.deepEqual(estados,[false]);
 const web=iniciaApp(storage(),false);
 assert.equal(vm.runInContext('aprendizajeLocal().resumen().activo',web.ctx),false);
});

test('los desvíos con vuelta de la cola se apuntan como marcas y no como cruces',()=>{
 const almacen={};const storage={getItem:k=>almacen[k]??null,setItem:(k,v)=>{almacen[k]=v}};
 const m=creaMemoriaCruces(storage,true);
 let confirmado=0;const apuntados=[];
 const cola=[{seq:1,tipo:'desvio',ruta:'R',km:1.2,sentido:1,segundos:30,lejos:40,lat:43,lon:-2,t:1}];
 const puente={observacionesCrucesPendientes:()=>JSON.stringify(cola),confirmaObservacionesCruces:s=>{confirmado=s}};
 importaObservacionesCruces(m,puente,e=>apuntados.push(e));
 assert.equal(apuntados.length,1);assert.equal(confirmado,1);
 assert.equal(m.resumen().cruces.length,0,'un desvío no es un cruce');
 // Sin quien lo apunte, el desvío se queda en la cola: no se pierde.
 confirmado=0;
 importaObservacionesCruces(m,puente,null);
 assert.equal(confirmado,0);
});

test('la APK de aprendizaje baja los cruces con la BTB de sus datos y, si no estan, los de la web',async()=>{
 const {pieza}=require('./pieza.cjs');
 const z={escala:100000,dif:[4312000,-250000,10,10],ramas:Buffer.from([0x0f,0x2d|128,0x0f,0x2d|128]).toString('base64')};
 const pedidas=[];
 const guardado={};
 const crea=falla=>pieza('08-cruces.js',{
  fetch:async url=>{pedidas.push(url);if(falla&&!url.startsWith('https:'))return {ok:false,status:404};return {ok:true,json:async()=>z}},
  localStorage:{getItem:k=>guardado[k]??null,setItem:(k,v)=>{guardado[k]=v}}});
 let c=crea(false);
 assert.equal((await c.bajaZona()).puntos.length,2);
 assert.deepEqual(pedidas,['data/cruces-zona-btb.json']);
 pedidas.length=0;c=crea(true);
 assert.equal((await c.bajaZona()).puntos.length,2);
 assert.deepEqual(pedidas,['data/cruces-zona-btb.json','https://raw.githubusercontent.com/eltzubi/Rutas-Mallabia/main/data/cruces-zona.json']);
});

test('data/cruces-zona-btb.json conserva todos los cruces de la web y sus ramas',()=>{
 const fs=require('fs'),path=require('path');
 const f=path.join(__dirname,'..','data','cruces-zona-btb.json');
 const web=[process.env.RUTAS_MALLABIA,path.join(__dirname,'..','..','Rutas-Mallabia'),path.join(__dirname,'..','..','rutas-mallabia')].filter(Boolean).map(d=>path.join(d,'data','cruces-zona.json')).find(p=>fs.existsSync(p));
 const {descifraZona}=require('../src/js/08-cruces.js');
 const b=descifraZona(JSON.parse(fs.readFileSync(f,'utf8')));
 assert(b.puntos.length>20000,'el fichero de la APK tiene que tener los cruces de la zona');
 assert(b.puntos.every(p=>Array.isArray(p[2])),'todos con ramas');
 if(!web)return;   // sin la web al lado no hay con que comparar
 const w=descifraZona(JSON.parse(fs.readFileSync(web,'utf8')));
 const porClave=new Map(b.puntos.map(p=>[p[0]+','+p[1],p]));
 let mas=0;
 for(const p of w.puntos){
  const q=porClave.get(p[0]+','+p[1]);
  assert(q,'falta un cruce de la web ('+p[0]+','+p[1]+'): el mapa de cruces de la web ha cambiado; rehaz el de la APK con python3 scripts/baja-btb.py y python3 scripts/btb-cruces.py');
  const rw=p[2].flat(),rb=q[2].flat();
  for(const r of rw)assert(rb.includes(r),'un cruce de la web ha perdido una rama');
  if(rb.length>rw.length)mas++;
 }
 assert(mas>0,'ningun cruce gana ramas de la BTB');
});
