// INDICACIONES CON MAPA (08d-mapa.js): que cambia en carretera y, sobre todo, que NO toca.
const test=require('node:test'),assert=require('node:assert'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const R=Math.PI/180;
const dist=(a,b)=>Math.hypot((b[0]-a[0])*111195,(b[1]-a[1])*111195*Math.cos(a[0]*R));
const bearingBetween=(a,b)=>Math.atan2((b[1]-a[1])*Math.cos(a[0]*R),b[0]-a[0])/R;
const difRumbo=(a,b)=>{let d=(a-b)%360;if(d>=180)d-=360;if(d<-180)d+=360;return d};
const M={window:{},localStorage:{getItem:()=>null},dist,bearingBetween,difRumbo,console};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../src/js/08d-mapa.js'),'utf8')+';this.f={trozosDeRuta,fusionaMapa,fusionaVuelta,descifraForma}',M);
const {trozosDeRuta,fusionaMapa,fusionaVuelta,descifraForma}=M.f;
function cifra(puntos){
 let s='',la=0,lo=0;
 for(const p of puntos){
  for(const [v,antes] of [[Math.round(p[0]*1e6),la],[Math.round(p[1]*1e6),lo]]){
   let d=v-antes;d=d<0?~(d<<1):d<<1;while(d>=32){s+=String.fromCharCode((32|(d&31))+63);d>>=5}s+=String.fromCharCode(d+63);
  }
  la=Math.round(p[0]*1e6);lo=Math.round(p[1]*1e6);
 }
 return s;
}
// Una recta de 1 km hacia el norte, punto cada 10 m.
const pts=[];for(let k=0;k<=100;k++)pts.push([43+k*10/111195,-2.5]);
const cum=pts.map((p,k)=>k*10);
const aviso=(m,extra)=>Object.assign({i:m/10,along:m,point:pts[m/10],direction:'izquierda',cruce:true},extra);
function respuesta(clase,maniobras){
 const forma=cifra(pts);
 return {vias:{shape:forma,edges:[{road_class:clase,use:'road',begin_shape_index:0,end_shape_index:100}]},
  ruta:{trip:{legs:[{shape:forma,maneuvers:maniobras}]}}};
}
const trozos=trozosDeRuta(pts,cum);

test('la forma de Valhalla se descifra igual que se cifra',()=>{
 const p=[[43.1675,-2.5984],[43.1676,-2.5986]];
 assert.deepStrictEqual(JSON.parse(JSON.stringify(descifraForma(cifra(p)))),p);
});
test('en carretera, el aviso de cruce de siempre se cambia por el del mapa',()=>{
 const r=fusionaMapa([aviso(300),aviso(700,{cruce:false,curvaNueva:true})],pts,cum,trozos,
  [respuesta('motorway',[{type:20,begin_shape_index:50}])]);
 assert.deepStrictEqual(r.lista.map(j=>[j.along,j.direction,!!j.delMapa]),[[500,'derecha',true],[700,'izquierda',false]]);
 assert.strictEqual(r.lista[0].matizRamal,2);
});
test('en pista o calle de barrio no se toca nada',()=>{
 const antes=[aviso(300)];
 const r=fusionaMapa(antes,pts,cum,trozos,[respuesta('service_other',[{type:10,begin_shape_index:50}])]);
 assert.deepStrictEqual(JSON.parse(JSON.stringify(r.lista)),JSON.parse(JSON.stringify(antes)));
 assert.strictEqual(r.carreteraM,0);
});
test('sin mapa o con error, quedan los avisos de siempre',()=>{
 for(const res of [null,{error:'sin cuadros'}])assert.strictEqual(fusionaMapa([aviso(300)],pts,cum,trozos,[res]).lista.length,1);
});
test('una salida de frente no borra el aviso que habia',()=>{
 const r=fusionaMapa([aviso(500)],pts,cum,trozos,[respuesta('motorway',[{type:17,begin_shape_index:50}])]);
 assert.strictEqual(r.lista.length,1);
});
test('a la vuelta, en una calle el aviso vuelve con el punto y la distancia de la ida',()=>{
 const rpts=pts.slice().reverse(),forma=cifra(rpts),res={vias:{shape:forma,edges:[{road_class:'residential',use:'road',begin_shape_index:0,end_shape_index:100}]},
  ruta:{trip:{legs:[{shape:forma,maneuvers:[{type:10,begin_shape_index:30}]}]}}};
 const r=fusionaVuelta([aviso(400,{reves:true})],pts,cum,trozosDeRuta(rpts,cum),[res]);
 assert.deepStrictEqual(r.lista.map(j=>[j.i,j.along,j.direction,j.reves]),[[70,700,'derecha',true]]);
});
test('a la vuelta no se toca la autovía',()=>{
 const r=fusionaVuelta([aviso(400,{reves:true})],pts,cum,trozos,[respuesta('motorway',[{type:10,begin_shape_index:30}])]);
 assert.strictEqual(r.carreteraM,0);assert.strictEqual(r.lista[0].along,400);
});

// Media ruta de carretera y media de pista: el mapa, que va «en coche», no dice nada al dejarla (marca del autor, 28 dic 2026).
function mitad(maniobras=[]){
 const forma=cifra(pts);
 return {vias:{shape:forma,edges:[{road_class:'tertiary',use:'road',begin_shape_index:0,end_shape_index:50},
  {road_class:'service_other',use:'track',begin_shape_index:50,end_shape_index:100}]},ruta:{trip:{legs:[{shape:forma,maneuvers:maniobras}]}}};
}
const metros=r=>r.lista.map(j=>j.along);
test('al dejar la carretera por una pista, si el mapa calla se queda el aviso de siempre',()=>{
 assert.deepStrictEqual(Array.from(metros(fusionaMapa([aviso(200),aviso(490)],pts,cum,trozos,[mitad()]))),[490]);
 const r=fusionaMapa([aviso(490)],pts,cum,trozos,[mitad([{type:10,begin_shape_index:46}])]);
 assert.deepStrictEqual(Array.from(r.lista,j=>[j.along,!!j.delMapa]),[[460,true]],'si el mapa lo dice, manda el mapa y no salen dos');
});
test('lo que el autor puso a mano no lo quita el mapa, ni sale dos veces',()=>{
 const r=fusionaMapa([aviso(300,{manual:true,hito:'Dejamos el asfalto'})],pts,cum,trozos,[respuesta('tertiary',[{type:10,begin_shape_index:33}])]);
 assert.deepStrictEqual(Array.from(r.lista,j=>[j.along,j.hito]),[[300,'Dejamos el asfalto']]);
});
test('lo que el autor quito no lo vuelve a poner el mapa',()=>{
 const r=fusionaMapa([],pts,cum,trozos,[respuesta('tertiary',[{type:10,begin_shape_index:33},{type:10,begin_shape_index:80}])],undefined,[[320,30]]);
 assert.deepStrictEqual(Array.from(metros(r)),[800]);
});
