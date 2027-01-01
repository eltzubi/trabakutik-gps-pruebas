// HACIA DONDE SE CURVA LA FLECHA. Tambien en una herradura: antes, pasados
// los 145 grados, el giro se quedaba en «vuelta» y el lado se perdia, asi que
// una herradura a la izquierda se dibujaba girando a la derecha. Lo vio el
// autor en una de 173 grados. El TEXTO no cambia: sigue diciendo «curva de
// herradura» a secas, que es como lo pidio.
// Esta aparte de la funcion que pinta para poder probarla sin montar el mapa.
function ladoFlecha(turn,alReves){
 const crudo=turn.hacia||(turn.direction==='vuelta'?'derecha':turn.direction);
 return alReves?(crudo==='izquierda'?'derecha':'izquierda'):crudo;
}
// Velocidad suavizada, en m/s. Las indicaciones de giro se calculan con ella
// y la cruda del GPS pega saltos: un pico de 12 m/s estando parado
// adelantaria el primer aviso 90 metros sin motivo. Si el aparato no da
// velocidad se saca del avance entre dos lecturas.
let velocidadSuave=0,ultimaPosT=0;
function actualizaVelocidad(coords,prior,ahora){
 let v=coords&&Number.isFinite(coords.speed)&&coords.speed>=0?coords.speed:null;
 if(v===null&&prior&&ultimaPosT){
  const dt=(ahora-ultimaPosT)/1000;
  if(dt>.4&&dt<12)v=dist([coords.latitude,coords.longitude],prior)/dt;
 }
 ultimaPosT=ahora;
 if(v===null||!Number.isFinite(v))return;
 velocidadSuave=velocidadSuave?velocidadSuave*.7+Math.min(v,20)*.3:Math.min(v,20);
}
// Los avisos van por TIEMPO, no por metros: a 30 km/h cincuenta metros son
// seis segundos y andando son cuarenta y cinco. 9 s para el primer aviso y
// 3 s para el segundo, con suelo (25 y 8 m, para andar) y techo (90 y 30).
function distanciasDeAviso(){
 const v=velocidadSuave||1.2;
 // El tercero es SOLO para la voz, y va mucho antes. Un pitido informa al
 // instante; una frase tarda dos o tres segundos en decirse y para cuando
 // acaba ya estas en el cruce. 25 m a 10 km/h son nueve segundos: no da.
 // 18 segundos de margen, 35 m de suelo y 200 de techo. El suelo estaba en
 // 60 y andando a 4 km/h daba 54 s de antelacion: demasiado. Con 35 son 32 s
 // andando, y de 12 km/h para arriba no cambia nada.
 // LOS TECHOS SE PUSIERON ANDANDO Y RECORTABAN EL TIEMPO EN CUANTO SE CORRE.
 // Estaban en 90, 30, 200 y 12 m, y a partir de 22 km/h empezaban a morder:
 // a 40 km/h el «… ahora» esta escrito para dos segundos y los 12 m lo
 // dejaban en 1,1 s, y bajando en bici a 60 km/h en 0,7 s, encima del cruce.
 // La velocidad ya esta tapada en actualizaVelocidad a 20 m/s, asi que el
 // techo de cada aviso es su tiempo a esos 20 m/s. Por debajo de 22 km/h no
 // cambia ni un metro. Igual que el servicio, que es quien habla dormido.
 // Desde donde EMPIEZA la maniobra (12 m antes del punto), igual que el
 // servicio: ver el comentario de ENTRADA_M en TrackingService.
 // LA ENTRADA TAMBIEN ES TIEMPO, Y LOS SUELOS ERAN DE ANDAR AL REVES. Los
 // doce metros de la entrada son un segundo en coche y DIEZ ANDANDO, y los
 // suelos (35/34/28/20 m) a 1,2 m/s dejaban los cuatro avisos entre 29 y 17
 // segundos, a seis metros unos de otros, con el «ahora» diecisiete segundos
 // antes del giro. Medido el 30 de noviembre de 2026 con la propia ruta del
 // autor eibar-elgeta a 1,2 m/s: primer aviso a 34-35 m, «ahora» a 19-20.
 // El lo dijo asi: «me da que esta marcando demasiado... gira ahora, cuando
 // se olvide sera el primer aviso a esa distancia; que voy andando». La
 // entrada pasa a ser 2,4 s de marcha con tope en los doce de siempre (2,9 m
 // andando, 12 de 18 km/h para arriba) y los suelos bajan a 20/12/8/5: la
 // escalera queda en 20/11/8/6 s andando y de 18 km/h arriba manda el
 // tiempo, no el suelo, asi que no cambia ni un metro. Igual que entrada()
 // en TrackingService, que es quien habla dormido.
 const ent=Math.min(12,v*2.4);
 return [Math.min(180,Math.max(12,ent+v*9)),Math.min(130,Math.max(8,ent+v*6)),
         Math.min(360,Math.max(20,ent+v*18)),
         // El cuarto: donde se dice «… ahora». Dos segundos ANTES del cruce
         // (4-12 m), no encima: con el retraso del GPS y de la voz caia ya
         // dentro o pasado el giro. Igual que avisoYa() del servicio.
         Math.min(Math.min(130,Math.max(8,ent+v*6))-Math.max(3,v*2),Math.min(90,Math.max(5,ent+v*4))),
         // EL QUINTO ES PARA LAS CURVAS, Y ANTES ERAN DIEZ METROS FIJOS.
         // El punto de una curva es donde mas se dobla el track, y se mide
         // con 12 m a cada lado: la ENTRADA cae 12 m antes de ese punto, asi
         // que avisar a 10 m del punto es avisar DENTRO de la curva. Y diez
         // metros no miran la velocidad: en bici cuesta abajo a 60 km/h son
         // seis decimas de segundo. El autor, el 23 de noviembre de 2026:
         // «tiene que avisar con antelacion, cuando estoy entrando o antes
         // de entrar en la curva, no cuando estoy en la mitad; en la mitad
         // ya se yo que tengo que girar, lo veo». Pidio cinco segundos, y
         // dijo con que velocidades va: coche a 35-40 km/h y bici cuesta
         // abajo hasta 60. Son los 12 m de la entrada mas cinco segundos de
         // marcha: 18 m andando, 37 en bici a 18 km/h, 67 a 40 y 95 a 60.
         Math.min(120,Math.max(8,ent+v*5))];
}
// Los pitidos de una tanda se programan todos de golpe para que suenen
// seguidos. Se guardan para poder cortarlos: si no, al poner silencio
// seguian saliendo uno detras de otro aunque ya nadie los quisiera.
let pitidosEnCurso=[];
function pitidos(n,sep){
 if(gpsApagadoPorTi||audioModo==='silencio'||!audio)return;
 const t=audio.currentTime;
 for(let i=0;i<n;i++){
  const o=audio.createOscillator(),g=audio.createGain(),at=t+i*sep;
  o.frequency.value=880;
  g.gain.setValueAtTime(.0001,at);
  g.gain.linearRampToValueAtTime(.13,at+.015);
  g.gain.exponentialRampToValueAtTime(.0001,at+.19);
  o.connect(g);g.connect(audio.destination);o.start(at);o.stop(at+.2);
  pitidosEnCurso.push(o);
  o.onended=()=>{pitidosEnCurso=pitidosEnCurso.filter(x=>x!==o)};
 }
}
// CALLAR AHORA MISMO, no «a partir de ahora». El modo se miraba solo al
// EMPEZAR a hablar o a pitar, asi que al poner silencio la frase que ya
// estaba sonando terminaba de decirse y los pitidos de esa tanda seguian
// saliendo. Con «pitidos» se corta la voz y nada mas; con «silencio», todo.
function callaYa(tambienPitidos){
 try{window.speechSynthesis&&window.speechSynthesis.cancel()}catch(e){}
 if(!tambienPitidos)return;
 for(const o of pitidosEnCurso)try{o.stop()}catch(e){}
 pitidosEnCurso=[];
}
function closestMeters(p,path){let best=Infinity;for(let i=1;i<path.length;i++){const a=path[i-1],b=path[i];const latScale=111195,lonScale=latScale*Math.cos(p[0]*R),ax=(a[1]-p[1])*lonScale,ay=(a[0]-p[0])*latScale,bx=(b[1]-p[1])*lonScale,by=(b[0]-p[0])*latScale,dx=bx-ax,dy=by-ay,t=Math.max(0,Math.min(1,-(ax*dx+ay*dy)/(dx*dx+dy*dy||1)));best=Math.min(best,Math.hypot(ax+t*dx,ay+t*dy))}return best}

// Separar cruces identificados de giros cerrados calculados sobre el trazado.
function resetJunctionView(){
 if(turnMarker){map.removeLayer(turnMarker);turnMarker=null}
 if(typeof limpiaTramoGiro==='function')limpiaTramoGiro();
 $('turnHint').classList.add('hidden');
 $('map').classList.remove('con-giro');
 $('map').style.removeProperty('--turn-alto');
 junctionActive=-1;junctionBlocked=-1;
 if(junctionZoom!==null){
  const original=junctionZoom;junctionZoom=null;
  autoZooming=true;map.setZoom(original,{animate:false});
  setTimeout(()=>{autoZooming=false},300);
 }
}
// En la pagina siempre hay mapa; en las pruebas (require) no.
if(typeof map!=='undefined')map.on('zoomstart',()=>{
 if(!autoZooming&&junctionActive>=0){
  junctionBlocked=junctionActive;
  junctionZoom=null; // Respetar el zoom que el usuario acaba de elegir.
 }
});
// LOS CRUCES DE LA ZONA, de OpenStreetMap. Un fichero para toda Mallabia y no
// uno por ruta, a proposito: asi un GPX que te bajes de Wikiloc y abras en la
// app tiene los mismos avisos de cruce que una ruta de la web. Son 17.515
// cruces, 127 KB -49 KB por el cable-, y se guardan en el movil para cuando no
// haya cobertura, que es cuando mas falta hacen. Lo genera
// scripts/make_cruces.py del repo Rutas-Mallabia.
// APK DE APRENDIZAJE (9 dic 2026): el mapa de cruces es el de la web MAS los caminos de la
// cartografia 1:5000 de la Diputacion de Bizkaia (scripts/btb-cruces.py), y va dentro de la APK
// (data/*.json se sirve desde assets). Si no esta -la pagina abierta fuera de la APK-, el de la web.
const URL_CRUCES='data/cruces-zona-btb.json';
const URL_CRUCES_WEB='https://raw.githubusercontent.com/eltzubi/Rutas-Mallabia/main/data/cruces-zona.json';
let zonaCruces=null,zonaPide=null,crucesPeticion=0,zonaRefrescada=false;
// Las rotondas de cruces-zona.json pegadas al track cargado: [lat,lon,radio].
let rotondasOsm=[];
// Correcciones por ruta (data/avisos-manuales.json, las mismas para la publica y la Pro): la pagina las carga al abrir. Ver aplicaAvisosManuales.
let avisosManuales=null;
// Ramales del mapa oficial del IGN que no estan en OSM: [lat,lon,rumbo]. Solo los carga la Pro (10-aplicacion.js).
let ramalesOficiales=null;
// Se guarda TAL COMO VIENE -en diferencias-, no descifrado: en pares de
// grados sueltos ocupa 338 KB del movil y asi 127, y ahi dentro estan tambien
// tus rutas guardadas, que se quedan sin sitio («No hay espacio para guardar
// la ruta»).
function guardaZona(j){
 try{localStorage.setItem('cruces-zona',JSON.stringify(j))}
 catch(e){/* sin sitio: se vuelve a bajar la proxima vez */}
}
function zonaGuardada(){
 try{
  const t=localStorage.getItem('cruces-zona');if(!t)return null;
  return descifraZona(JSON.parse(t));
 }catch(e){return null}
}
// LAS RAMAS DE CADA CRUCE, que es lo que de verdad decide si hay que avisar.
// Un byte por rama: bits 0-5 el rumbo en pasos de «paso_rama» grados, bit 6
// «esta rama es del mismo camino que la anterior» y bit 7 «ultima rama de
// este cruce». Asi no hay que guardar ni cuentas ni identificadores. Lo
// escribe scripts/make_cruces.py del repo Rutas-Mallabia.
// Devuelve, por cruce, una lista de CAMINOS, y cada camino la lista de
// rumbos con los que sale del cruce: [[84,264],[120,300]] es un cruce donde
// se cruzan dos caminos, cada uno con sus dos sentidos.
function descifraRamas(texto,paso,cuantos){
 if(typeof texto!=='string'||!texto)return null;
 let crudo;
 try{crudo=atob(texto)}catch(e){return null}
 const out=[];let grupos=[];
 for(let i=0;i<crudo.length;i++){
  const b=crudo.charCodeAt(i),rumbo=(b&63)*paso;
  if((b&64)&&grupos.length)grupos[grupos.length-1].push(rumbo);
  else grupos.push([rumbo]);
  if(b&128){out.push(grupos);grupos=[]}
 }
 if(grupos.length)out.push(grupos);
 // Un fichero a medias desplazaria las ramas de sitio y haria decir
 // «izquierda» en el cruce de al lado: mejor sin ramas que con las de otro.
 return out.length===cuantos?out:null;
}
function descifraZona(j){
 const esc=j.escala||100000,d=j.dif;
 if(!Array.isArray(d)||d.length<2||d.length%2)throw new Error('cruces-zona.json no valido');
 // Van en DIFERENCIAS sobre el cruce anterior: en pares de grados sueltos el
 // fichero pesa 338 KB, asi pesa 127 KB.
 const puntos=[];let x=0,y=0;
 for(let i=0;i<d.length;i+=2){
  x+=d[i];y+=d[i+1];
  const lat=x/esc,lon=y/esc;
  if(Number.isFinite(lat)&&Number.isFinite(lon))puntos.push([lat,lon]);
 }
 if(puntos.length<2)throw new Error('cruces-zona.json vacio');
 const ramas=descifraRamas(j.ramas,j.paso_rama||6,puntos.length);
 if(ramas)for(let i=0;i<puntos.length;i++)puntos[i].push(ramas[i]);
 // EL PUNTO LEJANO DE CADA RAMA (17 nov 2026): donde esta la rama a 25 m por
 // su camino, en cienmilesimas de grado respecto al cruce (dos bytes con
 // signo; 0,0 = no se sabe). En el mismo orden que las ramas. Sirve para ver
 // por que rama va DE VERDAD la ruta comparando su forma, no solo el rumbo.
 if(ramas&&typeof j.ramas_lejos==='string'&&j.ramas_lejos){
  try{
   const b=atob(j.ramas_lejos),esc2=esc;let o=0;
   const s8=v=>v>127?v-256:v;
   // Compacto (17 nov 2026): con «ramas_con_forma», un bit por cruce dice si
   // ese cruce trae forma; los que no, ni la llevan en el fichero.
   const bits=typeof j.ramas_con_forma==='string'?atob(j.ramas_con_forma):null;
   for(let n=0;n<puntos.length;n++){
    const p=puntos[n];
    const g=p[2];if(!Array.isArray(g))continue;
    if(bits&&!(bits.charCodeAt(n>>3)&(1<<(n&7))))continue;
    const lejos=[];
    for(const grupo of g)for(let k=0;k<grupo.length;k++){
     const la=s8(b.charCodeAt(o)),lo=s8(b.charCodeAt(o+1));o+=2;
     lejos.push(la||lo?[p[0]+la/esc2,p[1]+lo/esc2]:null);
    }
    p.lejos=lejos;
   }
   if(o!==b.length)for(const p of puntos)delete p.lejos;   // no cuadra: mejor sin ellos
  }catch(e){for(const p of puntos)delete p.lejos}
 }
 // LA CLASE DE CADA RAMA (17 nov 2026): 1 carretera, 2 calle, 0 camino. Un
 // byte por rama, en el mismo orden. Solo sirve para decir «sigue la
 // carretera», «la calle» o «el camino».
 // En «ramas_clase2» van 4 por byte (2 bits cada una).
 const clases=typeof j.ramas_clase2==='string'?j.ramas_clase2:typeof j.ramas_clase==='string'?j.ramas_clase:'';
 if(ramas&&clases){
  try{
   const b=atob(clases),dos=typeof j.ramas_clase2==='string';let o=0;
   const lee=()=>{const v=dos?(b.charCodeAt(o>>2)>>((o&3)*2))&3:b.charCodeAt(o)&3;o++;return v};
   // 0 camino, 1 carretera, 2 calle, 3 sin salida (una entrada).
   for(const p of puntos){const g=p[2];if(!Array.isArray(g))continue;const c=[];for(const grupo of g)for(let k=0;k<grupo.length;k++)c.push(lee());p.clases=c}
   if(dos?((o+3)>>2)!==b.length:o!==b.length)for(const p of puntos)delete p.clases;
  }catch(e){for(const p of puntos)delete p.clases}
 }
 // LAS RAMAS DE SENTIDO PROHIBIDO (18 nov 2026): un bit por rama, en el
 // mismo orden. Por ellas se iria a contramano: la otra calzada de un doble
 // carril, una rotonda al reves. No son una alternativa para nadie.
 if(ramas&&typeof j.ramas_prohibidas==='string'&&j.ramas_prohibidas){
  try{
   const b=atob(j.ramas_prohibidas);let o=0;
   for(const p of puntos){const g=p[2];if(!Array.isArray(g))continue;const c=[];for(const grupo of g)for(let k=0;k<grupo.length;k++){c.push(!!(b.charCodeAt(o>>3)&(1<<(o&7))));o++}p.prohibidas=c}
   if(((o+7)>>3)!==b.length)for(const p of puntos)delete p.prohibidas;
  }catch(e){for(const p of puntos)delete p.prohibidas}
 }
 // CRUCES DE CARRETERA CON UN RAMAL MENOR (16 nov 2026): un bit por cruce,
 // en el mismo orden. Va como propiedad del cruce, no como elemento, para no
 // mover las ramas de sitio. Un fichero sin el campo: todo sigue como antes.
 if(typeof j.cruces_carretera==='string'&&j.cruces_carretera){
  try{const b=atob(j.cruces_carretera);for(let i=0;i<puntos.length;i++)if(b.charCodeAt(i>>3)&(1<<(i&7)))puntos[i].carretera=true}catch(e){}
 }
 // Y LOS CRUCES DE ENLACE DE AUTOVIA (21 dic 2026, «cruces_autovia», make_cruces.py --autovias): los que no tienen
 // ningun camino de la web encima, porque esos caminos dejan fuera las autopistas y sus ramales. Solo los usa
 // horquillaDeAutovia. Un fichero sin el campo: todo sigue como antes.
 if(typeof j.cruces_autovia==='string'&&j.cruces_autovia){
  try{const b=atob(j.cruces_autovia);for(let i=0;i<puntos.length;i++)if(b.charCodeAt(i>>3)&(1<<(i&7)))puntos[i].autovia=true}catch(e){}
 }
 // Las rotondas: centro en diferencias, como los cruces, y el radio en metros.
 // Un fichero viejo no las trae y todo sigue como antes.
 const rotondas=[];let sal=null;
 if(Array.isArray(j.rotondas)&&j.rotondas.length%3===0){
  let rx=0,ry=0;
  // Y SUS SALIDAS (desde el 16 nov 2026), en el mismo orden: el sentido de
  // giro y los rumbos, desde el centro, de los nodos por los que se sale. Van
  // como cuarto elemento; sin ellas la rotonda se avisa como antes, sin numero.
  sal=Array.isArray(j.rotondas_salidas)&&j.rotondas_salidas.length*3===j.rotondas.length?j.rotondas_salidas:null;
  for(let i=0;i<j.rotondas.length;i+=3){
   rx+=j.rotondas[i];ry+=j.rotondas[i+1];
   const r=j.rotondas[i+2];
   if(!(Number.isFinite(rx)&&Number.isFinite(ry)&&r>0&&r<=60))continue;
   const rot=[rx/esc,ry/esc,r];
   const s=sal&&sal[i/3];
   if(Array.isArray(s)&&s.length>1&&(s[0]===1||s[0]===-1))rot.push({sentido:s[0],salidas:s.slice(1).filter(Number.isFinite)});
   rotondas.push(rot);
  }
 }
 return {bbox:Array.isArray(j.bbox)?j.bbox:null,fecha:j.fecha_osm||'',puntos,ramas:!!ramas,rotondas,salidas:!!sal,carreteras:typeof j.cruces_carretera==='string'?j.cruces_carretera:''};
}
function bajaZona(){
 const baja=url=>fetch(url,{cache:'default'})
  .then(r=>{if(!r.ok)throw new Error('HTTP '+r.status);return r.json()})
  .then(j=>{const z=descifraZona(j);guardaZona(j);return z});
 return baja(URL_CRUCES).catch(()=>baja(URL_CRUCES_WEB));
}
function cargaZonaCruces(){
 if(zonaCruces){
  // Los guardados valen desde el primer segundo y sin cobertura. Se refrescan
  // una vez por sesion, de fondo, por si se han vuelto a bajar de OSM.
  if(!zonaRefrescada){
   zonaRefrescada=true;
   bajaZona().then(z=>{
    // Tambien por la FECHA y por las ramas: el dia que el fichero paso a
    // llevar los rumbos de las ramas, un movil con la copia vieja guardada
    // se habria quedado sin ellas para siempre si solo se mirara cuantos
    // cruces hay, porque pueden coincidir.
    const cambia=zonaCruces&&(z.puntos.length!==zonaCruces.puntos.length
      ||z.fecha!==zonaCruces.fecha||!!z.ramas!==!!zonaCruces.ramas
      ||(z.rotondas||[]).length!==(zonaCruces.rotondas||[]).length
      ||!!z.salidas!==!!zonaCruces.salidas
      // Y las rotondas en si: se recuentan sus bocas sin que cambie su numero.
      ||JSON.stringify(z.rotondas)!==JSON.stringify(zonaCruces.rotondas)
      ||z.carreteras!==zonaCruces.carreteras);
    if(cambia){zonaCruces=z;aplicaCruces()}
   }).catch(()=>{});
  }
  return Promise.resolve(zonaCruces);
 }
 if(zonaPide)return zonaPide;
 const g=zonaGuardada();
 if(g){zonaCruces=g;return cargaZonaCruces()}
 zonaPide=bajaZona().then(z=>{zonaCruces=z;zonaRefrescada=true;return z})
  .catch(e=>{
   console.warn('Cruces de la zona no disponibles',e);zonaPide=null;
   // ANTES SE CALLABA (2 dic 2026): sin cobertura y sin copia guardada, la
   // ruta se quedaba solo con las curvas del trazado -ni rotondas ni cruces-
   // y el autor veia desaparecer una rotonda sin saber por que.
   try{notice('Sin datos de cruces: solo se avisará de curvas, no de rotondas ni de cruces')}catch(e2){}
   return null;
  });
 return zonaPide;
}
// LOS CRUCES DE TODA EUSKADI, EN CUADRADOS (22 nov 2026). El autor hizo una
// ruta en Gorbeia, fuera de la zona de Mallabia, y no oyo ni un cruce: alli
// solo se sabia de las curvas del trazado. «¿Puedes bajarte de toda Euskadi?».
// Rutas-Mallabia/data/cruces/ trae un fichero por cuadrado de 0,1 grados (lo
// escribe scripts/make_cruces_euskadi.py) con el mismo formato que
// cruces-zona.json, y un indice. Cuando la ruta se sale de la zona se bajan
// solo los cuadrados que toca y se guardan en la cache del navegador (no en
// localStorage, que es pequeño y lo comparten las rutas guardadas), asi que
// la segunda vez valen sin cobertura.
const URL_TESELAS='https://raw.githubusercontent.com/eltzubi/Rutas-Mallabia/main/data/cruces/';
const TESELA_PASO=0.1,TESELA_MARGEN=0.002,CACHE_TESELAS='cruces-teselas';
const teselasCargadas=new Map();
let indiceTeselas=null;
function teselasDeRuta(pts){
 const s=new Set();
 for(const p of pts)for(const dla of [-TESELA_MARGEN,TESELA_MARGEN])for(const dlo of [-TESELA_MARGEN,TESELA_MARGEN])
  s.add(Math.floor((p[0]+dla)/TESELA_PASO+1e-9)+'_'+Math.floor((p[1]+dlo)/TESELA_PASO+1e-9));
 return [...s];
}
function fueraDeZona(pts,b){
 if(!Array.isArray(b))return false;
 const m=TESELA_MARGEN;
 return pts.some(p=>p[0]<b[0]+m||p[0]>b[2]-m||p[1]<b[1]+m||p[1]>b[3]-m);
}
async function cacheTeselas(){
 try{return typeof caches!=='undefined'?await caches.open(CACHE_TESELAS):null}catch(e){return null}
}
// El indice, de la red primero (es pequeño y trae la fecha); sin cobertura,
// la copia guardada.
async function cargaIndiceTeselas(){
 if(indiceTeselas)return indiceTeselas;
 const cache=await cacheTeselas(),url=URL_TESELAS+'indice.json';
 try{
  const r=await fetch(url,{cache:'no-store'});
  if(r.ok){if(cache)try{await cache.put(url,r.clone())}catch(e){}indiceTeselas=await r.json();return indiceTeselas}
 }catch(e){}
 try{const r=cache&&await cache.match(url);if(r){indiceTeselas=await r.json();return indiceTeselas}}catch(e){}
 return null;
}
// Un cuadrado: primero el guardado de esa fecha; si no, la red; si no hay
// red, cualquier copia guardada aunque sea de otra fecha. null = no existe,
// undefined = no se ha podido saber.
async function leeTesela(k,fecha){
 const cache=await cacheTeselas(),base=URL_TESELAS+'t_'+k+'.json',url=fecha?base+'?f='+encodeURIComponent(fecha):base;
 try{const r=cache&&await cache.match(url);if(r)return await r.json()}catch(e){}
 try{
  const r=await fetch(url,{cache:'no-store'});
  if(r.ok){if(cache)try{await cache.put(url,r.clone())}catch(e){}return await r.json()}
  if(r.status===404)return null;
 }catch(e){}
 try{const r=cache&&await cache.match(base,{ignoreSearch:true});if(r)return await r.json()}catch(e){}
 return undefined;
}
async function cargaTeselas(pts){
 const ind=await cargaIndiceTeselas();
 const existe=ind&&Array.isArray(ind.teselas)?new Set(ind.teselas.map(t=>t[0]+'_'+t[1])):null;
 const fecha=ind&&ind.fecha_osm||'';
 const zonas=[];let faltan=0,fuera=0;
 for(const k of teselasDeRuta(pts)){
  // UN CUADRADO QUE NO EXISTE NO ES UN FALLO DE RED: es que ahi no llega el
  // mapa de cruces. Antes se saltaba en silencio y el ultimo mensaje que
  // quedaba en pantalla era «buscando los cruces de Euskadi…», que no vuelve
  // nunca. Quien se baje la APK y ande fuera de Euskadi se creeria que le
  // vamos a avisar de los cruces. Se cuenta aparte y se dice.
  if(existe&&!existe.has(k)){fuera++;continue}
  if(teselasCargadas.has(k+'@'+fecha)){zonas.push(teselasCargadas.get(k+'@'+fecha));continue}
  const j=await leeTesela(k,fecha);
  if(!j){if(j===undefined)faltan++;continue}
  try{const z=descifraZona(j);teselasCargadas.set(k+'@'+fecha,z);zonas.push(z)}catch(e){faltan++}
 }
 return {zonas,faltan,fuera};
}
// LO QUE SE DICE CUANDO EL MAPA DE CRUCES NO LLEGA. Aparte para poder
// probarlo: «fuera» son cuadrados que no existen -ahi no hay datos-, «faltan»
// son cuadrados que existen y no se han podido bajar -eso si es cobertura-, y
// «hay» es cuantos cruces han quedado pegados a la ruta.
function avisoDeCruces(fuera,faltan,hay){
 if(fuera&&!hay)return 'Aqu\u00ed no hay datos de cruces \u00b7 te avisar\u00e9 si te sales de la ruta, pero no de los cruces';
 if(fuera)return 'Parte de esta ruta se sale del mapa de cruces \u00b7 ah\u00ed no habr\u00e1 avisos de cruce';
 if(faltan)return 'Sin cobertura \u00b7 faltan datos de cruces de parte de esta ruta';
 return '';
}
// Junta zonas sin repetir cruces ni rotondas (los cuadrados cubren tambien
// la zona de Mallabia).
function juntaZonas(lista){
 const puntos=[],rotondas=[],vistos=new Set(),vistas=new Set();
 for(const z of lista){
  if(!z)continue;
  for(const c of z.puntos||[]){const k=c[0]+','+c[1];if(!vistos.has(k)){vistos.add(k);puntos.push(c)}}
  for(const c of z.rotondas||[]){const k=c[0]+','+c[1];if(!vistas.has(k)){vistas.add(k);rotondas.push(c)}}
 }
 return {puntos,rotondas,bbox:null};
}
// Se queda con los cruces pegados al track que lleves cargado y rehace los
// avisos. Si el track esta fuera de Mallabia no hay cruces y se dice: mejor
// eso que avisar de curvas haciendolas pasar por cruces.
function aplicaCruces(){
 const pet=++crucesPeticion;
 if(routePoints.length<3){crucesOsm=[];return}
 cargaZonaCruces().then(z=>{
  if(!z||pet!==crucesPeticion||routePoints.length<3)return;
  aplicaZona(z,pet,true);
  // Fuera de la zona de Mallabia, los cuadrados de Euskadi que toque la ruta.
  if(fueraDeZona(routePoints,z.bbox)){
   const pts=routePoints;
   cargaTeselas(pts).then(({zonas,faltan,fuera})=>{
    if(pet!==crucesPeticion||routePoints!==pts)return;
    if(zonas.length)aplicaZona(juntaZonas([z,...zonas]),pet,false);
    const aviso=avisoDeCruces(fuera,faltan,crucesOsm.length);
    if(aviso)notice(aviso);
   }).catch(e=>console.warn('Cruces de Euskadi no disponibles',e));
  }
 });
}
// Aplica una zona de cruces al track cargado. La primera vez (con la zona de
// Mallabia) avisa si la ruta queda fuera; con los cuadrados ya no hace falta.
function aplicaZona(z,pet,primera){
  if(!z||pet!==crucesPeticion||routePoints.length<3)return;
  const CEL=0.0006,celdas=new Set();
  for(const p of routePoints)celdas.add(Math.floor(p[0]/CEL)+'/'+Math.floor(p[1]/CEL));
  // Filtro por celda -unos 50 m-, no por distancia: aqui solo hay que
  // descartar los 17.000 que estan lejos. La distancia exacta la mira
  // computeJunctions, que es quien decide.
  const cerca=[];
  for(const c of z.puntos){
   const k0=Math.floor(c[0]/CEL),k1=Math.floor(c[1]/CEL);
   let toca=false;
   for(let a=-1;a<=1&&!toca;a++)for(let b=-1;b<=1;b++)
    if(celdas.has((k0+a)+'/'+(k1+b))){toca=true;break}
   if(toca)cerca.push(c);
  }
  crucesOsm=cerca;
  rotondasOsm=(z.rotondas||[]).filter(c=>{
   const k0=Math.floor(c[0]/CEL),k1=Math.floor(c[1]/CEL);
   for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)if(celdas.has((k0+a)+'/'+(k1+b)))return true;
   return false;
  });
  try{syncNativeRoute()}catch(e){console.warn('Ruta no enviada',e)}
  computeJunctions();
  if(!cerca.length&&primera){
   const p=routePoints[Math.floor(routePoints.length/2)],b=z.bbox;
   if(b&&(p[0]<b[0]||p[0]>b[2]||p[1]<b[1]||p[1]>b[3]))
    notice('Ruta fuera de la zona de Mallabia · buscando los cruces de Euskadi…');
  }
}
// Los giros van SIEMPRE detras de los puntos, nunca antes. Los indices de un
// giro son posiciones dentro de la ruta que tenga el servicio: si se mandan
// giros del trazado fino cuando el servicio aun tiene el general, apuntan a
// otro sitio. Por eso esto esta aparte y lo llama tambien syncNativeRoute,
// justo despues de escribir los puntos.
// LOS RAMALES QUE TE PUEDEN ENGAÑAR (23 nov 2026). Lo pidio el autor para la
// pantalla del cruce: «mas que nada para ver que no me equivoco en el cruce,
// por si hay un ramal; lo justo para ver cuantos ramales hay».
// De las ramas del nodo se quitan las DOS QUE SON TUYAS -por donde llegas y
// por donde sales- y queda lo que de verdad puede confundir. Si no queda
// ninguna, el cruce no tiene perdida y no hace falta dibujar nada.
// Los rumbos van en grados enteros: son tres o cuatro numeros por cruce.
const RAMAL_TUYO=35;     // a menos de esto, esa rama es por la que vas
function ramalesQueConfunden(j,pts){
 const n=j&&j.nodo,grupos=Array.isArray(n)?n[2]:null;
 if(!Array.isArray(grupos)||!Array.isArray(pts)||!Number.isFinite(j.i))return [];
 if(typeof bearingBetween!=='function')return [];
 const todas=[];
 for(const g of grupos)for(const r of g)if(Number.isFinite(r))todas.push((r+360)%360);
 if(todas.length<3)return [];
 const k=Math.max(1,Math.min(pts.length-2,j.i));
 const antes=pts[Math.max(0,k-6)],aqui=pts[k],despues=pts[Math.min(pts.length-1,k+6)];
 const llega=(bearingBetween(antes,aqui)+180)%360,sale=bearingBetween(aqui,despues);
 const dif=(a,b)=>{const d=Math.abs(a-b)%360;return d>180?360-d:d};
 const mias=[];
 for(const mio of [llega,sale]){
  let mejor=null;
  for(const r of todas)if(!mias.includes(r)&&(mejor===null||dif(r,mio)<dif(mejor,mio)))mejor=r;
  if(mejor!==null&&dif(mejor,mio)<=RAMAL_TUYO)mias.push(mejor);
 }
 // RELATIVOS A POR DONDE LLEGAS, no al norte: 0 es seguir de frente, los
 // negativos quedan a tu izquierda y los positivos a tu derecha. Asi la
 // pantalla del cruce se dibuja siempre con tu marcha hacia arriba, que es
 // como se lee de un vistazo yendo en bici, y vale igual en la ida y en la
 // vuelta sin darle la vuelta a nada.
 const frente=(llega+180)%360;
 const rel=r=>{let d=(r-frente)%360;if(d>180)d-=360;if(d<-180)d+=360;return Math.round(d)};
 return todas.filter(r=>!mias.includes(r)).map(rel);
}
// UNA CURVA SOLA es la que no tiene ningun cruce del mapa a CURVA_SOLA_M. Los 60 m estan medidos en las 86 rutas con
// auditoria-avisos.cjs --cruces: mirando solo si el aviso traia nodo, 19 cruces donde se cambia de camino se quedaban
// mudos (se avisaban como «curva»); con 25 m, tres; con 40, uno; con 60, ninguno.
const CURVA_SOLA_M=60;
function esCurvaSola(j){
 if(j.cruce||j.nodo||j.retorno||j.manual||j.hito||!j.point)return false;
 // Sin cruces cargados no se sabe si hay uno al lado: entonces se avisa como siempre.
 if(!crucesOsm.length)return false;
 return !crucesOsm.some(n=>(!Array.isArray(n[2])||n[2].reduce((s,g)=>s+(Array.isArray(g)?g.length:1),0)>=3)&&dist(j.point,n)<=CURVA_SOLA_M);
}
function enviaGirosNativos(){
 if(!window.TrabakutikAndroid?.setJunctions)return;
 try{
  // «t»: 0 curva de herradura, 1 cruce, 2 cruce en el que hay que seguir por
  // un lado sin apenas girar -«sigue por la derecha»-. Un APK viejo no
  // conoce el 2 y lo trata como cruce, que es lo que era antes: se pierde el
  // matiz, no el aviso.
  // Una herradura lleva ahora su LADO en «dir» y «h»:1 para que el servicio
  // diga «curva de herradura a la derecha» en vez de «da la vuelta». Un APK
  // que no conozca «h» la cantara como «cruce a la derecha» o «curva cerrada
  // a la derecha»: el lado bueno, que es lo que importa.
  const aNativo=lista=>JSON.stringify(lista.map(j=>{
   const herradura=j.direction==='vuelta'&&!j.retorno,lado=herradura?j.hacia:j.direction;
   const o={i:j.i,dir:lado==='izquierda'?-1:lado==='derecha'?1:0,t:j.cruce?(j.mantente?2:1):0};
   if(herradura)o.h=1;
   if(j.curvaNueva)o.cn=1;
   // «cs»: CURVA SOLA (27 dic 2026). La Pro solo la dice si se llega demasiado rapido. La APK publica no la mira.
   if(o.dir&&esCurvaSola(j))o.cs=1;
   if(j.deFrente)o.df=1;
   // «sg»: SIGUE LA MISMA VIA, que tuerce en un cruce (17 nov 2026): «sigue
   // la carretera a la izquierda». sg=1 carretera, 2 calle, 3 camino. Una APK
   // anterior lo ignora y dice «cruce a la izquierda», el lado bueno.
   if(j.sigue&&!herradura)o.sg=j.via===1?1:j.via===2?2:3;
   // «nr»: horquilla en la que la tuya NO es la mas recta: «sigue por la
   // izquierda», sin «recto» (18 nov 2026). Una APK anterior dice «sigue
   // recto por la izquierda», el lado bueno.
   if(j.mantente&&j.noRecto)o.nr=1;
   if(j.mantente&&j.matizRamal)o.mr=j.matizRamal;
   // Rotonda: «sal a la derecha» en la APK que lo sepa decir; la anterior
   // ignora «ro» y dice «cruce a la derecha», que es el mismo lado.
   if(j.rotonda)o.ro=1;
   if(j.rotonda&&Array.isArray(j.anillo))o.ra=j.anillo;
   // El numero de la salida, en «rs» (16 nov 2026). Una APK anterior lo
   // ignora y dice «sal a la derecha/izquierda», el lado bueno.
   if(j.rotonda&&j.salida)o.rs=j.salida;
   if(j.rotonda&&j.recto)o.rr=1;
   // «ga»: los GRADOS que giras de verdad en la rotonda, para dibujar el
   // anillo con tu salida en su sitio. Sin esto la pantalla daba por buenos
   // 90 grados y pintaba un giro corriente. Una APK anterior lo ignora.
   if(j.rotonda&&Number.isFinite(j.angle))o.ga=Math.round(Math.abs(j.angle));
   if(j.rotonda&&Array.isArray(j.bocas)&&j.bocas.length&&j.bocas.length<=8)o.rb=j.bocas;
   if(j.hito)o.ht=j.hito;
   if(j.frase)o.fr=j.frase;
   if(j.ramales){
    o.br=j.ramales.map(p=>p.slice(0,2).map(v=>Number(v.toFixed(6))));
    if(Array.isArray(j.ramales.entrada))o.be=j.ramales.entrada.slice(0,2);
   }
   // «rb»: los rumbos de los ramales que NO son el tuyo, para la pantalla del
   // cruce. Si no hay ninguno, no se manda: el cruce no tiene perdida.
   const confunden=ramalesQueConfunden(j,typeof routePoints==='undefined'?null:routePoints);
   if(confunden.length&&!o.rb)o.rb=confunden;
   return o;
  }));
  // Una rotonda que se cruza RECTO solo se avisa con su numero de salida, y
  // una APK anterior no lo sabe decir: con «ro» y sin lado diria «da la
  // vuelta». A esas no se les mandan.
  let v='';try{v=window.TrabakutikAndroid.getAppVersion?window.TrabakutikAndroid.getAppVersion():''}catch(e){}
  const sabeSalidas=typeof versionMayor==='function'&&versionMayor(v,APK_SIN_SALIDAS);
  const sabeDeFrente=typeof versionMayor==='function'&&versionMayor(v,'4.9.70');
  const aNativoFiltrado=lista=>aNativo(lista.filter(j=>(!j.deFrente||sabeDeFrente)&&!(j.rotonda&&j.recto&&!sabeSalidas)));
  window.TrabakutikAndroid.setJunctions(aNativoFiltrado(junctions));
  // Los del sentido inverso, ya con su lado: el servicio los usa tal cual
  // yendo al reves. Una APK que no los sepa leer sigue cambiando el lado.
  if(window.TrabakutikAndroid.setJunctionsReves&&Array.isArray(junctionsReves))window.TrabakutikAndroid.setJunctionsReves(aNativoFiltrado(junctionsReves));
 }catch(e){console.warn('Avisos de giro nativos no disponibles',e)}
}
// EL AVISO DE UN CRUCE SALE DE LAS RAMAS DEL CRUCE, NO DE LA FORMA DEL TRACK.
// Lo pidio el autor con estas palabras: «si se continua por el mismo camino
// no hay perdida, solo si hay que dejarlo para tomar otro; o una curva
// cerrada tambien se avisa».
//
// Por que hizo falta. Se salio de galdaramiño en el km 2,45, en la salida de
// la BI-633 encima de Osma: el ramal arranca casi recto y la que se va hacia
// un lado es la CARRETERA, asi que el track se dobla 8, 14 y 19 grados
// -medido en ventanas de 12, 20, 40 y 60 m- y el navegador, que decidia por
// el angulo del track, se callaba. No hay umbral que arregle eso: bajarlo a
// 25 grados sube los avisos un 76% y ESE cruce sigue mudo. Lo que falta no
// es sensibilidad, es saber que ahi se cambia de camino.
//
// Con las ramas la cuenta sale sola. En ese nodo hay dos caminos: la BI-633
// (84 y 264 grados) y el ramal (120 y 300). Llegas con rumbo 263, o sea por
// la rama de 84; la ruta coge la de 300, que es del OTRO camino -> aviso, y
// a la derecha, que es por donde se va respecto a la BI-633.
//
// Cuando se calla: cuando la rama que coges es del mismo camino por el que
// llegas (sigues por donde ibas, no hay perdida), y cuando te desvias menos
// de CRUCE_RECTO grados y ninguna otra rama va mas recta que la tuya -ahi
// vas recto de verdad y tampoco hay nada que elegir-.
//
// Medido sobre las 72 rutas y 1.600 km: 2.601 avisos, uno cada 615 m, frente
// a los 1.952 de antes -uno cada 820-. La ruta con mas es hirutxikiak, con
// 88; el servicio de Android admite hasta 2000 por ruta (GIROS_MAX).
const CRUCE_RECTO=25;
// Ventana con la que se comprueba el lado de un cruce en el propio cruce.
var LADO_VENTANA=20;
function difRumbo(a,b){let d=(a-b)%360;if(d>=180)d-=360;if(d<-180)d+=360;return d}
// LA DISTANCIA DE UN PUNTO A UN TROZO DE RUTA, en metros (proyeccion local).
function distARuta(q,linea){
 if(!q||!linea||linea.length<2)return Infinity;
 const kx=111195*Math.cos(q[0]*R),ky=111195;let m=Infinity;
 for(let k=1;k<linea.length;k++){
  const a=linea[k-1],b=linea[k],ax=(a[1]-q[1])*kx,ay=(a[0]-q[0])*ky,dx=(b[1]-a[1])*kx,dy=(b[0]-a[0])*ky,nn=dx*dx+dy*dy;
  const t=nn?Math.max(0,Math.min(1,-(ax*dx+ay*dy)/nn)):0;m=Math.min(m,Math.hypot(ax+t*dx,ay+t*dy));
 }
 return m;
}
// La rama cuyo punto a 25 m queda pegado al trozo de ruta, si esta claro.
var CURVA_CALLE=100,GIRO_CALLE_M=100,GEO_PEGADA=12,GEO_MARGEN=6,GEO_DE_FRENTE=10,FRENTE_M=40,GEO_HORQUILLA=40,CRUCE_GIRO_CALLE=45;
// Con «punto» (la ruta a 25 m del cruce, donde se mide cada rama) se compara
// con ese punto y no con todo el trozo: una curva de despues del cruce podia
// pasar cerca de la otra rama y dejarlo en duda (revision con GPT).
function eligePorForma(lista,linea,punto){
 const prueba=medida=>{
  let mejor=null,dm=Infinity,segunda=Infinity;
  for(const x of lista){const d=medida(x);if(d<dm){segunda=dm;dm=d;mejor=x}else if(d<segunda)segunda=d}
  return mejor&&dm<=GEO_PEGADA&&segunda-dm>=GEO_MARGEN?mejor:null;
 };
 if(!punto)return prueba(x=>distARuta(x.lejos,linea));
 // Con el punto de la ruta a 25 m. Se probo, si no quedaba claro, a mirar los
 // primeros 40 m de ruta: en las marañas de cruces (Zaldibar, exigente 8,19)
 // esos 40 m pasan junto a otras ramas y salian lados al reves; medido, el
 // juez del trazado bajaba de 220 a 214. Si no esta claro, se decide como antes.
 return prueba(x=>dist(x.lejos,punto));
}
// EL CRUCE VISTO POR LA CALLE (17 nov 2026). Con las ramas agrupadas por
// CALLE (referencia o nombre de OSM; sin nombre, la via y su continuacion en
// linea) y el punto a 25 m de cada rama sacado de la geometria real de OSM:
// - la rama de llegada y la de salida se reconocen por su forma (el punto a
//   25 m pegado a la ruta antes y despues del cruce), solo si esta claro;
// - si llegas y sales por la MISMA calle no hay aviso, salvo que otra rama vaya
//   claramente mas recta que la tuya (GEO_DE_FRENTE grados): entonces la calle
//   tuerce y de frente sigue otra, y SI hay que avisar (los giros de recyde
//   4,49, 12,92 y 14,79, confirmados por el autor, son eso);
// - si cambias de calle, se decide como siempre pero con los rumbos medidos en
//   el cruce (de un punto lejano a otro), no en la curva.
// Devuelve undefined si la forma no lo deja claro: entonces, como siempre.
// Misma comprobación que ConfirmaRamal.java para la guía en navegador.
class ConfirmaRamalWeb{
 reinicia(){this.cruce=null;this.ancla=null;this.anterior=this.lecturas=this.confirmado=0}
 muestra(cerca,dir,lat,lon,precision,ahora){
  if(dir!==this.sentido||ahora<=this.tiempo||ahora-this.tiempo>5000||ahora-this.inicio>45000)this.reinicia();
  this.sentido=dir;this.tiempo=ahora;
  if(!Number.isFinite(precision)||precision<=0||precision>20){
   this.ancla=null;this.anterior=this.lecturas=this.confirmado=0;return 0;
  }
  if(!this.cruce){this.cruce=cerca;this.inicio=ahora}
  if(!this.cruce)return 0;
  const datos=this.cruce.ramales,origen=datos[0],escala=111195*Math.cos(origen[0]*Math.PI/180);
  const x=(lon-origen[1])*escala,y=(lat-origen[0])*111195,radio=Math.hypot(x,y);
  if(radio>38){this.reinicia();return 0}
  if(radio<9||!this.ancla){
   this.ancla=[x,y];this.anterior=this.lecturas=this.confirmado=0;return 0;
  }
  const dx=x-this.ancla[0],dy=y-this.ancla[1],avance=Math.hypot(dx,dy);
  if(avance<Math.max(5,precision))return this.confirmado;
  this.ancla=[x,y];
  let mejor=Infinity,segundo=Infinity,producto=0,rama=-1;
  for(let i=1;i<datos.length;i++){
   const rx=(datos[i][1]-origen[1])*escala,ry=(datos[i][0]-origen[0])*111195,largo=Math.hypot(rx,ry);
   if(largo<8)continue;
   const u=Math.max(0,Math.min(1,(x*rx+y*ry)/(largo*largo))),error=Math.hypot(x-u*rx,y-u*ry);
   if(error<mejor){segundo=mejor;mejor=error;rama=i;producto=(dx*rx+dy*ry)/(avance*largo)}
   else if(error<segundo)segundo=error;
  }
  const evidencia=segundo-mejor>precision+3&&mejor<=precision&&producto>=.82&&x*dx+y*dy>0?(rama===1?1:-rama):0;
  this.lecturas=evidencia===this.anterior?this.lecturas+1:1;
  this.anterior=evidencia;
  if(this.lecturas>=2)this.confirmado=evidencia;
  return this.confirmado;
 }
}
const confirmaRamalWeb=new ConfirmaRamalWeb();
let hitosDeAviso=[];
function aplicaHitosDeAviso(lista){
 for(const hito of hitosDeAviso){
  // Un hito acompaña un giro inequívoco. En un lazo con dos giros en el
  // mismo lugar no sabemos a cuál iba dirigido el punto manual.
  const cerca=lista.filter(g=>dist(g.point,hito.p)<=12);
  if(cerca.length===1&&!cerca[0].hito)cerca[0].hito=hito.texto;
 }
}
function compruebaRamalWeb(p,precision,progreso,ts){
 const candidatos=sentidoRuta>0?junctions:junctionsReves;
 let cerca=null,distancia=21;
 if(!alerted&&!progreso.ambiguous&&progreso.distance<=12)for(const c of candidatos||[]){
  if(!c.ramales)continue;
  const quedan=(c.along-progreso.along)*sentidoRuta;
  if(quedan>=0&&quedan<distancia){distancia=quedan;cerca=c}
 }
 return confirmaRamalWeb.muestra(cerca,sentidoRuta,p[0],p[1],precision,ts);
}
function ramalesParaConfirmar(cruce,ruta){
 if(!ruta||!cruce.lejos||cruce.lejos.length<3)return null;
 const ramas=cruce.lejos.map((lejos,i)=>({lejos,i})).filter(x=>x.lejos);
 const entrada=eligePorForma(ramas,ruta.antes,ruta.a25);if(!entrada)return null;
 const salidas=ramas.filter(x=>x!==entrada&&!cruce.prohibidas?.[x.i]&&cruce.clases?.[x.i]!==3);
 const salida=eligePorForma(salidas,ruta.despues,ruta.d25);
 if(!salida||salidas.length<2)return null;
 const resultado=[[cruce[0],cruce[1]],salida.lejos,...salidas.filter(x=>x!==salida).map(x=>x.lejos)];
 // Metadato privado del observador; no cambia el array enviado al servicio.
 Object.defineProperty(resultado,'entrada',{value:entrada.lejos.slice(0,2)});
 return resultado;
}
function decideCrucePorCalle(cruce,ramas,ruta){
 if(!ruta||!Array.isArray(cruce.lejos)||cruce.lejos.length!==ramas.length)return undefined;
 ramas.forEach((x,k)=>{x.lejos=cruce.lejos[k];x.clase=Array.isArray(cruce.clases)?cruce.clases[k]:0;x.prohibida=Array.isArray(cruce.prohibidas)&&!!cruce.prohibidas[k]});
 // Una rama por la que se iria a contramano, o una entrada sin salida, no es
 // una alternativa: no cuenta para «de frente», ni como la otra de una
 // horquilla, ni como «la mas recta». El autor, en un doble carril de la
 // BI-633: «es una recta, no hace falta indicar».
 const otraValida=x=>!x.prohibida&&x.clase!==3;
 if(ramas.some(x=>!x.lejos))return undefined;
 const nodo=[cruce[0],cruce[1]],rumboDe=x=>bearingBetween(nodo,x.lejos);
 // En un enlace con calzadas de un solo sentido, los rumbos del nodo
 // pueden apuntar al otro carril. Comprueba la continuidad a 25 m y
 // silencia solo si hay una salida legal clara y ninguna vecina compite.
 if(ruta.a25&&ruta.d25&&ramas.filter(x=>x.prohibida).length>=2){
  const entrada=bearingBetween(ruta.a25,nodo),salida=bearingBetween(nodo,ruta.d25);
  if(Math.abs(difRumbo(salida,entrada))<CRUCE_RECTO){
   const legales=ramas.filter(x=>!x.prohibida&&Math.abs(difRumbo(rumboDe(x),entrada))<90);
   const continua=eligePorForma(legales,ruta.despues,ruta.d25);
   if(continua&&Math.abs(difRumbo(rumboDe(continua),entrada))<CRUCE_RECTO
      &&legales.every(x=>x===continua||Math.abs(difRumbo(rumboDe(x),salida))>=GEO_HORQUILLA))return null;
  }else{
   const giro=difRumbo(salida,entrada);
   const ramal=eligePorForma(ramas.filter(x=>!x.prohibida),ruta.despues,ruta.d25);
   // Si la llegada es dudosa pero la salida coincide con un giro claro
   // del track, el rumbo de los primeros metros del ramal puede engañar.
   // El giro de verdad es el del TRAZADO: con el nodo a 10 m de la ruta -la otra
   // calzada- empalmarlo mete un quiebro falso (47 grados con el trazado recto;
   // la marca del autor del 1 dic, 20:03, km 16,13 al reves). Medido sobre las 76
   // rutas: solo cambian 2 avisos de 9.233.
   const pa=ruta.antes[ruta.antes.length-2],pd=ruta.despues[1];
   const giroTrazado=pa&&pd?difRumbo(bearingBetween(pd,ruta.d25),bearingBetween(ruta.a25,pa)):giro;
   if(ramal&&Math.abs(giro)>=CRUCE_GIRO_CALLE&&Math.abs(giroTrazado)>=CRUCE_RECTO&&Math.abs(difRumbo(rumboDe(ramal),salida))<CRUCE_RECTO
      &&!eligePorForma(ramas,ruta.antes,ruta.a25))
    return {grados:Math.round(Math.abs(giro)),lado:giro<0?'izquierda':'derecha',mantente:false,porCalle:true};
  }
 }
 const a=eligePorForma(ramas,ruta.antes,ruta.a25);if(!a)return undefined;
 const salidas=ramas.filter(x=>x!==a);
 let m=eligePorForma(salidas,ruta.despues,ruta.d25);
 // Si el GPX se desplaza unos metros, dos carreteras casi paralelas pueden
 // perder el margen de 6 m aunque la llegada identifique su rama sin dudas.
 // Solo recuperamos esa salida si compensar el desplazamiento de la entrada
 // confirma la misma rama que ya era la mas cercana, y compite con otra
 // carretera legal hacia delante. No se rebaja el margen general.
 if(!m&&ruta.a25&&ruta.d25&&a.clase===1&&!a.prohibida&&dist(a.lejos,ruta.a25)<=6){
  const corregido=[ruta.d25[0]+a.lejos[0]-ruta.a25[0],ruta.d25[1]+a.lejos[1]-ruta.a25[1]];
  const candidata=eligePorForma(salidas,ruta.despues,corregido);
  const llegada=bearingBetween(a.lejos,nodo);
  const ordenadas=salidas.slice().sort((x,y)=>dist(x.lejos,ruta.d25)-dist(y.lejos,ruta.d25));
  if(candidata&&candidata===ordenadas[0]&&candidata.clase===1&&!candidata.prohibida&&
     dist(candidata.lejos,ruta.d25)<=GEO_PEGADA&&dist(candidata.lejos,corregido)<=6&&
     Math.abs(difRumbo(rumboDe(candidata),llegada))<CRUCE_RECTO&&
     salidas.some(x=>x!==candidata&&x.clase===1&&otraValida(x)&&
      Math.abs(difRumbo(rumboDe(x),llegada))<60&&
      Math.abs(difRumbo(rumboDe(x),rumboDe(candidata)))>=12&&
      Math.abs(difRumbo(rumboDe(x),rumboDe(candidata)))<GEO_HORQUILLA))m=candidata;
 }
 if(!m)return undefined;
 // El rumbo con el que LLEGAS, de la ruta 60 m antes del cruce, no de la rama
 // a 25 m: si la carretera ya viene torciendo, a 25 m parece que sigue recta.
 const desde=ruta.desde||ruta.antes[0],hasta=ruta.hasta||ruta.despues[ruta.despues.length-1];
 const entra=bearingBetween(desde,nodo),sale=bearingBetween(nodo,hasta);
 const desvio=difRumbo(rumboDe(m),entra);
 let recta=null;
 for(const x of ramas)if(x!==a&&x!==m&&!x.prohibida&&(!recta||Math.abs(difRumbo(rumboDe(x),entra))<Math.abs(difRumbo(rumboDe(recta),entra))))recta=x;
 if(m.g===a.g){
  // SIGUES POR LA MISMA CALLE. No es un cruce para ti, salvo que la calle
  // tuerza y de frente siga otra: entonces «sigue la carretera a la
  // izquierda», que no es «gira» (el autor, 17 nov 2026: los km 4,49 y 14,79
  // de recyde son giros de verdad; el frontón de Eltzubi y el 17,10 no).
  // La tuya y la de enfrente se comparan A LA MISMA ESCALA: las dos con su
  // punto a 25 m frente al rumbo con el que llegas (revision con GPT: con la
  // tuya a 100 m, una curva de despues del cruce hacia «mas recta» a una
  // rama lateral que no lo era).
  // Con el rumbo de llegada de los ultimos FRENTE_M m, interpolado: medido a
  // distancias exactas sobre los controles del autor, la ventaja de la rama de
  // enfrente sobre la tuya es +8 en recyde 4,49 (avisar) y -29 en el 17,10
  // (callar); a 100 m eran +24 y +34, al reves. Se avisa si otra rama va CASI
  // tan de frente como la tuya (GEO_DE_FRENTE de tolerancia): el corte queda a
  // 18 y 19 grados de los dos.
  const llega=bearingBetween(ruta.llegada||ruta.antes[0],nodo);
  // Y «de frente» de verdad: una rama a 90 grados o mas no esta delante, por
  // muy cerrada que sea tu revuelta.
  // Se mira CUALQUIER otra rama contra ese mismo rumbo, no la que era mas
  // recta frente a otro (revision con GPT: con la llegada torciendo, la mas
  // recta frente a 100 m no es la que esta de frente a 40).
  const mia=Math.abs(difRumbo(rumboDe(m),llega));
  // Una ENTRADA SIN SALIDA (clase 3: se acaba antes de 300 m) no cuenta: es
  // como la de un caserio, que no confunde a nadie. Lo explico el autor en el
  // fronton de Eltzubi: «sale una subidita a una entrada del fronton, como
  // cualquier entrada o caserio, que normalmente no se cuenta»; en OSM esa era
  // una calle residencial de 236 m y por eso contaba.
  const deFrente=ramas.some(x=>{if(x===a||x===m||!otraValida(x))return false;const f=Math.abs(difRumbo(rumboDe(x),llega));return f<90&&f<mia+GEO_DE_FRENTE});
  const cercaH=difRumbo(bearingBetween(nodo,ruta.despues[ruta.despues.length-1]),bearingBetween(ruta.antes[0],nodo));
  // Una revuelta muy cerrada en tu misma via no es un cruce, pero tampoco se
  // calla: «curva cerrada» (exigente 36,48: 127 grados).
  if(!deFrente&&Math.abs(cercaH)>=CURVA_CALLE)return {curva:true,grados:Math.round(Math.abs(cercaH)),lado:cercaH<0?'izquierda':'derecha',porCalle:true};
  if(!deFrente)return null;
  // EL LADO SALE DE COMO SE SEPARA TU RAMA DE LA DE FRENTE, EN EL CRUCE
  // (revision con GPT, 17 nov 2026, tarde): antes salia de lo que hacia la
  // ruta hasta 60 m despues, y si tu camino sale 35 grados a la izquierda y a
  // los pocos metros curva a la derecha, decia «derecha». Lo que pase despues
  // del cruce no cambia por donde hay que salir de el. Cuanto giras, de tu
  // rama a 25 m frente a como llegas: poco es «sigue recto por», mucho «gira».
  let f=null;for(const x of ramas)if(x!==a&&x!==m&&otraValida(x)&&(!f||Math.abs(difRumbo(rumboDe(x),llega))<Math.abs(difRumbo(rumboDe(f),llega))))f=x;
  // Las dos medidas desde COMO LLEGAS (de -180 a 180, de izquierda a
  // derecha): restar los dos rumbos sin mas da la vuelta pasados 180 grados, y
  // una revuelta de 130 a la derecha con la otra rama a la izquierda salia
  // «izquierda».
  const lado=difRumbo(rumboDe(m),llega)<difRumbo(rumboDe(f),llega)?'izquierda':'derecha';
  // Y si las dos van casi juntas (menos de GEO_HORQUILLA entre ellas), es una
  // horquilla aunque la tuya tuerza: «sigue recto por» el lado de la tuya.
  // Dos caminos a 30 y 10 grados a la izquierda con «gira a la izquierda»
  // no dicen cual coger.
  const juntas=Math.abs(difRumbo(rumboDe(m),llega)-difRumbo(rumboDe(f),llega))<GEO_HORQUILLA;
  // «RECTO» SOLO SI LA TUYA ES LA MAS RECTA DE LAS DOS (18 nov 2026). El
  // autor: «lo de recto sobra, porque justo a mano derecha iba una carretera
  // recta que no era la nuestra». Si la mas recta es la otra, «sigue por la
  // izquierda», sin «recto».
  const recto=mia<=Math.abs(difRumbo(rumboDe(f),llega));
  // UN CAMINO NO COMPITE CON LA CARRETERA (2 dic 2026, el autor, km 6,95 de
  // «Grabacion»: «sigue recto por la izquierda» sobraba). Sigues por una
  // carretera casi recta y la otra salida es solo un camino: no hay donde
  // equivocarse.
  if(mia<CRUCE_RECTO&&m.clase===1&&f.clase===0)return null;
  if(mia<CRUCE_RECTO||juntas){
   const dosRamales=otraValida(m)&&ramas.every(x=>x===a||x===m||x===f||!otraValida(x)
    ||Math.abs(difRumbo(rumboDe(x),llega))>=90);
   const matizRamal=recto&&juntas&&dosRamales&&mia<CRUCE_RECTO&&Math.abs(difRumbo(rumboDe(f),llega))<45?2:0;
   return {grados:Math.round(mia),lado,mantente:true,recto,porCalle:true,matizRamal};
  }
  return {grados:Math.round(mia),lado,mantente:false,sigue:true,via:m.clase|0,porCalle:true};
 }
 // Dos ramas casi juntas (una horquilla): «sigue recto por la izquierda o la
 // derecha», con el lado de la tuya frente a la otra.
 // Cambias de via: es una horquilla solo si tu rama casi no se aparta (menos de
 // CRUCE_RECTO). Si se aparta mas, aunque la otra vaya cerca, entras en otra
 // carretera y es «gira» (18 nov 2026; el autor, en una entrada a 40 grados
 // de la BI-633: «debería ser gira a la izquierda, entramos en otro tipo de
 // carretera»; con el limite en 45 decia «sigue recto por la izquierda»).
 // Una entrada lateral sin salida no basta para anunciar una horquilla.
 // Conserva la maniobra durante el cálculo para no alterar los avisos vecinos.
 const entradaLateral=recta?.clase===3&&m.clase!==3&&
  !ramas.some(x=>x!==a&&x!==m&&otraValida(x));
 if(recta&&Math.abs(difRumbo(rumboDe(m),rumboDe(recta)))<GEO_HORQUILLA&&Math.abs(desvio)<CRUCE_RECTO){
  const matizRamal=otraValida(m)&&otraValida(recta)&&recta.g===a.g
   &&Math.abs(difRumbo(rumboDe(recta),entra))<=8&&Math.abs(desvio)>=12
   &&Math.abs(difRumbo(rumboDe(m),rumboDe(recta)))>=12?1:0;
  return {grados:Math.round(Math.abs(desvio)),lado:difRumbo(rumboDe(m),rumboDe(recta))<0?'izquierda':'derecha',mantente:true,entradaLateral,matizRamal,
   recto:Math.abs(desvio)<=Math.abs(difRumbo(rumboDe(recta),entra)),porCalle:true};
 }
 const masRecta=!!recta&&Math.abs(difRumbo(rumboDe(recta),entra))<Math.abs(desvio)-5;
 if(!masRecta&&Math.abs(desvio)<CRUCE_RECTO){
  // UN ENLACE SE AVISA (2 dic 2026, el autor, km 13,9 de «Grabacion», la entrada
  // de la autovia: «gira a la derecha o continua por la derecha», una vez). Si
  // cambias de calle casi recto pero el nodo tiene ramas de un solo sentido -un
  // enlace-, y otra salida legal queda a GEO_HORQUILLA grados o mas de la tuya,
  // hay una opcion de verdad: «sigue recto por» tu lado. Solo en enlaces: sin
  // esa condicion eran 643 avisos nuevos en las 76 rutas y se rompia un cruce
  // revisado; asi son 80, y los cinco revisados siguen bien.
  // Y la otra salida tiene que ir HACIA DELANTE (menos de 90 grados de como llegas): una rama
  // que apunta atras es la misma carretera en sentido contrario, no una opcion (el km 11,98 de
  // «Grabacion», 2 dic 2026: «me sobra»).
  if(m.g!==a.g&&recta&&otraValida(recta)&&ramas.some(x=>x.prohibida)&&Math.abs(difRumbo(rumboDe(recta),entra))<90&&Math.abs(difRumbo(rumboDe(m),rumboDe(recta)))>=GEO_HORQUILLA)
   return {grados:Math.round(Math.abs(desvio)),lado:difRumbo(rumboDe(m),rumboDe(recta))<0?'izquierda':'derecha',mantente:true,recto:true,porCalle:true};
  return null;
 }
 const mantente=Math.abs(desvio)<CRUCE_RECTO;
 const lado=mantente?(difRumbo(rumboDe(m),rumboDe(recta))<0?'izquierda':'derecha'):(desvio<0?'izquierda':'derecha');
 return {grados:Math.round(Math.abs(desvio)),lado,mantente,entradaLateral:mantente&&entradaLateral,recto:!mantente||!recta||Math.abs(desvio)<=Math.abs(difRumbo(rumboDe(recta),entra)),porCalle:true};
}
// UNA HORQUILLA DE RAMALES DE AUTOVIA (21 dic 2026, el autor en el enlace de Matiena: «nada más entrar tenía que
// haberme dicho continúa por la de la derecha; había dos ramales, uno para la autopista y otro para la autovía
// dirección Elorrio. Era muy importante»). En OSM: se llega por un ramal de sentido unico (la rama de atras es
// prohibida) y se abren dos ramales legales a 334° y 341°, siete grados. El suyo seguia el mismo camino, y por eso
// se callaba. SOLO en cruces de enlace de autovia (cruce.autovia): probado sin esa condicion, cambiaba mas de 40
// avisos en la BI-633 y en entradas a rotondas. En el cruce: exactamente tres ramas, la de atras prohibida, las dos
// salidas legales a HORQ_ABRE grados o menos entre ellas y a HORQ_FRENTE o menos de la llegada. Se dice de que lado
// queda la tuya: «mantente a la derecha / izquierda». Pero pasar de largo una salida de la autovia -seguir por el
// mismo camino, que ademas es el mas recto- no se dice (sin esto salian cinco «mantente» en la autovia de la misma
// grabacion).
function horquillaDeAutovia(cruce,ramas,centro,antes,despues){
 const HORQ_ABRE=25,HORQ_FRENTE=30;
 if(!cruce.autovia||ramas.length!==3||!Array.isArray(cruce.prohibidas)||cruce.prohibidas.length!==3)return null;
 const entra=bearingBetween(antes,centro),sale=bearingBetween(centro,despues),detras=(entra+180)%360;
 const pro=x=>!!cruce.prohibidas[ramas.indexOf(x)];
 let atras=ramas[0];
 for(const x of ramas)if(Math.abs(difRumbo(x.r,detras))<Math.abs(difRumbo(atras.r,detras)))atras=x;
 if(!pro(atras)||Math.abs(difRumbo(atras.r,detras))>45)return null;
 const dos=ramas.filter(x=>x!==atras);
 if(dos.some(x=>pro(x)||Math.abs(difRumbo(x.r,entra))>HORQ_FRENTE))return null;
 if(Math.abs(difRumbo(dos[0].r,dos[1].r))>HORQ_ABRE)return null;
 const [mia,otra]=Math.abs(difRumbo(dos[0].r,sale))<=Math.abs(difRumbo(dos[1].r,sale))?dos:[dos[1],dos[0]];
 if(Math.abs(difRumbo(mia.r,sale))>HORQ_FRENTE)return null;
 // Si sigues por el mismo camino y ademas es el mas recto, pasas de largo una salida de la autovia: no se dice.
 if(mia.g===atras.g&&Math.abs(difRumbo(mia.r,entra))<=Math.abs(difRumbo(otra.r,entra)))return null;
 return {grados:Math.round(Math.abs(difRumbo(mia.r,entra))),lado:difRumbo(mia.r,otra.r)<0?'izquierda':'derecha',
  mantente:true,recto:true,matizRamal:2};
}
function decideCruce(cruce,centro,antes,despues,ruta){
 const RAMA_ENCAJA=45;
 const grupos=cruce[2];
 if(!Array.isArray(grupos)||!grupos.length)return {sinRamas:true};
 const ramas=[];
 for(let g=0;g<grupos.length;g++)for(const r of grupos[g])ramas.push({r,g});
 if(ramas.length<3)return {sinRamas:true};
 {const h=horquillaDeAutovia(cruce,ramas,centro,antes,despues);if(h)return h}
 const porCalle=decideCrucePorCalle(cruce,ramas,ruta);
 if(porCalle!==undefined)return porCalle;
 const entra=bearingBetween(antes,centro),sale=bearingBetween(centro,despues);
 const detras=(entra+180)%360;
 let atras=ramas[0];
 for(const x of ramas)if(Math.abs(difRumbo(x.r,detras))<Math.abs(difRumbo(atras.r,detras)))atras=x;
 const resto=ramas.filter(x=>x!==atras);
 if(!resto.length)return null;
 let mia=resto[0];
 for(const x of resto)if(Math.abs(difRumbo(x.r,sale))<Math.abs(difRumbo(mia.r,sale)))mia=x;
 // POR UNA RAMA DE SENTIDO PROHIBIDO NO SE SALE, SI HAY OTRA LEGAL QUE CASA (21 dic 2026, el autor a la salida de
 // Elorrio: «aquí ya había que bajar de frente», y se le dijo «sigue por la izquierda»). La ruta salia a 58°; la rama
 // de 54° era la otra calzada, de sentido unico ENTRANDO al cruce, y la suya, de frente, salia a 72°. Si la mas
 // parecida es prohibida y la continuacion legal del MISMO camino esta a PROHIBIDA_HOLGURA grados o menos de la salida,
 // se sigue por el mismo camino (y se calla). Solo eso: sin la condicion del mismo camino salian «gira» nuevos en
 // pistas sin cruce a la vista (San Cristobal km 2,25).
 {
  const PROHIBIDA_HOLGURA=20,esProhibida=x=>Array.isArray(cruce.prohibidas)&&!!cruce.prohibidas[ramas.indexOf(x)];
  if(esProhibida(mia)){
   let legal=null;
   for(const x of resto)if(!esProhibida(x)&&x.g===atras.g&&Math.abs(difRumbo(x.r,sale))<=PROHIBIDA_HOLGURA
     &&(!legal||Math.abs(difRumbo(x.r,sale))<Math.abs(difRumbo(legal.r,sale))))legal=x;
   if(legal)mia=legal;
  }
 }
 // LAS RAMAS TIENEN QUE SER LAS DE LA RUTA. El cruce se busca a 25 m del
 // punto, y a veces el que sale es OTRO, uno de al lado. Lo vio el autor el 14
 // de noviembre de 2026: llegaba a 101 grados y salia a 161 -derecha-, el
 // cruce encontrado estaba a 23 m con ramas a 6, 60 y 216, ninguna por donde
 // salia, y se le dijo «cruce a la izquierda». Si la rama por la que se sale,
 // o la de llegada, no se parece a la ruta, esas ramas no son de este giro: se
 // decide como sin ramas, por la forma del propio trazado. Medido en las 72
 // rutas: el lado de las ramas contradecia el giro del trazado en 295 avisos.
 if(Math.abs(difRumbo(mia.r,sale))>RAMA_ENCAJA||Math.abs(difRumbo(atras.r,detras))>RAMA_ENCAJA)return {sinRamas:true};
 if(mia.g===atras.g)return null;          // sigues por el mismo camino
 // Las ramas de sentido prohibido no son alternativa (la otra calzada de un
 // doble carril): sin esto, en la BI-633 decia «sigue recto por la derecha»
 // en plena recta (18 nov 2026).
 const prohibida=x=>Array.isArray(cruce.prohibidas)&&!!cruce.prohibidas[ramas.indexOf(x)];
 const otras=resto.filter(x=>x!==mia&&!prohibida(x)),desvio=difRumbo(mia.r,entra);
 let recta=null;
 for(const x of otras)if(!recta||Math.abs(difRumbo(x.r,entra))<Math.abs(difRumbo(recta.r,entra)))recta=x;
 // «Mas recta» con 5 grados de margen: por debajo de eso es el ruido del
 // rumbo del track y del redondeo de las ramas, no una eleccion.
 const masRecta=!!recta&&Math.abs(difRumbo(recta.r,entra))<Math.abs(desvio)-5;
 if(!masRecta&&Math.abs(desvio)<CRUCE_RECTO)return null;
 const mantente=Math.abs(desvio)<CRUCE_RECTO;
 // Yendo casi recto, el lado se dice respecto a la rama que SI va recta
 // -«sigue por la derecha»-, no respecto a por donde venias: son los dos
 // grados de diferencia los que no se ven, y lo que hay que decir es de que
 // lado se queda la buena.
 const lado=mantente?(difRumbo(mia.r,recta.r)<0?'izquierda':'derecha')
                    :(desvio<0?'izquierda':'derecha');
 const resultado={grados:Math.round(Math.abs(desvio)),lado,mantente,recto:!mantente||Math.abs(desvio)<=Math.abs(difRumbo(recta.r,entra))};
 // AFINADO CON EL MOTOR YA PROBADO (trabakutik-navegacion, 3 dic 2026): solo
 // para un «gira» limpio (no «sigue recto por»), nunca para decidir si se
 // habla o se calla -eso sigue siendo cosa de esta funcion, sin tocar-.
 // Medido: forzar su filosofia (solo avisa con alternativa real) apagaba
 // avisos reales en el 7,9% de los nodos sin porCalle. Por eso solo puede
 // confirmar y afinar lado/angulo de un giro que YA se iba a decir.
 if(!mantente&&typeof refinaConNucleo==='function'){
  const afinado=refinaConNucleo(cruce,ramas,atras,entra,sale);
  if(afinado)return Object.assign({},resultado,afinado);
 }
 return resultado;
}
// AL REVES, LOS AVISOS SE CALCULAN AL REVES. Antes se cogian los del sentido
// en que se grabo la ruta y se les cambiaba el lado. En una curva vale; en un
// cruce no: al reves llegas por otra rama y las demas quedan en otro sitio.
// Lo vio el autor el 15 de noviembre de 2026 haciendo Trabakua-Mendibil al
// reves: «me ha indicado a la derecha, pero a la derecha continua la pista».
// Medido en esa ruta: 6 cruces con el lado cambiado, el suyo entre ellos
// (decia «derecha 37°», y en su sentido es a la izquierda). Ahora se calcula
// todo otra vez sobre la ruta dada la vuelta y se guarda en junctionsReves,
// con el punto y la distancia de la ruta tal como esta; al reves se usa esa
// lista tal cual, sin cambiar lados.
// LOS BAILOTEOS DEL GPS NO SON GIROS. En el km 3,93 de Trabakua-Mendibil el
// GPX da un paso de 2,3 m a un lado y vuelve 1,5 m: el tramo con el que se
// «llega» al punto apunta casi hacia atras y salia una «herradura a la
// derecha de 171°» en plena recta. Lo vio el autor el 15 de noviembre de
// 2026: «aqui no deberia haber ninguna indicacion, no hay excusas». Para
// calcular los avisos se saltan los puntos a menos de ESPACIO_GIROS_M del
// ultimo que se queda; las distancias no se tocan: cada aviso vuelve a su
// punto y a su distancia de la ruta tal cual.
function espaciaParaGiros(pts){
 const ESPACIO_GIROS_M=3;
 const idx=[];
 for(let k=0;k<pts.length;k++)
  if(!idx.length||dist(pts[idx[idx.length-1]],pts[k])>=ESPACIO_GIROS_M)idx.push(k);
 if(idx[idx.length-1]!==pts.length-1){if(idx.length>1)idx[idx.length-1]=pts.length-1;else idx.push(pts.length-1)}
 return quitaPicos(pts,quitaRetrocesosLargos(pts,quitaRetrocesos(pts,idx)));
}
// LOS RETROCESOS DE VARIOS PUNTOS (25 dic 2026). quitaRetrocesos solo coge el salto atras de UN punto (punta y
// vuelta de un tramo cada una). Muchos GPX desandan unos metros con varios puntos -quien grabo se paso de largo
// en una recta y volvio, o el GPS se fue atras al pararse- y de ahi salian «gira a la izquierda» y «curva a la
// derecha» en plena recta: el autor lo marco en garaimatiena km 10,4-10,6 («casi es linea recta»), y hay unos
// 320 tropiezos asi en 67 rutas. Aqui: media vuelta en seco en un punto (mas de 170 grados), lo que vuelve va a
// menos de RETRO_M de la ida durante RETRO_MAX_M como mucho, y SOLO SI despues se sigue con el rumbo con el que se
// llego (RETRO_SIGUE, medido a RETRO_RUMBO_M a cada lado): pasarse de un cruce y volver a el tambien deja un
// retroceso, y ahi el giro es de verdad (medido el 9 dic: sin esta condicion se iban giros de 85 grados en urko
// y urregarai). Se quitan la ida repetida, la punta y la vuelta; las distancias de la ruta no se tocan.
function quitaRetrocesosLargos(pts,idx){
 const RETRO_M=3,RETRO_MAX_M=40,RETRO_SECA=-0.985,RETRO_RUMBO_M=25,RETRO_SIGUE=35,RETRO_RECTO=0.85;
 if(idx.length<5)return idx;
 let out=idx.slice();
 const P=k=>pts[out[k]];
 const kx=111195*Math.cos((pts[idx[0]]?.[0]||43)*R),ky=111195;
 const m=(a,b)=>Math.hypot((b[1]-a[1])*kx,(b[0]-a[0])*ky);
 const alTramo=(p,a,b)=>{
  const ax=(a[1]-p[1])*kx,ay=(a[0]-p[0])*ky,dx=(b[1]-a[1])*kx,dy=(b[0]-a[0])*ky,nn=dx*dx+dy*dy;
  const t=nn?Math.max(0,Math.min(1,-(ax*dx+ay*dy)/nn)):0;return Math.hypot(ax+t*dx,ay+t*dy);
 };
 const seca=(a,b,c)=>{
  const x1=(b[1]-a[1])*kx,y1=(b[0]-a[0])*ky,x2=(c[1]-b[1])*kx,y2=(c[0]-b[0])*ky,n=Math.hypot(x1,y1)*Math.hypot(x2,y2);
  return n>0&&(x1*x2+y1*y2)/n<RETRO_SECA;
 };
 const sobreLaIda=(i,p)=>{
  let rec=0;
  for(let k=i;k>0&&rec<=RETRO_MAX_M+RETRO_M;k--){
   if(alTramo(p,P(k-1),P(k))<RETRO_M)return true;
   rec+=m(P(k-1),P(k));
  }
  return false;
 };
 let vueltas=0;
 for(let i=1;i<out.length-1&&vueltas<200;i++){
  if(!seca(P(i-1),P(i),P(i+1))||!sobreLaIda(i,P(i+1)))continue;
  let j=i+1,largo=m(P(i),P(i+1));
  while(j+1<out.length&&sobreLaIda(i,P(j+1))&&largo<=RETRO_MAX_M){largo+=m(P(j),P(j+1));j++}
  if(largo>RETRO_MAX_M)continue;
  // Se cose por el TRAMO de la ida mas cercano al final de la vuelta, no por su punto: los puntos de la ida van
  // separados (hasta 25 m en recta) y el final de la vuelta cae en medio. Medir hacia atras lo mismo que se volvio
  // dejaba un pico en la costura (baldaburuakarregi km 16,88, sarrimendi km 23,53). Se queda el punto de la ida
  // donde empieza ese tramo y se sigue por el primero de despues de la vuelta.
  let k=i,atras=0,mejor=-1,dm=Infinity;
  while(k>0&&atras<=largo+RETRO_M){const d=alTramo(P(j),P(k-1),P(k));if(d<dm){dm=d;mejor=k-1}atras+=m(P(k-1),P(k));k--}
  if(mejor<0||dm>RETRO_M)continue;
  k=mejor;
  let a=k,la=0;while(a>0&&la<RETRO_RUMBO_M){la+=m(P(a-1),P(a));a--}
  let b=j+1,lb=0;if(b>=out.length)continue;while(b<out.length-1&&lb<RETRO_RUMBO_M){lb+=m(P(b),P(b+1));b++}
  if(la<RETRO_RUMBO_M||lb<RETRO_RUMBO_M||m(P(a),P(k))<RETRO_RECTO*la||m(P(j+1),P(b))<RETRO_RECTO*lb)continue;
  const llega=bearingBetween(P(a),P(k));
  if(Math.abs(difRumbo(llega,bearingBetween(P(j+1),P(b))))>RETRO_SIGUE)continue;
  if(Math.abs(difRumbo(llega,bearingBetween(P(k),P(b))))>RETRO_SIGUE/2)continue;   // la costura sigue el rumbo
  // y sin quiebro en el sitio de la costura: si lo que queda alrededor ya zigzaguea, coserlo deja un pico y el
  // pico da un aviso nuevo (arantzazuaizkorri km 17,16 y baldaburuakarregi km 16,88 salian con un «gira» en recta).
  if(k>0&&m(P(k),P(j+1))>=RETRO_M&&Math.abs(difRumbo(bearingBetween(P(k-1),P(k)),bearingBetween(P(k),P(j+1))))>RETRO_SIGUE)continue;
  out=out.slice(0,k+1).concat(out.slice(j+1));
  i=Math.max(0,k-1);vueltas++;
 }
 return out;
}
// LOS SALTOS ATRAS DEL GPS NO SON «DA LA VUELTA» (21 dic 2026, marca ✋ del autor en una grabacion suya, en
// coche: «Da la vuelta» sobraba). El GPX va 116 m hacia delante, vuelve 28 m por la misma linea y sigue hacia
// delante: dos medias vueltas seguidas sobre la misma recta, y salia «da la vuelta, 173°» en plena carretera.
// Se quita la punta cuando: en ella se da la vuelta (RETRO_VUELTA o mas) y en el punto siguiente se vuelve a dar
// (otra media vuelta), el tramo de vuelta mide de RETRO_MIN_M a RETRO_MAX_M y como mucho la mitad del de ida, y los dos puntos de despues caen a
// RETRO_LADO_M o menos de la recta por la que se llego, y el segundo ya mas alla de la punta (se sigue hacia
// delante por la misma linea). Un zigzag de verdad en una cuesta tambien tiene dos herraduras seguidas, pero el
// tercer tramo no pasa por delante de la primera punta sobre la misma recta, y ese no cae.
function quitaRetrocesos(pts,idx){
 const RETRO_VUELTA=165,RETRO_MIN_M=10,RETRO_MAX_M=60,RETRO_LADO_M=4;
 if(idx.length<4)return idx;
 const fuera=(q,a,b)=>{
  const kx=111195*Math.cos(a[0]*R),ky=111195;
  const ax=(q[1]-a[1])*kx,ay=(q[0]-a[0])*ky,dx=(b[1]-a[1])*kx,dy=(b[0]-a[0])*ky,nn=dx*dx+dy*dy;
  if(!nn)return {lado:Infinity,t:0};
  const t=(ax*dx+ay*dy)/nn;
  return {lado:Math.hypot(ax-t*dx,ay-t*dy),t};
 };
 const giro=(a,b,c)=>Math.abs(difRumbo(bearingBetween(a,b),bearingBetween(b,c)));
 const sale=[idx[0]];
 for(let q=1;q<idx.length;q++){
  if(q+2<idx.length){
   const A=pts[sale[sale.length-1]],T=pts[idx[q]],V=pts[idx[q+1]],S=pts[idx[q+2]];
   const vu=dist(T,V);
   if(vu>=RETRO_MIN_M&&vu<=RETRO_MAX_M&&2*vu<=dist(A,T)&&giro(A,T,V)>=RETRO_VUELTA&&giro(T,V,S)>=RETRO_VUELTA
    &&fuera(V,A,T).lado<=RETRO_LADO_M){
    const s2=fuera(S,A,T);
    if(s2.lado<=RETRO_LADO_M&&s2.t>1)continue;   // sigue por delante de la punta, en la misma recta: la punta fuera
   }
  }
  sale.push(idx[q]);
 }
 return sale;
}
// LOS NUDOS DEL GPX TAMPOCO SON CURVAS. Quien grabo la ruta se paro -en el
// coche, en una cima, en una fuente, a hacer una foto- y con el GPS encendido
// el track se enreda: decenas de metros sin salir de unos pocos. El navegador
// los tomaba por camino y decia «curva de herradura» donde no hay nada, y el
// autor se salio de la ruta haciendole caso (Otzarreta, 22 de noviembre de
// 2026): «es como estar comiendo un bocadillo de pie y moverte unos metros».
// Un nudo es MUCHO CAMINO EN POCO SITIO: al menos NUDO_MIN_M de track sin
// alejarse mas de NUDO_RADIO_M de donde empieza, y al menos NUDO_PROPORCION
// veces mas camino que lo que se aleja. Una herradura de verdad no cae: avanza
// (15 m de ida y 15 de vuelta se alejan 15: proporcion 2). Devuelve los tramos
// [desde, hasta] en metros de la ruta. En ellos se callan las CURVAS; los
// cruces de verdad se quedan, que pararse en un cruce a mirar por donde se va
// tambien deja un nudo y el giro sigue haciendo falta.
function nudosDe(pts,cum){
 const NUDO_MIN_M=30,NUDO_RADIO_M=20,NUDO_PROPORCION=3,NUDO_MAX_M=150;
 const n=pts.length,tramos=[];
 let a=0;
 while(a<n-1){
  let fin=-1,lejos=0;
  for(let b=a+1;b<n&&cum[b]-cum[a]<=NUDO_MAX_M;b++){
   lejos=Math.max(lejos,dist(pts[a],pts[b]));
   if(lejos>NUDO_RADIO_M)break;
   const camino=cum[b]-cum[a];
   if(b-a>=3&&camino>=NUDO_MIN_M&&camino>=NUDO_PROPORCION*lejos)fin=b;
  }
  if(fin>0){tramos.push([cum[a],cum[fin]]);a=fin}else a++;
 }
 return tramos.concat(garabatosDe(pts,cum));
}
// LOS GARABATOS PEQUEÑOS DEL GPS PARADO TAMPOCO (8 dic 2026, el autor, con cinco marcas ✋ seguidas en una ruta e-bike: «son pasos o
// giros sobre si mismo en parado; no son giros, ni siquiera deberian indicarlos»). Un nudo de verdad son 30 m de track sin salir de
// 20; el baile de quien se para un momento son 8-20 m: vertices a 1-5 m con el rumbo saltando a cada paso, y salian «curva a la
// derecha 84°» y «curva a la izquierda 99°» a 15 m una de otra. Se reconoce porque el rumbo se DOBLA A UN LADO Y AL OTRO: una
// herradura lenta tambien tiene los vertices juntos, pero gira siempre hacia el mismo lado, y esa no cae. Como los nudos, solo
// callan CURVAS (quitaCurvasDeNudos): un cruce con su nodo de OSM se queda.
function garabatosDe(pts,cum){
 const MIN_M=8,RADIO_M=10,PROPORCION=2.5,MAX_M=40,PASO_MAX_M=6,PASO_MEDIO_M=4,GIRO_GRANDE=60,GIRO_REAL=50;
 const n=pts.length,tramos=[];
 let a=0;
 while(a<n-3){
  let fin=-1;
  for(let b=a+1;b<n&&cum[b]-cum[a]<=MAX_M;b++){
   if(cum[b]-cum[b-1]>PASO_MAX_M)break;                  // un paso largo es camino, no baile
   let lejos=0;for(let k=a+1;k<=b;k++)lejos=Math.max(lejos,dist(pts[a],pts[k]));
   if(lejos>RADIO_M)break;
   const camino=cum[b]-cum[a];
   if(b-a<3||camino<MIN_M||camino<PROPORCION*lejos)continue;
   // el rumbo de cada paso, y cuantos giros grandes hay y si se doblan hacia los dos lados
   let grandes=0,mas=0,menos=0,previo=null;
   for(let k=a+1;k<=b;k++){
    if(dist(pts[k-1],pts[k])<0.5)continue;
    const r=bearingBetween(pts[k-1],pts[k]);
    if(previo!==null){const d=difRumbo(previo,r);if(Math.abs(d)>=GIRO_GRANDE){grandes++;if(d>0)mas++;else menos++}}
    previo=r;
   }
   // pasos cortos de verdad: una herradura recorrida a paso normal tiene vertices a 7-18 m y no es baile
   if(grandes>=2&&mas>=1&&menos>=1&&camino/(b-a)<=PASO_MEDIO_M)fin=b;
  }
  // Y SOLO SI EL BAILE CAE EN LINEA RECTA: con el rumbo de llegada (a SEGUIR 25 m en recta antes) y el de salida (25 m despues) casi
  // iguales. Una herradura de verdad con baile en el vertice -parar a mirar por donde se sigue- llega por un lado y sale por el
  // otro, y esa se avisa (Garaimatiena km 7,31: 293 a 160 grados).
  if(fin>0){
   const antes=(()=>{for(let k=a;k>=0;k--)if(dist(pts[k],pts[a])>=25)return pts[k];return null})();
   const despues=(()=>{for(let k=fin;k<n;k++)if(dist(pts[k],pts[fin])>=25)return pts[k];return null})();
   if(antes&&despues&&Math.abs(difRumbo(bearingBetween(antes,pts[a]),bearingBetween(pts[fin],despues)))<GIRO_REAL){tramos.push([cum[a],cum[fin]]);a=fin}else a++;
  }else a++;
 }
 return tramos;
}
// Fuera las curvas que caen en un nudo, con NUDO_HOLGURA_M de margen: una
// curva se mide con 12 m de track a cada lado, y si esos metros entran en el
// nudo, el rumbo sale de su baile (Otzarreta, km 5,05).
// UN NUDO CALLA LAS CURVAS, NO LOS CRUCES (23 nov 2026). En medio de la ruta
// tambien se queda el aviso que tiene su propio nodo de OpenStreetMap aunque
// este clasificado como curva: un nudo es que el GPS se enredo porque alguien
// se paro, y eso no borra un cruce que esta en el mapa. En el km 1,755 de
// Otzarreta el autor gira a la derecha en un cruce de verdad y se quedaba
// mudo porque la S de ahi cuenta como nudo. Lo marco en el terreno: «faltó
// aquí».
// EN LOS EXTREMOS NO. Ahi el nudo es el aparcamiento: se maniobra con el
// coche o se da una vuelta buscando el camino, y el cruce que haya en esos
// metros no es una indicacion, es ruido. Sin esta distincion salian cuatro
// avisos en el km 0,04 de cuatro rutas distintas.
function quitaCurvasDeNudos(lista,tramos,extremos){
 const NUDO_HOLGURA_M=20;
 const dentro=(j,ts)=>ts.some(([a,b])=>j.along>=a-NUDO_HOLGURA_M&&j.along<=b+NUDO_HOLGURA_M);
 const fuera=extremos||[];
 return lista.filter(j=>{
  if(j.cruce!==false)return true;        // un cruce de verdad se queda, como siempre
  if(dentro(j,fuera))return false;       // en el aparcamiento, una curva no
  return !!j.nodo||!dentro(j,tramos);    // en medio, se queda si tiene su nodo
 });
}
// APARTARSE Y VOLVER NO ES RECORRIDO (28 dic 2026, primero en la Pro). El autor, con dos fotos de la Vuelta a Oiz: «doy giros sobre mi
// mismo en pocos metros para ver el paisaje, para lo que sea, pero no es un recorrido en si». nudosDe solo mira 20 m a la redonda y
// solo calla curvas; una vuelta a la caseta del monte son 45 m y salia «gira». Un aparte: el track se va y vuelve al MISMO punto
// (APARTE_CIERRA_M) sin alejarse mas de APARTE_LEJOS_M ni andar mas de APARTE_MAX_M. Lo que cuenta es por donde se llega y por donde se sigue:
// si se sigue de frente (menos de APARTE_FRENTE grados), las CURVAS de la vuelta no se dicen. Los cruces se quedan, y si al volver se
// cambia de direccion no se toca nada: pararse a mirar en un cruce no borra el giro. Una herradura no cae: sale por donde vino.
// En las rutas de la web hay algo mejor que el dibujo: el mapa. Donde el camino va recto y es el track el que se sale (un desvio corto tiene
// la misma forma que una curva de vaguada), los avisos van quitados uno a uno en «apartes» de data/avisos-manuales.json.
const APARTE_CIERRA_M=7,APARTE_MIN_M=24,APARTE_MAX_M=250,APARTE_LEJOS_M=50,APARTE_FRENTE=40,APARTE_VUELTA=145,APARTE_PASO_M=3,APARTE_HOLGURA_M=12;
function apartesDe(pts,cum){
 const n=pts.length,fin=cum[n-1],S=[],tramos=[];
 for(let k=1,m=0;m<=fin;m+=APARTE_PASO_M){
  while(k<n-1&&cum[k]<m)k++;
  const l=cum[k]-cum[k-1],t=l>0?(m-cum[k-1])/l:0;
  S.push([pts[k-1][0]+t*(pts[k][0]-pts[k-1][0]),pts[k-1][1]+t*(pts[k][1]-pts[k-1][1])]);
 }
 const p=APARTE_PASO_M,min=Math.ceil(APARTE_MIN_M/p),max=Math.floor(APARTE_MAX_M/p);
 const antes=i=>{for(let q=i;q>=0;q--)if(dist(S[q],S[i])>=25)return S[q];return null};
 const luego=i=>{for(let q=i;q<S.length;q++)if(dist(S[q],S[i])>=25)return S[q];return null};
 const giroDe=(a,b)=>{const x=antes(a),y=luego(b);return x&&y?difRumbo(bearingBetween(S[b],y),bearingBetween(x,S[a])):null};
 for(let a=0;a<S.length-min;a++){   // el lazo que cierra
  let b=-1;
  for(let q=a+1;q<S.length&&q-a<=max;q++){
   const d=dist(S[a],S[q]);
   if(d>APARTE_LEJOS_M)break;
   if(q-a>=min&&d<=APARTE_CIERRA_M)b=q;
  }
  if(b<0)continue;
  const giro=giroDe(a,b);
  if(giro===null||Math.abs(giro)>=APARTE_VUELTA)continue;
  tramos.push({desde:a*p,hasta:b*p,giro});a=b;
 }
 return tramos;
}
function quitaApartes(lista,tramos){
 const suyos=tramos.filter(t=>Math.abs(t.giro)<APARTE_FRENTE);
 return lista.filter(j=>j.cruce||j.rotonda||j.manual||!suyos.some(t=>j.along>=t.desde-APARTE_HOLGURA_M&&j.along<=t.hasta+APARTE_HOLGURA_M));
}
// En pruebas: solo la Pro (y los jueces con --oficial).
// Trabajar por pasada sobre los índices originales, sin desplazar hitos ni kilómetros.
// Solo vueltas pequeñas que cierran y siguen rectas, lejos de decisiones de navegación.
function filtraMicroapartes(lista,pts,cum,nodos,anillos){
 if(!lista.length||pts.length<5)return lista;
 const quitar=new Set(),fin=cum[pts.length-1];
 const protegido=j=>j.cruce||j.rotonda||j.manual||j.hito||j.retorno||j.nodo||j.direction==='vuelta';
 for(let i=1;i<pts.length-2;i++){
  const a=cum[i];
  if(a<25)continue;
  for(let k=i+2;k<pts.length-1&&cum[k]-a<=40;k++){
   const b=cum[k];
   if(fin-b<25||b-a<10||dist(pts[i],pts[k])>Math.min(5,(b-a)*.30))continue;
   const cerca=lista.filter(j=>j.along>=a-12&&j.along<=b+12);
   if(!cerca.length||cerca.some(protegido))continue;
   let u=i,v=k;
   while(u>0&&a-cum[u]<25)u--;
   while(v<pts.length-1&&cum[v]-b<25)v++;
   if(dist(pts[u],pts[i])<15||dist(pts[k],pts[v])<15||
     Math.abs(difRumbo(bearingBetween(pts[k],pts[v]),bearingBetween(pts[u],pts[i])))>25)continue;
   if(nodos.some(q=>dist(q,pts[i])<=35)||anillos.some(q=>dist(q,pts[i])<=35+(q[2]||0)))continue;
   for(const j of cerca)if(j.along>=a&&j.along<=b)quitar.add(j);
  }
 }
 return lista.filter(j=>!quitar.has(j));
}
function apartesActivos(){return globalThis.apartesDePrueba===true||!!(typeof window!=='undefined'&&window.TrabakutikAndroid?.esAprendizajePrueba?.())}
// Y los extremos: al llegar al coche el track da vueltas alrededor de la meta
// sin el baile apretado de un nudo (en Otzarreta, 59 m sin salir de 20 m de la
// llegada, pero 18 m de ida y vuelta). Si los ultimos EXTREMO_MIN_M de track o
// mas no salen de EXTREMO_RADIO_M de la llegada -o los primeros, de la
// salida-, ese tramo tambien cuenta como nudo.
function nudosDeExtremos(pts,cum){
 const EXTREMO_RADIO_M=20,EXTREMO_MIN_M=30,n=pts.length,tramos=[];
 if(n<3)return tramos;
 let i=0;while(i+1<n&&dist(pts[0],pts[i+1])<=EXTREMO_RADIO_M)i++;
 if(cum[i]>=EXTREMO_MIN_M)tramos.push([0,cum[i]]);
 let k=n-1;while(k>0&&dist(pts[n-1],pts[k-1])<=EXTREMO_RADIO_M)k--;
 if(cum[n-1]-cum[k]>=EXTREMO_MIN_M)tramos.push([cum[k],cum[n-1]]);
 return tramos;
}
// LOS PICOS DEL GPX NO SON GIROS. En el km 1,17 de Trabakua-Mendibil el GPX
// sube 15 m a un lado y vuelve -quien lo grabo se aparto del camino- y, con
// un nodo de cruce a menos de 25 m, salia «cruce a la derecha, 133°» en plena
// recta. El autor, el 15 de noviembre de 2026: «solo tiene que indicar giros
// de verdad o cruces de verdad, todo lo demas se deja sin indicar».
// Un pico es una salida corta (PICO_TRAMO_M de camino como mucho) que se
// aparta del eje PICO_PUNTA_M como mucho, con UNA punta en la que se da la
// vuelta (mas de PICO_VUELTA grados) y tras la que se sigue con el mismo
// rumbo con el que se llego (menos de PICO_SIGUE grados). Una herradura no
// cae: sale con el rumbo contrario. Una vuelta a una manzana tampoco: no
// tiene punta, tiene dos esquinas. Para los avisos se quitan los puntos del
// pico; las distancias de la ruta no se tocan.
function quitaPicos(pts,idx){
 // Sus umbrales solo los usa ella: van dentro (pieza cerrada).
 const PICO_TRAMO_M=60,PICO_PUNTA_M=20,PICO_PUNTA_MIN_M=6,PICO_EXTRA_M=8,PICO_VUELTA=120,PICO_SIGUE=35,PICO_LEJOS_M=25,PICO_PUNTA_ANG=60;
 const m=idx.length;if(m<5)return idx;
 const P=k=>pts[idx[k]],cum=[0];
 for(let k=1;k<m;k++)cum[k]=cum[k-1]+dist(P(k-1),P(k));
 const rumbo=(a,b)=>bearingBetween(a,b);
 const giro=(a,b)=>Math.abs(difRumbo(a,b));
 // El primer punto a «metros» EN LINEA RECTA de k, hacia atras (-1) o hacia
 // delante: medido por el recorrido, un baile del GPS se los come y el rumbo
 // sale de cualquier sitio.
 const aDistancia=(k,metros,paso)=>{
  for(let j=k+paso;j>=0&&j<m;j+=paso)if(dist(P(j),P(k))>=metros)return P(j);
  return null;
 };
 const fuera=(q,a,b)=>{
  const kx=111195*Math.cos(a[0]*R),ky=111195;
  const ax=(q[1]-a[1])*kx,ay=(q[0]-a[0])*ky,dx=(b[1]-a[1])*kx,dy=(b[0]-a[0])*ky,nn=dx*dx+dy*dy;
  const t=nn?Math.max(0,Math.min(1,(ax*dx+ay*dy)/nn)):0;
  return Math.hypot(ax-t*dx,ay-t*dy);
 };
 const queda=[0];
 let a=0;
 while(a<m-1){
  let salto=-1;const validos=[];
  const antes=aDistancia(a,PICO_LEJOS_M,-1);
  for(let b=a+2;b<m&&cum[b]-cum[a]<=PICO_TRAMO_M;b++){
   const A=P(a),B=P(b),cuerda=dist(A,B);
   if(cum[b]-cum[a]-cuerda<PICO_EXTRA_M)continue;
   // La punta: el punto que mas se aparta, y que no se pase de PICO_PUNTA_M.
   let t=-1,lejos=0,ok=true;
   for(let k=a+1;k<b;k++){const f=fuera(P(k),A,B);if(f>PICO_PUNTA_M){ok=false;break}if(f>lejos){lejos=f;t=k}}
   // Menos de PICO_PUNTA_MIN_M es el baile del GPS parado -en un cruce, muchas
   // veces-, no un pico: de eso ya se ocupa espaciaParaGiros, y quitarlo aqui
   // se comia giros de verdad (medido en las 74 rutas).
   if(!ok||t<0||lejos<PICO_PUNTA_MIN_M)continue;
   // La punta, A UN LADO del eje y no pasado uno de sus extremos: un baile del
   // GPS al llegar a un cruce deja la «punta» antes de A o despues de B, y
   // tratarlo como pico se llevaba el giro de verdad (hirutxikiak, intxorta).
   if(cuerda>=3){
    const kx=111195*Math.cos(A[0]*R),q=P(t);
    const u=(((q[1]-A[1])*kx)*((B[1]-A[1])*kx)+((q[0]-A[0])*111195)*((B[0]-A[0])*111195))/(cuerda*cuerda);
    if(u<0.1||u>0.9)continue;
   }
   // En la punta se da la vuelta...
   if(giro(rumbo(P(t-1),P(t)),rumbo(P(t),P(t+1)))<PICO_VUELTA)continue;
   // ...y es una punta de verdad, estrecha: vista desde ella, la ida y la
   // vuelta salen casi juntas (menos de PICO_PUNTA_ANG grados). En el pico de
   // Mendibil son 50; la esquina de un giro de verdad cortada por el baile
   // del GPS da 90 o mas (hirutxikiak, 89).
   if(giro(rumbo(P(t),A),rumbo(P(t),B))>=PICO_PUNTA_ANG)continue;
   // ...y una sola vez: ningun otro punto del pico se dobla asi.
   let otra=false;
   for(let k=a+1;k<b;k++)if(k!==t&&giro(rumbo(P(k-1),P(k)),rumbo(P(k),P(k+1)))>=PICO_VUELTA){otra=true;break}
   if(otra)continue;
   // Y despues se sigue por donde se iba.
   const despues=aDistancia(b,PICO_LEJOS_M,1);
   if(!antes||!despues)continue;
   if(giro(rumbo(antes,A),rumbo(B,despues))>=PICO_SIGUE)continue;
   // Y tambien de lejos, a 50 m: en un cruce donde el GPS bailo parado el
   // giro de verdad se reparte y a 25 m parece que sigues recto.
   const antes2=aDistancia(a,2*PICO_LEJOS_M,-1),despues2=aDistancia(b,2*PICO_LEJOS_M,1);
   // Sin esos puntos -cerca del principio o del final- no se puede saber: el
   // pico se deja como esta (revision con GPT).
   if(!antes2||!despues2||giro(rumbo(antes2,A),rumbo(B,despues2))>=PICO_SIGUE)continue;
   if(cuerda>=3&&giro(rumbo(antes,A),rumbo(A,B))>=PICO_SIGUE)continue;
   validos.push([b,cum[b]-cum[a]-cuerda]);
  }
  // No el primer final que valga, sino el que cierra el pico: el de mas metros
  // de rodeo o, con 2 m de margen, el mas cercano. Cortando en el primero se
  // quitaba la punta y se quedaba media vuelta, otro giro falso.
  if(validos.length){
   const max=Math.max(...validos.map(v=>v[1]));
   salto=validos.find(v=>v[1]>=max-2)[0];
  }
  if(salto>0){queda.push(salto);a=salto}else{a++;queda.push(a)}
 }
 return queda.map(k=>idx[k]);
}
// Osma, subida a Zengotitagane: marca de campo del 6-12-2026.
// Falta el nodo en el mapa de cruces. Ancla en el trazado publicado,
// no en el km de una grabacion ni en coordenadas privadas del usuario.
// Solo el ramal confirmado (llegada sur, salida suroeste); la vuelta
// y las otras ramas conservan exactamente las decisiones del motor.
function completaOsmaConfirmado(lista,pts,cum,sentido){
 const ancla=[43.198813,-2.553243],candidatos=[];
 for(let i=1;i<pts.length-1;i++){
  const d=dist(pts[i],ancla);
  if(d<=12)candidatos.push({i,d});
 }
 // Elegir el punto mas cercano de cada paso por el lugar, no un punto
 // cualquiera dentro del radio ni dos avisos en una misma pasada.
 const grupos=[];
 for(const q of candidatos){
  const g=grupos[grupos.length-1];
  if(!g||cum[q.i]-cum[g.ultimo]>40)grupos.push({mejor:q,ultimo:q.i});
  else {g.ultimo=q.i;if(q.d<g.mejor.d)g.mejor=q;}
 }
 for(const {mejor:{i}} of grupos){
  let a=i,b=i;
  while(a>=0&&a<pts.length&&dist(pts[a],pts[i])<40)a-=sentido;
  while(b>=0&&b<pts.length&&dist(pts[b],pts[i])<40)b+=sentido;
  if(a<0||a>=pts.length||b<0||b>=pts.length)continue;
  const entra=(bearingBetween(pts[a],pts[i])+360)%360;
  const sale=(bearingBetween(pts[i],pts[b])+360)%360;
  const ang=difRumbo(sale,entra);
  if(entra<160||entra>210||sale<220||sale>270||ang<30||ang>100)continue;
  if(lista.some(j=>Math.abs(j.along-cum[i])<=40))continue;
  lista.push({i,point:pts[i],along:cum[i],direction:'derecha',hacia:'derecha',
   angle:Math.round(ang),cruce:true,mantente:false,osmaConfirmado:true,...(sentido<0?{reves:true}:{})});
 }
 if(lista.some(j=>j.osmaConfirmado))lista.sort((a,b)=>sentido*(a.along-b.along));
 return lista;
}
// Elorrio, camino de Elgeta (27 dic 2026). El autor: «izquierda y enseguida a la derecha, o al reves segun
// direccion». Son dos cruces a 33 m. Con la grabacion a un punto por segundo ya salia (ver ZIGZAG), pero la
// simplificada trae un punto cada 26 m, recorta la curva y callaba. Como en Osma, solo ese sitio, con las dos anclas
// en los nodos publicos de OSM y los rumbos de esa maniobra; a la vuelta tambien es izquierda y derecha.
const ELORRIO=[[43.12781,-2.53955],[43.1281,-2.53966]];
function completaElorrioConfirmado(lista,pts,cum,sentido){
 const cerca=ancla=>{   // el punto mas cercano de cada pasada
  const pasos=[];
  for(let i=0;i<pts.length;i++){
   const d=dist(pts[i],ancla);if(d>15)continue;
   const g=pasos[pasos.length-1];
   if(!g||cum[i]-cum[g.ultimo]>60)pasos.push({i,d,ultimo:i});
   else{g.ultimo=i;if(d<g.d){g.i=i;g.d=d}}
  }
  return pasos;
 };
 const en=m=>{let k=1;while(k<pts.length-1&&cum[k]<m)k++;const l=cum[k]-cum[k-1],t=l>0?(m-cum[k-1])/l:0;return [pts[k-1][0]+t*(pts[k][0]-pts[k-1][0]),pts[k-1][1]+t*(pts[k][1]-pts[k-1][1])]};
 const [primera,segunda]=sentido>0?ELORRIO:[ELORRIO[1],ELORRIO[0]];
 const entre=(r,a,b)=>r>=a&&r<=b,fin=cum[pts.length-1];
 let cambia=false;
 for(const a of cerca(primera))for(const b of cerca(segunda)){
  const hueco=(cum[b.i]-cum[a.i])*sentido;
  if(a.i===b.i||hueco<15||hueco>60)continue;
  const llega=[cum[a.i]-70*sentido,cum[a.i]-15*sentido],sale=[cum[b.i]+15*sentido,cum[b.i]+70*sentido];
  if([...llega,...sale].some(m=>m<0||m>fin))continue;
  const entra=bearingBetween(en(llega[0]),en(llega[1])),va=bearingBetween(en(sale[0]),en(sale[1]));
  if(sentido>0?!(entre(entra,15,50)&&entre(va,0,40)):!(entre(entra,180,220)&&entre(va,195,230)))continue;
  for(const [q,lado] of [[a,'izquierda'],[b,'derecha']]){
   if(lista.some(j=>Math.abs(j.along-cum[q.i])<=15))continue;
   lista.push({i:q.i,point:pts[q.i],along:cum[q.i],direction:lado,hacia:lado,angle:45,cruce:true,mantente:false,
    retorno:false,manual:true,...(sentido<0?{reves:true}:{})});
   cambia=true;
  }
 }
 if(cambia)lista.sort((a,b)=>sentido*(a.along-b.along));
 return lista;
}
// Donagarai, donde se deja la carretera de Ermua para subir hacia Mendibil (27 dic 2026). El texto del autor en la web:
// «A la altura del caserio Donagarai (km 0,9), dejamos la carretera girando a mano izquierda»; al volver, «giramos a
// mano derecha». Pasan por ahi mas de veinte rutas y el mismo giro salia en unas y en otras no, o como «curva»: el
// trazado dobla a 20-30 m del nodo. Lo encontraron tres motores (BRouter, GraphHopper y Valhalla) que coinciden en
// todas. Como en Osma, solo ese sitio: el nodo publico de OSM y los rumbos de esas dos maniobras.
const DONAGARAI=[43.21336,-2.53779];
function completaDonagarai(lista,pts,cum,sentido){
 const fin=cum[pts.length-1];
 const en=m=>{m=Math.max(0,Math.min(fin,m));let k=1;while(k<pts.length-1&&cum[k]<m)k++;const l=cum[k]-cum[k-1],t=l>0?(m-cum[k-1])/l:0;return [pts[k-1][0]+t*(pts[k][0]-pts[k-1][0]),pts[k-1][1]+t*(pts[k][1]-pts[k-1][1])]};
 const pasos=[];
 for(let i=0;i<pts.length;i++){
  // por el tramo y no por sus puntos: en la carretera recta hay uno cada 100 m
  const largo=i?cum[i]-cum[i-1]:0;
  if(dist(pts[i],DONAGARAI)>largo+45)continue;
  for(let m=i?cum[i-1]:0;m<=cum[i];m+=5){
   const d=dist(en(m),DONAGARAI);if(d>45)continue;
   const g=pasos[pasos.length-1];
   if(!g||m-g.ultimo>120)pasos.push({d,m,ultimo:m});
   else{g.ultimo=m;if(d<g.d){g.d=d;g.m=m}}
  }
 }
 const rumbo=(a,b)=>bearingBetween(en(a),en(b)),entre=(x,a,b)=>x>=a&&x<=b;
 let cambia=false;
 for(const p of pasos){
  // el codo: donde mas dobla, a menos de 50 m del nodo
  let codo=null,mas=0;
  for(let m=p.m-50;m<=p.m+50;m+=4){
   if(m<50||m>fin-50)continue;
   const g=Math.abs(difRumbo(rumbo(m+4,m+24),rumbo(m-24,m-4)));
   if(g>mas){mas=g;codo=m}
  }
  if(codo===null||mas<25)continue;   // el resto lo deciden los rumbos de entrada y salida
  const entra=rumbo(codo-60*sentido,codo-15*sentido),va=rumbo(codo+15*sentido,codo+60*sentido);
  const lado=entre(entra,65,110)&&entre(va,10,50)?'izquierda':entre(entra,185,232)&&entre(va,250,292)?'derecha':null;
  if(!lado)continue;
  if(lista.some(j=>j.cruce&&!j.mantente&&j.direction===lado&&Math.abs(j.along-codo)<=45))continue;
  let i=1;while(i<pts.length-1&&cum[i]<codo)i++;
  if(i>1&&codo-cum[i-1]<cum[i]-codo)i--;
  lista=lista.filter(j=>j.cruce||Math.abs(j.along-cum[i])>45);   // la «curva» que hacia de aviso
  lista.push({i,point:pts[i],along:cum[i],direction:lado,hacia:lado,angle:Math.round(Math.abs(difRumbo(va,entra))),cruce:true,
   mantente:false,retorno:false,manual:true,...(sentido<0?{reves:true}:{})});
  cambia=true;
 }
 if(cambia)lista.sort((a,b)=>sentido*(a.along-b.along));
 return lista;
}
// EL LADO CONTRARIO (27 dic 2026). Repasados los 10.254 avisos de las rutas publicadas, unas decenas mandaban a la derecha
// donde el trazado dobla a la izquierda, o al reves: el codo se media en un punto y el aviso acababa contado en otro. El
// trazado es lo que hay que seguir y tiene la ultima palabra. Se suma el giro metro a metro -por los extremos, una herradura
// de 190 grados parece de 170 al otro lado- en tres ventanas, y se mira ademas
// de por donde llegas a por donde sales en cuatro: solo si LAS SIETE dicen el otro lado con LADO_MIN o mas.
// Por encima de LADO_MAX es una ida y vuelta o un pico del GPS, y ahi no se sabe: no se toca. «Sigue por…» tampoco, que ese
// lado es el del ramal que se coge. Si al lado ya hay un aviso con el lado bueno, el malo sobra.
const LADO_MIN=35,LADO_MAX=165,LADO_VENTANAS=[18,25,35],LADO_VECINO_M=30;
function corrigeLados(lista,pts,cum,sentido){
 if(!Array.isArray(lista)||pts.length<3)return lista;
 const fin=cum[pts.length-1];
 const en=m=>{let a=0,b=pts.length-1;while(b-a>1){const c=(a+b)>>1;if(cum[c]<m)a=c;else b=c}const l=cum[b]-cum[a],t=l>0?(m-cum[a])/l:0;return [pts[a][0]+t*(pts[b][0]-pts[a][0]),pts[a][1]+t*(pts[b][1]-pts[a][1])]};
 const suma=(m,w)=>{
  let s=0,antes=null;
  for(let z=-w;z<=w-6;z+=3){const r=bearingBetween(en(m+z*sentido),en(m+(z+6)*sentido));if(antes!==null)s+=difRumbo(r,antes);antes=r}
  return s;
 };
 // la segunda medida: de por donde llegas a por donde sales, dejando fuera el codo
 const extremos=(m,w)=>difRumbo(bearingBetween(en(m+w*sentido),en(m+(w+20)*sentido)),bearingBetween(en(m-(w+20)*sentido),en(m-w*sentido)));
 const lados={izquierda:-1,derecha:1},sobran=new Set();
 const lado=j=>lados[j.direction]||(j.direction==='vuelta'&&!j.retorno?lados[j.hacia]:0)||0;
 const cambios=[];
 for(const j of lista){
  const nuestro=lado(j);
  if(!nuestro||j.manual||j.mantente||j.rotonda||j.deFrente||j.retorno||j.along<41||j.along>fin-41)continue;
  const giros=LADO_VENTANAS.map(w=>suma(j.along,w));
  if(!giros.every(g=>g*nuestro<=-LADO_MIN)||Math.abs(giros[0])>LADO_MAX||Math.abs(giros[1])>LADO_MAX)continue;
  if(![4,8,14,20].every(w=>extremos(j.along,w)*nuestro<=-LADO_MIN))continue;
  if(lista.some(q=>q!==j&&!sobran.has(q)&&lado(q)===-nuestro&&Math.abs(q.along-j.along)<LADO_VECINO_M))sobran.add(j);
  else cambios.push([j,nuestro>0?'izquierda':'derecha',Math.round(Math.abs(giros[1]))]);
 }
 for(const [j,bueno,grados] of cambios){j.direction=bueno;j.hacia=bueno;j.angle=grados}
 return sobran.size?lista.filter(j=>!sobran.has(j)):lista;
}
// EL RAMAL QUE NO ESTA EN OPENSTREETMAP (27 dic 2026, solo la Pro). En Mendibil, km 5,22, hay dos caminos a la derecha y
// nuestro mapa solo conocia uno: decia «curva», y la Pro callaba. El mapa oficial del IGN si tiene el otro, y unos 600 mas
// que salen de las rutas publicadas. Con uno de esos ramales DELANTE (menos de 120 grados):
//  - la ruta dobla 45 grados o mas: «gira a la…» (si habia una «curva», pasa a ser ese giro);
//  - dobla entre 25 y 45 y el ramal va mas recto que la ruta: «sigue por la…».
// Si ya hay un cruce a 45 m, manda ese. Va antes de las correcciones a mano, que siguen teniendo la ultima palabra.
const RAMAL_OFICIAL_M=15,RAMAL_OFICIAL_CRUCE_M=45;
function completaRamalesOficiales(lista,pts,cum,sentido){
 if(typeof ramalesOficiales==='undefined'||!Array.isArray(ramalesOficiales)||!ramalesOficiales.length||pts.length<3)return lista;   // el typeof: las pruebas de integracion recortan sin la variable
 const fin=cum[pts.length-1];
 const en=m=>{m=Math.max(0,Math.min(fin,m));let a=0,b=pts.length-1;while(b-a>1){const c=(a+b)>>1;if(cum[c]<m)a=c;else b=c}const l=cum[b]-cum[a],t=l>0?(m-cum[a])/l:0;return [pts[a][0]+t*(pts[b][0]-pts[a][0]),pts[a][1]+t*(pts[b][1]-pts[a][1])]};
 const rumbo=(a,b)=>bearingBetween(en(a),en(b));
 const lats=pts.map(p=>p[0]),lons=pts.map(p=>p[1]);
 const caja=[Math.min(...lats)-.0003,Math.min(...lons)-.0003,Math.max(...lats)+.0003,Math.max(...lons)+.0003];
 let cambia=false;
 for(const q of ramalesOficiales){
  if(q[0]<caja[0]||q[1]<caja[1]||q[0]>caja[2]||q[1]>caja[3])continue;
  const pasos=[];
  for(let i=1;i<pts.length;i++){
   const largo=cum[i]-cum[i-1];
   if(Math.abs(pts[i][0]-q[0])*111195>largo+RAMAL_OFICIAL_M||dist(pts[i],q)>largo+RAMAL_OFICIAL_M)continue;
   for(let m=cum[i-1];m<=cum[i];m+=4){
    const d=dist(en(m),q);if(d>RAMAL_OFICIAL_M)continue;
    const g=pasos[pasos.length-1];
    if(!g||m-g.ultimo>60)pasos.push({m,d,ultimo:m});else{g.ultimo=m;if(d<g.d){g.d=d;g.m=m}}
   }
  }
  for(const {m} of pasos){
   if(m<40||m>fin-40)continue;
   if(lista.some(j=>(j.cruce||j.retorno)&&Math.abs(j.along-m)<=RAMAL_OFICIAL_CRUCE_M))continue;
   const ramal=difRumbo(q[2],rumbo(m-32*sentido,m-8*sentido));
   if(Math.abs(ramal)>=120)continue;
   let gira=0;
   for(const w of [8,15,25]){
    const g=difRumbo(rumbo(m+w*sentido,m+(w+20)*sentido),rumbo(m-(w+20)*sentido,m-w*sentido));
    if(Math.abs(g)>Math.abs(gira))gira=g;
   }
   const giro=Math.abs(gira)>=45,sigue=!giro&&Math.abs(gira)>=25&&Math.abs(ramal)<Math.abs(gira)-15;
   if(!giro&&!sigue)continue;
   const curva=lista.find(j=>Math.abs(j.along-m)<=40);
   let i=1;while(i<pts.length-1&&cum[i]<m)i++;
   if(i>1&&m-cum[i-1]<cum[i]-m)i--;
   if(curva)i=curva.i;
   if(Math.abs(cum[i]-m)>45)continue;
   const lado=curva&&curva.hacia?curva.hacia:gira<0?'izquierda':'derecha';
   lista=lista.filter(j=>j!==curva);
   lista.push({i,point:pts[i],along:cum[i],direction:lado,hacia:lado,angle:Math.round(Math.abs(gira)),cruce:true,mantente:sigue,
    ...(sigue?{noRecto:true}:{}),retorno:false,oficial:true,...(sentido<0?{reves:true}:{})});
   cambia=true;
  }
 }
 if(cambia)lista.sort((a,b)=>sentido*(a.along-b.along));
 return lista;
}
// Mallukitoko. El autor confirmó que tomó por error el ramal izquierdo
// y volvió al cruce. Coincidencia exacta con las dos versiones publicadas,
// sin tocar grabaciones, GPX importados ni futuras variantes del recorrido.
function puntoMallukitoko(p,lat,lon){return p?.[0]===lat&&p[1]===lon}
function entradaMallukitoko(p){return puntoMallukitoko(p,43.264419,-2.522961)}
function salidaMallukitoko(p){return puntoMallukitoko(p,43.264449,-2.523044)}
function trazadoRevisado(slug,pts){
 if(slug!=='mallukitoko'||!Array.isArray(pts))return pts;
 const k=pts.findIndex(entradaMallukitoko);
 if(k<1||!puntoMallukitoko(pts[k+1],43.264421,-2.523301))return pts;
 const fin=puntoMallukitoko(pts[k+2],43.264428,-2.52312)?k+3:k+2;
 if(!salidaMallukitoko(pts[fin])||fin>=pts.length-1)return pts;
 return pts.slice(0,k+1).concat(pts.slice(fin));
}
function cruceMallukitoko(lista,pts,cum,reves){
 if(!lista||typeof chosen!=='number'||typeof tracks==='undefined'||tracks[chosen]?.href!=='mallukitoko.html')return lista;
 const i=pts.findIndex(entradaMallukitoko);
 if(i<1||!salidaMallukitoko(pts[i+1])||!pts[i+2])return lista;
 // El nodo del mapa puede clasificarlo como curva hacia el lado contrario
 // incluso sin el retroceso. Sustituir solo la maniobra de esta bifurcación.
 const cerca=j=>Math.abs(j.along-cum[i])<=15&&!j.rotonda;
 const anterior=lista.find(cerca);
 const lado=reves?'izquierda':'derecha';
 let b=i+1;
 while(b<pts.length-1&&cum[b]-cum[i]<25)b++;
 const angulo=difRumbo(bearingBetween(pts[i],pts[b]),bearingBetween(pts[i-1],pts[i]));
 if(angulo<=0||angulo>90)return lista;
 const giro={i,point:pts[i],along:cum[i],direction:lado,hacia:lado,angle:Math.round(angulo),
  cruce:true,mantente:!reves,retorno:false,manual:true,reves};
 if(anterior?.nodo)giro.nodo=anterior.nodo;
 return lista.filter(j=>!cerca(j)).concat(giro).sort((a,b)=>reves?b.along-a.along:a.along-b.along);
}
// ZIGZAG (16 dic 2026, marca ✋ del autor en Elorrio, en coche): «me dice izquierda, pero seguido hay que
// girar derecha, ya que casi va de frente»; queria «izquierda y enseguida a la derecha». A 25 m de la
// izquierda hay un cruce de cuatro calles y la salida tuerce 25° a la derecha: decideCruce lo da por
// seguir la calle (no hay rama de frente y la otra es una izquierda cerrada) y callaba. Tras un «gira» a
// un lado, un cruce de verdad a muy pocos metros donde la ruta tuerce al lado CONTRARIO -y hay otra rama
// hacia el primer lado, por donde uno se equivocaria siguiendo el giro- se dice tambien. Los metros son
// geometria (que dos cruces sean una sola maniobra), no tiempo: cuando hablar lo decide el servicio.
// Medido en las 82 rutas: 27 avisos nuevos, ninguno quitado; con 50 m y 15° eran 91.
const ZIGZAG_M=25,ZIGZAG_GIRO=20;
function zigzagTrasGiro(pv,cruce,ruta,metro){
 if(!pv||!pv.cruce||pv.mantente||(pv.direction!=='izquierda'&&pv.direction!=='derecha')||!Array.isArray(cruce?.[2]))return null;
 const ramas=cruce[2].flat();
 if(ramas.length<3||!(metro-pv.along>0&&metro-pv.along<=ZIGZAG_M))return null;
 const rel=r=>((r%360)+540)%360-180;
 const llega=bearingBetween(ruta.llegada,cruce),giro=rel(bearingBetween(cruce,ruta.d25)-llega);
 const lado=giro>0?'derecha':'izquierda';
 if(lado===pv.direction||Math.abs(giro)<ZIGZAG_GIRO)return null;
 if(!ramas.some(r=>{const x=rel(r-llega);return Math.abs(x)>=45&&Math.abs(x)<=135&&(x>0?'derecha':'izquierda')!==lado}))return null;
 return {grados:Math.abs(giro),lado,mantente:false,recto:true,zigzag:true};
}
// Cada fila fija la ruta, sentido, versión (puntos y metros) y tres referencias
// [índice, metros, rumbo al llegar, rumbo al salir] en el sentido indicado.
// Solo estas seis pasadas comparten la entrada Y el sendero del hayedo.
// Ver docs/fichas/T07-ramales-garai.md. No extrapolar por proximidad.
const PASOS_HAYEDO={
 'axmakurandikoa.html':{sentido:1,n:1120,metros:26093,pasos:[[243,4656,243,257],[247,4694,267,225],[248,4764,225,236]]},
 'garaimatiena.html':{sentido:1,n:1392,metros:30839,pasos:[[227,4589,240,280],[228,4604,280,262],[233,4650,222,227]]},
 'iturrizuri.html':{sentido:-1,n:674,metros:10234,pasos:[[345,4785,261,270],[344,4762,270,256],[341,4723,234,223]]},
 'sancristobal.html':{sentido:1,n:1166,metros:26937,pasos:[[199,4782,253,293],[201,4802,262,223],[202,4844,223,227]]},
 'zenarruza.html':{sentido:-1,n:1299,metros:30506,pasos:[[1150,26723,245,278],[1149,26707,278,255],[1147,26684,218,226]]},
 'zengotitagarai.html':{sentido:1,n:1451,metros:30941,pasos:[[246,5282,258,264],[247,5326,264,222],[250,5361,221,238],[291,5836,226,247]]},
};
function ramalesGarai(lista,pts,cum,sentido=1){
 if(!lista||typeof chosen!=='number'||typeof tracks==='undefined')return lista;
 const href=tracks[chosen]?.href,r=PASOS_HAYEDO[href];
 if(!r||sentido!==r.sentido||pts.length!==r.n||Math.abs(cum[r.n-1]-r.metros)>3)return lista;
 const coincide=([i,m,llega,sale])=>Math.abs(cum[i]-m)<2&&
  Math.abs(difRumbo(bearingBetween(pts[i-sentido],pts[i]),llega))<5&&
  Math.abs(difRumbo(bearingBetween(pts[i],pts[i+sentido]),sale))<5;
 if(!r.pasos.every(coincide))return lista;
 // Se indica la secuencia completa ANTES del giro. Una flecha lateral
 // aquí llevaría a coger un ramal demasiado pronto.
 const avisos=[[r.pasos[0][0],'Entra en el hayedo y allí toma el sendero de la izquierda']];
 if(href==='zengotitagarai.html')avisos.push(
  [250,'Sigue el sendero junto a la primera fila de hayas'],
  [291,'Cruza la parrilla y luego gira a la izquierda al pinar']
 );
 const resultado=lista.slice();
 for(const [i,frase] of avisos){
  const cerca=resultado.filter(j=>Math.abs(j.along-cum[i])<=15);
  const previo=cerca[0];
  if(cerca.length>1||previo&&(previo.i!==i||previo.manual||previo.rotonda||previo.retorno||previo.hito))continue;
  const aviso={i,point:pts[i],along:cum[i],angle:0,cruce:true,manual:true,deFrente:true,frase};
  if(sentido<0)aviso.reves=true;
  // El seguimiento del ramal continúa activo sin heredar el lado antiguo.
  if(previo?.ramales)aviso.ramales=previo.ramales;
  if(previo)resultado[resultado.indexOf(previo)]=aviso;
  else resultado.push(aviso);
 }
 return resultado.sort((a,b)=>sentido*(a.i-b.i));
}
// Osma, 1 de enero de 2027. Estas cuatro rutas BAJAN en el sentido
// publicado. Solo en sentido inverso entran desde Trabakua en la pista.
// Comprobar ambos brazos lejos de la boca, donde se separan de la general.
function entradaPistaOsma(lista,pts,cum){
 if(!lista||typeof chosen!=='number'||typeof tracks==='undefined')return lista;
 const paso={
  'axmakuriturrizuri.html':[763,691,13024],
  'exigente.html':[1706,1632,37530],
  'garaimaguna.html':[1566,1494,31611],
  'zenarruza.html':[1299,1267,29631]
 }[tracks[chosen]?.href];
 if(!paso||pts.length!==paso[0])return lista;
 const [,i,m]=paso;
 if(Math.abs(cum[i]-m)>2||lista.some(j=>Math.abs(j.along-cum[i])<=40))return lista;
 const brazo=(metros)=>{
  const objetivo=cum[i]+metros;
  let k=i;
  while(k>0&&cum[k-1]>=objetivo)k--;
  while(k<pts.length-1&&cum[k]<objetivo)k++;
  if(!k||cum[k]<objetivo||cum[k]<=cum[k-1])return NaN;
  const t=(objetivo-cum[k-1])/(cum[k]-cum[k-1]);
  const q=[0,1].map(n=>pts[k-1][n]+t*(pts[k][n]-pts[k-1][n]));
  return bearingBetween(pts[i],q);
 };
 for(const distancia of [100,140]){
  if(!(Math.abs(difRumbo(brazo(distancia),0))<24&&Math.abs(difRumbo(brazo(-distancia),243))<=12))return lista;
 }
 const angle=Math.round(difRumbo(brazo(-100),brazo(100)+180));
 const giro={i,point:pts[i],along:cum[i],angle,cruce:true,manual:true,reves:true,direction:'derecha',hacia:'derecha'};
 return lista.concat(giro).sort((a,b)=>b.along-a.along);
}
function computeJunctions(){
 const pts=routePoints,n=pts.length;
 const cum=[0];for(let k=1;k<n;k++)cum[k]=cum[k-1]+dist(pts[k-1],pts[k]);
 const idx=n>=3?espaciaParaGiros(pts):pts.map((_,k)=>k),m=idx.length;
 const aRuta=(j,k)=>Object.assign({},j,{i:k,along:cum[k]});
 // null = sin calcular (entonces se le da la vuelta a la ida, como antes);
 // [] = calculada y sin ningun aviso, que al reves puede pasar.
 let ida=[],vuelta=null;
 try{
  routePoints=idx.map(k=>pts[k]);
  calculaCrucesDe();
  ida=junctions.map(j=>aRuta(j,idx[j.i]));
  if(m>=3){
   routePoints=routePoints.slice().reverse();
   calculaCrucesDe();
   vuelta=junctions.map(j=>Object.assign(aRuta(j,idx[m-1-j.i]),{reves:true}));
  }
 }finally{routePoints=pts}
 // Indicaciones comprobadas en el trazado detallado publicado de Asuntza.
 // Las distancias e índices evitan trasladarlas a otra versión del recorrido.
 if(typeof chosen==='number'&&typeof tracks!=='undefined'&&tracks[chosen]?.href==='asuntzabira.html'&&n===809){
  const bifurcacion=ida.findIndex(j=>j.i===210&&j.cruce&&j.mantente&&j.noRecto&&j.direction==='derecha');
  if(bifurcacion>=0&&Math.abs(ida[bifurcacion].along-4792)<10){
   ida.splice(bifurcacion,1);
  }
  const iAsuntza=326;
  if(Math.abs(cum[iAsuntza]-7120)<15&&!ida.some(j=>Math.abs(j.along-cum[iAsuntza])<25)){
   ida.push({i:iAsuntza,point:pts[iAsuntza],along:cum[iAsuntza],deFrente:true,angle:0,cruce:true});
   ida.sort((a,b)=>a.i-b.i);
  }
 }
 const nudos=nudosDe(pts,cum),extremos=nudosDeExtremos(pts,cum);
 ida=quitaCurvasDeNudos(ida,nudos,extremos);
 if(vuelta)vuelta=quitaCurvasDeNudos(vuelta,nudos,extremos);
 aplicaHitosDeAviso(ida);
 if(vuelta)aplicaHitosDeAviso(vuelta);
 confirmaRamalWeb.reinicia();
 // Primero las tandas del mismo lado y DESPUES los que caen en el mismo
 // sitio. Al reves no: quitando uno, una tanda de tres se quedaba en dos,
 // dejaba de ser tanda y volvian a sonar dos avisos donde antes sonaba uno.
 const limpia=l=>juntaAvisosDelMismoSitio(juntaAvisosPegados(l.filter(j=>!j.entradaLateral)));
 junctions=limpia(ida);routeCumulative=cum;
 junctionsReves=vuelta?limpia(vuelta):null;
 junctions=completaOsmaConfirmado(junctions,pts,cum,1);
 if(junctionsReves)junctionsReves=completaOsmaConfirmado(junctionsReves,pts,cum,-1);
 if(typeof completaElorrioConfirmado==='function'){
  junctions=completaElorrioConfirmado(junctions,pts,cum,1);
  if(junctionsReves)junctionsReves=completaElorrioConfirmado(junctionsReves,pts,cum,-1);
  junctions=completaRamalesOficiales(junctions,pts,cum,1);
  if(junctionsReves)junctionsReves=completaRamalesOficiales(junctionsReves,pts,cum,-1);
  junctions=completaDonagarai(junctions,pts,cum,1);
  if(junctionsReves)junctionsReves=completaDonagarai(junctionsReves,pts,cum,-1);
  junctions=corrigeLados(junctions,pts,cum,1);
  if(junctionsReves)junctionsReves=corrigeLados(junctionsReves,pts,cum,-1);
 }
 if(typeof apartesActivos==='function'&&apartesActivos()){
  const apartes=apartesDe(pts,cum);
  junctions=quitaApartes(junctions,apartes);
  if(junctionsReves)junctionsReves=quitaApartes(junctionsReves,apartes);
 }
 if(typeof aplicaAvisosManuales==="function")aplicaAvisosManuales(cum);   // el typeof: las pruebas de integracion recortan esta funcion sin la otra
 if(typeof cruceMallukitoko==='function'){
  junctions=cruceMallukitoko(junctions,pts,cum,false);
  junctionsReves=cruceMallukitoko(junctionsReves,pts,cum,true);
 }
 if(typeof filtraMicroapartes==='function'){
  junctions=filtraMicroapartes(junctions,pts,cum,crucesOsm,rotondasOsm);
  if(junctionsReves)junctionsReves=filtraMicroapartes(junctionsReves,pts,cum,crucesOsm,rotondasOsm);
 }
 if(typeof entradaPistaOsma==='function')junctionsReves=entradaPistaOsma(junctionsReves,pts,cum);
 if(typeof ramalesGarai==='function'){
  junctions=ramalesGarai(junctions,pts,cum,1);
  junctionsReves=ramalesGarai(junctionsReves,pts,cum,-1);
 }
 // Con la ruta general y esperando al fino no se avisa de nada (ver rutaFinaPendiente en 03-rutas.js).
 if(typeof esperandoRutaFina==='function'&&esperandoRutaFina()){junctions=[];junctionsReves=null}
 junctionWarned.clear();junctionZoomOnce.clear();
 if(typeof updateDirectionArrows==='function')updateDirectionArrows();
 if(typeof pintaGirosRuta==='function')pintaGirosRuta();
 enviaGirosNativos();
 // Indicaciones con mapa (solo la Pro, con su interruptor): ver 08d-mapa.js.
 if(typeof indicacionesMapa==='function')indicacionesMapa();
}
// CORRECCIONES POR RUTA (3 dic 2026). El autor: «no puedo estar en todas las rutas» y «arreglamos y rompemos
// por otro lado». Un aviso que falta o sobra en UN sitio de UNA ruta, y que ninguna regla global puede
// resolver sin tocar otros cuarenta (un camino que no esta en OSM, una curva suave con cruce en el campo), se
// corrige aqui, como el editor de rutas de Garmin: se AÑADE o se QUITA, por kilometro, solo en esa ruta y se
// aplica DESPUES de las reglas y de la limpieza. Las reglas globales siguen para arreglar clases enteras.
function aplicaAvisosManuales(cum){
 if(typeof avisosManuales==='undefined'||!avisosManuales||!avisosManuales.rutas)return;
 const href=typeof chosen==='number'&&typeof tracks!=='undefined'&&tracks[chosen]?tracks[chosen].href:null;
 const m=href?avisosManuales.rutas[href.replace(/\.html$/,'')]:null;
 if(!m)return;
 const pts=routePoints,n=pts.length;
 // el vertice mas cercano al kilometro (el servicio de Android cuenta el aviso desde el indice del punto)
 const iDe=km=>{let k=1;while(k<n-1&&cum[k]<km*1000)k++;return k>1&&km*1000-cum[k-1]<cum[k]-km*1000?k-1:k};
 // Marcas de curva del autor. Solo ida, antes de añadir los giros manuales.
 if(Array.isArray(m.curvasSobrantesIdaPro)){
  junctions=junctions.flatMap(j=>{
   if(!j.curvaNueva||j.cruce||j.rotonda||j.manual||j.hito||j.retorno)return [j];
   const q=m.curvasSobrantesIdaPro.find(x=>x.lado===j.direction&&Math.abs(j.along-x.km*1000)<=3);
   if(!q)return [j];
   if(typeof q.frase!=='string'||!q.frase.trim())return [];
   // Conservar el punto sin heredar la flecha lateral ni el tipo de curva.
   return [{i:j.i,point:pts[j.i],along:j.along,angle:0,cruce:true,manual:true,deFrente:true,frase:q.frase.trim().slice(0,60)}];
  });
 }
 const quita=(lista,q)=>lista.filter(j=>!(Math.abs(j.along-q.km*1000)<=(q.margen||40)));
 for(const q of (m.quitar||[]).concat(typeof apartesActivos==='function'&&apartesActivos()?m.apartes||[]:[])){
  if(!Number.isFinite(q.km))continue;
  junctions=quita(junctions,q);
  if(Array.isArray(junctionsReves))junctionsReves=quita(junctionsReves,q);
 }
 for(const a of m.anadir||[]){
  if(!Number.isFinite(a.km)||(a.lado!=='derecha'&&a.lado!=='izquierda'))continue;
  if(a.km*1000<=0||a.km*1000>=cum[n-1])continue;
  const k=iDe(a.km),grados=Number.isFinite(a.grados)?a.grados:30;
  // «hito»: la frase que se dice antes del giro («Dejamos el asfalto. En 60 metros, gira a la derecha»); «hitoReves» es la de quien
  // va al reves («Entramos de pista a asfalto»). El servicio de Android y la pagina ya sabian decir un hito.
  const aviso=(lado,hito)=>Object.assign({i:k,point:pts[k],along:cum[k],direction:lado,hacia:lado,angle:Math.round(grados),cruce:true,mantente:a.mantente===true,...(a.mantente===true&&a.noRecto===true?{noRecto:true}:{}),retorno:false,manual:true},typeof hito==='string'&&hito.trim()?{hito:hito.trim().slice(0,45)}:{},typeof window!=='undefined'&&window.TrabakutikMapa&&typeof a.frase==='string'&&a.frase.trim()?{frase:a.frase.trim().slice(0,60)}:{});
  // «frase» (solo la Pro, 28 dic 2026): lo UNICO que se dice en ese aviso, sin lado: «Continúa por este camino». El autor: «simplemente di
  // continúa por este camino». La pública no la ve y dice lo de siempre.
  // «mantente»:true añade «Sigue recto por la derecha/izquierda» (hay un cruce al otro lado y tu camino sigue) en vez de «Gira a la...»
  // «noRecto»:true lo deja en «Sigue por la izquierda». «soloIda»:true no lo pone al reves: un ramal que a la ida se abre delante,
  // al volver queda a la espalda y no confunde (27 dic 2026)
  // si ya hay un aviso a 25 m (un cruce de verdad, con sus ramas) manda ese: la correccion no lo reemplaza
  if(!junctions.some(j=>Math.abs(j.along-cum[k])<=25))junctions=junctions.concat([aviso(a.lado,a.hito)]).sort((p,q)=>p.along-q.along);
  if(Array.isArray(junctionsReves)&&a.soloIda!==true){
   const inv=a.lado==='derecha'?'izquierda':'derecha';
   if(!junctionsReves.some(j=>Math.abs(j.along-cum[k])<=25))junctionsReves=junctionsReves.concat([Object.assign(aviso(inv,a.hitoReves),{reves:true})]).sort((p,q)=>q.along-p.along);
  }
 }
}
// CUATRO AVISOS EN NOVENTA METROS NO SON CUATRO AVISOS. En un enlace de
// carretera -el de Osma bajando a Miravalles- cada nodo de OSM soltaba el
// suyo, y en el km 4,75-4,84 de una ruta del autor salian CUATRO «gira a la
// izquierda» seguidos (59, 113, 38 y 84 grados). El lo conto el 23 de
// noviembre de 2026: «ese aviso se ha amontonado cuatro, cinco veces».
//
// No es un fallo de cada aviso: cada uno, por separado, esta bien calculado.
// Es que no caben. El primer aviso de un cruce sale hasta 90 m antes y la voz
// hasta 200: con dos cruces a 40 m, el segundo empieza a hablar antes de que
// acabe el primero y lo unico que se entiende es «izquierda, izquierda,
// izquierda». Se queda UNO: el del giro mas grande, que es el que se nota y
// el que hay que acertar.
//
// Las rotondas NO se juntan ni se dejan juntar: su aviso lleva el numero de
// salida, que es informacion que no esta en ningun otro.
const AVISOS_JUNTOS_M=60,AVISOS_JUNTOS_MIN=3;
// Y DESPUES, LOS QUE CAEN EN EL MISMO SITIO (23 nov 2026). Dos avisos a menos
// de MISMO_SITIO_M no son dos decisiones: es el mismo punto contado dos
// veces. Medido en las 75 rutas: 24 parejas, y algunas se contradicen -en
// baldaburuakarregi km 16,28, «curva derecha 153°» y «curva izquierda 179°»
// en el mismo metro-. Ni andando caben dos frases en cinco metros: a 4,5
// km/h son cuatro segundos y una frase tarda tres; en bici, un segundo.
// Se queda el giro mas grande, que es la maniobra de verdad. Una rotonda no
// se junta nunca, por su numero de salida, y esto corre DESPUES de juntar
// las tandas del mismo lado: al reves, quitar uno dejaba una tanda de tres
// en dos, dejaba de ser tanda y volvian a sonar dos donde sonaba uno.
const MISMO_SITIO_M=5;
// GIROS GEMELOS (16 dic 2026, Elorrio): dos «gira» del mismo lado en dos NODOS distintos a 5,3 m se oian
// «gira a la izquierda y enseguida a la izquierda», y tapaban el «y enseguida a la derecha» del zigzag.
// Es el fallo de los nodos pegados (CLAUDE.md, 29 nov 2026). Solo giros llanos del mismo lado: mezclar
// curvas y cruces a 8 m quitaba 68 avisos en 32 rutas; asi son 12, todos con su gemelo a 6-8 m.
const MISMO_LADO_M=8;
const giroLlano=j=>!!j&&j.cruce&&!j.mantente&&!j.sigue&&!j.curvaNueva&&!j.deFrente&&!j.rotonda&&(j.direction==='izquierda'||j.direction==='derecha');
const girosGemelos=(a,b)=>giroLlano(a)&&giroLlano(b)&&a.direction===b.direction&&!!a.nodo&&!!b.nodo&&a.nodo!==b.nodo;
function juntaAvisosDelMismoSitio(lista){
 if(!Array.isArray(lista)||lista.length<2)return lista;
 const out=[];
 for(let i=0;i<lista.length;){
  let f=i+1;
  while(f<lista.length&&lista[f]&&lista[f-1]&&!lista[f].rotonda&&!lista[f-1].rotonda
     &&(Math.abs(lista[f].along-lista[f-1].along)<MISMO_SITIO_M
      ||(Math.abs(lista[f].along-lista[f-1].along)<MISMO_LADO_M&&girosGemelos(lista[f-1],lista[f]))))f++;
  const juntos=lista.slice(i,f);
  out.push(juntos.length>1
   ?juntos.reduce((a,b)=>Math.abs(b.angle||0)>Math.abs(a.angle||0)?b:a)
   :juntos[0]);
  i=f;
 }
 return out;
}
function juntaAvisosPegados(lista){
 if(!Array.isArray(lista)||lista.length<AVISOS_JUNTOS_MIN)return lista;
 // El lado QUE SE OYE, no el de dentro: en una herradura «direction» es
 // «vuelta» para las dos manos, y juntando por ahi una herradura a la
 // izquierda se comia otra a la derecha a 50 m.
 const mano=x=>x.hacia||x.direction;
 const pegado=(a,b)=>a&&b&&!a.rotonda&&!b.rotonda&&mano(a)===mano(b)&&Math.abs(b.along-a.along)<AVISOS_JUNTOS_M;
 const out=[];
 for(let i=0;i<lista.length;){
  let f=i+1;
  while(f<lista.length&&pegado(lista[f-1],lista[f]))f++;
  const racha=lista.slice(i,f);
  // DOS SE DISTINGUEN; TRES YA NO. Una pareja a 40 m son dos decisiones y
  // las dos se dicen (caso 13 de cruces-dificiles, de la revision con GPT).
  // Lo que no se entiende es la tanda: se queda el giro mas grande, que es
  // el que se nota y el que hay que acertar.
  if(racha.length>=AVISOS_JUNTOS_MIN)out.push(racha.reduce((a,b)=>Math.abs(b.angle||0)>Math.abs(a.angle||0)?b:a));
  else out.push(...racha);
  i=f;
 }
 return out;
}
function detectaCurvasDelTrack(pts,cum){
 const indices=[];
 for(let i=0;i<pts.length;i++){
  const anterior=indices[indices.length-1];
  if(anterior===undefined||cum[i]!==cum[anterior])indices.push(i);
 }
 const metros=k=>cum[indices[k]];
 const curvas=[];
 let antes=0,despues=1,pico=null;
 for(let k=1;k<indices.length-1;k++){
  const actual=metros(k);
  while(antes+1<k&&actual-metros(antes+1)>=12)antes++;
  despues=Math.max(despues,k+1);
  while(despues<indices.length&&metros(despues)-actual<12)despues++;
  if(despues===indices.length)break;
  if(actual-metros(antes)<12)continue;
  const i=indices[k],point=pts[i];
  const giro=difRumbo(bearingBetween(point,pts[indices[despues]]),bearingBetween(pts[indices[antes]],point));
  const angle=Math.abs(giro),hacia=giro>0?'derecha':'izquierda';
  if(pico&&(angle<60||pico.hacia!==hacia)){curvas.push(pico);pico=null}
  if(angle>=60&&(!pico||angle>pico.angle)){
   pico={i,point,along:cum[i],direction:hacia,hacia,angle,cruce:false,curvaNueva:true};
  }
 }
 if(pico)curvas.push(pico);
 return curvas;
}
function calculaCrucesDe(){
 resetJunctionView();
 junctions=[];junctionWarned.clear();junctionZoomOnce.clear();
 routeCumulative=[0];
 for(let k=1;k<routePoints.length;k++)routeCumulative[k]=routeCumulative[k-1]+dist(routePoints[k-1],routePoints[k]);
 if(routePoints.length<3){if(window.TrabakutikAndroid?.setJunctions)window.TrabakutikAndroid.setJunctions('[]');return;}
 const pts=routePoints;
 // Los cruces identificados admiten cambios de camino desde 45°.
 // Sin datos del cruce, solo se anuncian giros cerrados del trazado, desde
 // 85° sobre 12 m: las curvas suaves no producen una indicación.
 const VENTANA=12;
 const CRUCE_GIRO=45;
 // 130 GRADOS Y NO 85. Estuvo en 85 unos dias y el autor lo mando volver:
 // «cruces y curvas cerradas». Con 85 avisa de esquinas corrientes, que es
 // justo lo que el pidio quitar -«en realidad solo queria que me indicaran los
 // cruces no las curvas»-. Medido sobre 137,8 km de siete rutas: con 130 son
 // 218 avisos, uno cada 632 m, de los que 38 son curvas; con 85 son 276, uno
 // cada 499 m, y las curvas suben a 100. En la ruta de Lekeitio, 7 curvas
 // frente a 30. Antes de volver a bajarlo, preguntarselo.
 const CURVA_SOLA=130;
 // HORQUILLAS: LAS REVUELTAS EN ZETA DE LAS PISTAS. En 12 m una horquilla
 // apenas dobla 80 grados, asi que se callaba; y la de al lado SI avisaba, por
 // tener encima un cruce de OSM -donde basta con 45-. En la misma pista, una
 // hablaba y la otra no, y eso desconcierta andando. Lo autorizo el autor con
 // los numeros delante.
 // 160 GRADOS Y NO 150. Medido sobre las 72 rutas, 1600 km, con los cruces
 // publicados: hoy 1732 avisos, uno cada 924 m. Con 150 se van a 2088, uno
 // cada 766 m, un 21% mas; con 160 a 1961, uno cada 816 m, un 13% mas, que es
 // lo que el autor autorizo. La tabla entera, por si hay que mover el dial:
 //   150/40 -> 2088 (uno cada 766 m)   160/40 -> 1961 (816 m)
 //   150/30 -> 2027 (789 m)            160/30 -> 1920 (833 m)
 //   170/40 -> 1860 (860 m)            175/25 -> 1782 (898 m)
 // Las curvas corrientes no se enteran: un arco de radio 25 m solo dobla 92
 // grados en 40 m, y una S entra y sale con el mismo rumbo, asi que da 0.
 const HORQUILLA=160,VENTANA_HORQUILLA=40;
 const CERCA_CRUCE=25;
 // Un aviso por cruce y no uno por punto: la ruta deja varios puntos dentro
 // de los 25 m de un mismo nodo y el de 35 m de abajo no siempre los junta.
 // POR PASO, NO POR RUTA. Era un Set de toda la ruta, y si la ruta volvia a
 // pasar por el mismo cruce y alli cambiaba de camino, el segundo paso se
 // quedaba mudo, tambien en el servicio con la pantalla apagada. Medido sobre
 // las 72 rutas publicadas: 114 avisos de mas en 42 rutas al dejar avisar
 // otra vez (santaeufemia 35->47, intxorta 73->82). Ahora se guarda en que
 // punto de la ruta se aviso, y vale otra vez solo si DESDE ENTONCES la ruta
 // se ha alejado del nodo mas de SALIDA_CRUCE_M: eso es salir y volver a
 // entrar, un paso nuevo. No vale medirlo en metros recorridos -se probo con
 // 60 m-: una herradura alrededor del propio cruce recorre mas que eso sin
 // salir de sus 25 m y lo habria avisado dos veces.
 // Y se apunta SOLO si el aviso se queda en la lista. Antes se apuntaba al
 // decidir, y si despues el filtro de 35 m lo tiraba, el cruce quedaba
 // «dicho» sin aviso ninguno.
 const crucesDichos=new Map(),SALIDA_CRUCE_M=40;
 const haSalido=(cruce,desde,hasta)=>{
  for(let k=desde+1;k<hasta;k++)if(dist(pts[k],cruce)>SALIDA_CRUCE_M)return true;
  return false;
 };
 const CELDA=0.0006,rejCruces=new Map();
 for(const c of crucesOsm){
  const k=Math.floor(c[0]/CELDA)+'/'+Math.floor(c[1]/CELDA);
  let l=rejCruces.get(k);if(!l)rejCruces.set(k,l=[]);l.push(c);
 }
 // Medir a distancias fijas evita que la densidad de puntos del GPX
 // convierta una curva suave en un giro cerrado al simplificarla.
 const geometriaEn=(i,V)=>{
  const centro=pts[i];
  const muestra=paso=>{
   let j=i,recorrido=0;
   while(j+paso>=0&&j+paso<pts.length){
    const k=j+paso,d=dist(pts[j],pts[k]);
    if(d>0&&recorrido+d>=V){
     const t=(V-recorrido)/d;
     return [pts[j][0]+t*(pts[k][0]-pts[j][0]),pts[j][1]+t*(pts[k][1]-pts[j][1])];
    }
    recorrido+=d;j=k;
   }
   return recorrido>=V*0.7?pts[j]:null;
  };
  const a=muestra(-1),c=muestra(1);
  if(!a||!c)return null;
  const kx=Math.cos(centro[0]*R);
  const v1=[(centro[1]-a[1])*kx,centro[0]-a[0]],v2=[(c[1]-centro[1])*kx,c[0]-centro[0]];
  const norma=Math.hypot(...v1)*Math.hypot(...v2);
  if(!norma)return null;
  // «a» y «c» salen tambien: con ellos se saca POR DONDE LLEGAS y POR DONDE
  // SALES, que es lo que hay que comparar con las ramas del cruce.
  return {angle:Math.acos(Math.max(-1,Math.min(1,(v1[0]*v2[0]+v1[1]*v2[1])/norma)))*180/Math.PI,
   cross:v1[0]*v2[1]-v1[1]*v2[0],antes:a,despues:c};
 };
 // Devuelve EL CRUCE, no un si o un no: hacen falta sus ramas para decidir.
 const cruceEn=p=>{
  if(!crucesOsm.length)return null;
  const k0=Math.floor(p[0]/CELDA),k1=Math.floor(p[1]/CELDA);
  let mejor=null,suya=Infinity;
  for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){
   const l=rejCruces.get((k0+a)+'/'+(k1+b));if(!l)continue;
   for(const c of l){const d=dist(p,c);if(d<=CERCA_CRUCE&&d<suya){suya=d;mejor=c}}
  }
  return mejor;
 };
 // LAS HORQUILLAS SE MIDEN POR EL CAMBIO DE RUMBO, NO POR LA FORMA. Mirar la
 // forma desde 40 m -con geometriaEn- no sirve: en una zeta cuyos ramales se
 // separan, esos dos extremos quedan muy abiertos y el angulo sale pequeño.
 // Lo que define una horquilla es que el camino se dobla sobre si mismo: el
 // rumbo al entrar y el rumbo al salir son opuestos. Se compara eso en
 // VENTANA_HORQUILLA metros de camino.
 // Una S no cuenta -entra y sale casi con el mismo rumbo- y el ruido del GPS
 // tampoco, porque se va en un sentido y vuelve en el otro y se anula.
 // Una sola por horquilla: encontrada, se salta hasta su final.
 const rumboTramo=(a,b)=>Math.atan2((b[1]-a[1])*Math.cos(a[0]*R),b[0]-a[0])*180/Math.PI;
 const horquillas=new Map();
 // ¿Los puntos que quedan a 20 y a 60 m despues de i caen a menos de
 // RETORNO_M de lo andado en los 80 m anteriores? Uno solo no basta: una
 // herradura con las dos ramas pegadas tambien pasa cerca a los 20 m, y
 // medido en las 72 rutas eso eran 27 «da la vuelta» falsos de 37.
 const RETORNO_M=6;
 const sobreLoAndado=(i,q)=>{
  const kx=111195*Math.cos(q[0]*R),ky=111195;
  for(let a=i;a>0&&routeCumulative[i]-routeCumulative[a]<80;a--){
   const A=pts[a-1],B=pts[a],ax=(A[1]-q[1])*kx,ay=(A[0]-q[0])*ky,dx=(B[1]-A[1])*kx,dy=(B[0]-A[0])*ky,nn=dx*dx+dy*dy;
   const t=nn?Math.max(0,Math.min(1,-(ax*dx+ay*dy)/nn)):0;
   if(Math.hypot(ax+t*dx,ay+t*dy)<RETORNO_M)return true;
  }
  return false;
 };
 const vuelvePorLoAndado=i=>{
  for(const metros of [20,60]){
   // El punto a esos metros, interpolado: la copia simplificada deja rectas
   // largas y el vertice siguiente puede estar a 150 m.
   let k=i;
   while(k+1<pts.length&&routeCumulative[k]-routeCumulative[i]<metros)k++;
   const hecho=routeCumulative[k]-routeCumulative[i];
   if(hecho<metros-5)return false;
   const tramo=routeCumulative[k]-routeCumulative[k-1],t=tramo>0?Math.max(0,Math.min(1,1-(hecho-metros)/tramo)):1;
   const q=[pts[k-1][0]+t*(pts[k][0]-pts[k-1][0]),pts[k-1][1]+t*(pts[k][1]-pts[k-1][1])];
   if(!sobreLoAndado(i,q))return false;
  }
  return true;
 };
 // La ventana se mide DESDE i hacia delante, no desde el punto anterior: la
 // copia simplificada deja rectas larguisimas, asi que el punto de antes puede
 // estar a 150 m y la ventana no se abriria nunca. Lo que se compara es el
 // rumbo con el que LLEGAS a i y el rumbo con el que SALES de la ventana;
 // esas rectas largas no estorban, porque lo que dicen es por donde vas.
 // UN BRINCO DEL GPS NO ES UNA HORQUILLA. El rumbo de llegada se toma del
 // ultimo tramo, y galdaramiño tiene en el km 2,457 -en plena salida de la
 // BI-633- un tramo de seis metros hacia ATRAS: ahi ese rumbo sale 180
 // grados cambiado y el prepaso cantaba una horquilla donde la via va recta.
 // Antes no se veia porque ese punto esta encima de un cruce y la rama de los
 // cruces se lo comia; desde que los cruces se deciden por sus ramas, el
 // punto llega hasta aqui y soltaba un «da la vuelta» falso.
 // No se cambia la medida -son los grados que el autor tiene ajustados-: se
 // descarta el BRINCO. Un tramo de llegada de menos de BRINCO_M metros que
 // ademas apunta al reves de por donde se viene -mirando 20 m de camino
 // atras- no es por donde llegas, es un pico del GPS. Una revuelta en zeta
 // no cae aqui: por corto que sea su ultimo tramo, apunta hacia donde sube
 // la rama de antes, no al contrario.
 const BRINCO_M=10,BRINCO_GIRO=120;
 const atrasDe=(i,metros)=>{
  let j=i,rec=0;
  while(j>0){
   const d=dist(pts[j-1],pts[j]);
   if(d>0&&rec+d>=metros){
    const t=(metros-rec)/d;
    return [pts[j][0]+t*(pts[j-1][0]-pts[j][0]),pts[j][1]+t*(pts[j-1][1]-pts[j][1])];
   }
   rec+=d;j--;
  }
  return rec>0?pts[0]:null;
 };
 for(let i=1;i<pts.length-1;i++){
  let j=i;
  while(j+2<pts.length&&routeCumulative[j+1]-routeCumulative[i]<=VENTANA_HORQUILLA)j++;
  if(j<=i)continue;
  const llegada=rumboTramo(pts[i-1],pts[i]);
  let d=Math.abs(rumboTramo(pts[j],pts[j+1])-llegada)%360;
  if(d>180)d=360-d;
  if(d<HORQUILLA)continue;
  if(dist(pts[i-1],pts[i])<BRINCO_M){
   const desde=atrasDe(i,VENTANA_HORQUILLA/2);
   if(desde){
    let v=Math.abs(llegada-rumboTramo(desde,pts[i]))%360;
    if(v>180)v=360-v;
    if(v>BRINCO_GIRO)continue;
   }
  }
  // EL LADO DE LA HORQUILLA ES EL DE LA HORQUILLA ENTERA, de la llegada a la
  // salida (40 m), no el de los 12 m del punto: una revuelta grande a la
  // derecha que empieza torciendo un poco a la izquierda se cantaba «a la
  // izquierda». Lo saco el Garmin del autor: 63 grados reales a la derecha.
  // Se SUMA el giro tramo a tramo: con casi 180 grados, «salida menos
  // llegada» cambia de signo por un grado de mas o de menos.
  let giroTotal=0;const giros=[];
  for(let k=i;k<=j;k++){
   const g=((rumboTramo(pts[k],pts[k+1])-rumboTramo(pts[k-1],pts[k]))%360+540)%360-180;
   giroTotal+=g;giros.push([k,g]);
  }
  // LA HORQUILLA SE DETECTA DONDE EMPIEZA SU VENTANA, PERO EL CODO ESTA MAS
  // ADELANTE, Y ES EL CODO LO QUE HAY QUE ANUNCIAR. La ventana se abre en i y
  // mira VENTANA_HORQUILLA metros hacia delante, asi que la revuelta se apunta
  // hasta cuarenta metros antes de doblar. Medido el 30 de noviembre de 2026
  // en las 76 rutas: de 316 herraduras, la mediana caia 18 m antes del codo y
  // solo el 15% encima; 54% mas de quince metros antes. Y entonces el aviso
  // bueno -el del propio codo- lo borraba el guardian de los 35 m de aqui
  // abajo, por venir detras de uno tan cerca. Las dos marcas del autor del
  // zigzag de la cascada de Gerea son eso mismo: «sobraba» en el km 2,72, que
  // es donde se abria la ventana, y «falto» en el 2,75, que es el codo.
  // El codo es donde el giro acumulado pasa de la mitad: con 160 grados o mas
  // repartidos tramo a tramo, esa es la mitad de la revuelta. Se guarda aqui y
  // se usa SOLO para el punto que se anuncia: la horquilla se sigue buscando y
  // clasificando en i, asi que ni el tipo de aviso ni el «da la vuelta»
  // cambian -se comprobo moviendo la clave entera y salian 90 herraduras
  // convertidas en curva y 18 «da la vuelta» nuevos.
  let acumulado=0,codo=i;
  for(const [k,g] of giros){acumulado+=g;if(Math.abs(acumulado)>=Math.abs(giroTotal)/2){codo=k;break}}
  horquillas.set(i,{grados:Math.round(d),lado:giroTotal>0?'derecha':'izquierda',codo});
  i=j;
 }
 for(let i=1;i<pts.length-1;i++){
  // Cerca del inicio o final hay menos de 12 m a ambos lados.
  // Ajustar solo esos giros; evitar quiebros inferiores a 6 m por ruido GPS.
  const margen=Math.min(routeCumulative[i],routeCumulative[pts.length-1]-routeCumulative[i]);
  if(margen<6)continue;
  const giro=geometriaEn(i,Math.min(VENTANA,margen));
  if(!giro)continue;
  const {angle,cross}=giro,b=pts[i];
  // NO INTENTAR DETECTAR CRUCES MIRANDO SI PASA OTRA RUTA CERCA. Esta medido
  // y es PEOR: en Mallabia las 70 rutas comparten camino durante kilometros,
  // asi que «otra ruta a menos de 28 m» es cierto casi todo el rato y no
  // significa cruce, significa que van juntas. Por eso los cruces se traen de
  // OSM y no de las propias rutas.
  const elCruce=cruceEn(b);
  const cruce=!!elCruce;
  let grados=angle,ladoCruce=null,mantente=false,porElCruce=false,cruceAvisado=null,sigue=false,via=0,curvaCalle=false,iNodo=null,noRecto=false,nodoEnRuta=false,entradaLateral=false,matizRamal=0,ramales=null,cruceSinRamas=null,iHorquilla=null;
  if(cruce){
   // El trozo de ruta de 60 m antes y despues del CRUCE (cortado en el punto
   // de la ruta mas cercano a su nodo y empalmado en el nodo), para reconocer
   // las ramas por su forma.
   let iN=i,dN=dist(pts[i],elCruce);
   // (iNodo se fija al final de esta busqueda: es el punto de la ruta mas
   // cercano al nodo del cruce, desde donde se cuenta el aviso.)
   for(let k=i-1;k>=1&&routeCumulative[i]-routeCumulative[k]<=40;k--){const e=dist(pts[k],elCruce);if(e<dN){dN=e;iN=k}}
   for(let k=i+1;k<pts.length-1&&routeCumulative[k]-routeCumulative[i]<=40;k++){const e=dist(pts[k],elCruce);if(e<dN){dN=e;iN=k}}
   // EXACTOS, no al vertice: con los puntos espaciados la ventana de «60 m»
   // se quedaba en 26 m y una herradura de 127 grados medía 69 (revision con
   // GPT). Los extremos se interpolan sobre la ruta.
   iNodo=iN;
   const enRuta=d=>{
    const objetivo=routeCumulative[iN]+d;
    if(objetivo<=0)return pts[0];
    if(objetivo>=routeCumulative[pts.length-1])return pts[pts.length-1];
    let k=iN;
    if(d<0){while(k>0&&routeCumulative[k]>objetivo)k--}else{while(k<pts.length-1&&routeCumulative[k+1]<objetivo)k++}
    const a=pts[k],z=pts[Math.min(k+1,pts.length-1)],l=routeCumulative[Math.min(k+1,pts.length-1)]-routeCumulative[k];
    const t=l>0?Math.max(0,Math.min(1,(objetivo-routeCumulative[k])/l)):0;
    return [a[0]+t*(z[0]-a[0]),a[1]+t*(z[1]-a[1])];
   };
   const ruta={antes:[enRuta(-60)],despues:[]};
   for(let k=iN;k>=0&&routeCumulative[iN]-routeCumulative[k]<60;k--)ruta.antes.splice(1,0,pts[k]);
   for(let k=iN;k<pts.length&&routeCumulative[k]-routeCumulative[iN]<60;k++)ruta.despues.push(pts[k]);
   ruta.despues.push(enRuta(60));
   // Verifica el nodo contra el trazado real antes de empalmarlo a la ruta.
   // En enlaces próximos, las ramas de la otra calzada pueden parecer
   // compatibles a 25 m aunque la ruta nunca llegue a su cruce.
   nodoEnRuta=!elCruce.lejos||dN<=GEO_PEGADA||distARuta(elCruce,ruta.antes)<=GEO_PEGADA
      ||distARuta(elCruce,ruta.despues)<=GEO_PEGADA;
   ruta.antes.push([elCruce[0],elCruce[1]]);ruta.despues.unshift([elCruce[0],elCruce[1]]);
   // Y donde estabas y donde estaras a GIRO_CALLE_M (cuanto tuerce la calle
   // que llevas) y a FRENTE_M antes (con que rumbo llegas al cruce).
   ruta.a25=enRuta(-25);ruta.d25=enRuta(25);
   ruta.desde=enRuta(-GIRO_CALLE_M);ruta.hasta=enRuta(GIRO_CALLE_M);ruta.llegada=enRuta(-FRENTE_M);
   let d=nodoEnRuta?decideCruce(elCruce,b,giro.antes,giro.despues,ruta):null;
   // ZIGZAG: ver zigzagTrasGiro.
   if(!d&&nodoEnRuta)d=zigzagTrasGiro(junctions[junctions.length-1],elCruce,ruta,routeCumulative[iN]);
   // UN LADO QUE CONTRADICE EL GIRO REAL DE LA RUTA EN EL NODO NO SE DICE (3 dic
   // 2026, marca del autor km 2,24 de Axmakur-Andikoa). El cruce se encuentra a
   // 25 m y el primer punto que lo ve puede estar 9 m antes del nodo: con 12 m
   // de ventana solo se ven 3 m de salida, la ruta parece seguir recta hacia
   // otra calle y se decia «izquierda 27°» al principio de una herradura a la
   // DERECHA de 135°. Si en el punto de la ruta mas cercano al nodo la ruta gira
   // claro (60° en 30 m) hacia el lado contrario, esas ramas no explican este
   // giro: se decide por la forma del trazado, como sin ramas.
   if(d&&!d.sinRamas&&!d.mantente&&iN!==i){
    const mN=Math.min(routeCumulative[iN],routeCumulative[pts.length-1]-routeCumulative[iN]);
    const gw=mN>=6?geometriaEn(iN,Math.min(30,mN)):null;
    if(gw&&gw.angle>=60&&d.grados<130&&(gw.cross>0?'izquierda':'derecha')!==d.lado)d={sinRamas:true};
   }
   if(d&&!d.sinRamas&&!d.curva)ramales=ramalesParaConfirmar(elCruce,ruta);
   // EL LADO DE UN CRUCE, MEDIDO EN EL CRUCE (17 nov 2026). Si hay que avisar
   // lo decide lo de siempre; el LADO se comprueba mirando la ruta en su punto
   // mas cercano al nodo del cruce, con LADO_VENTANA m a cada lado. El punto
   // donde la ruta mas se dobla puede quedar a 20 m del cruce, y en la vuelta
   // de Eibar-Eltzubi, entrando a Areitio, ahi la carretera aun torcia a la
   // izquierda: dijo «izquierda» y era a la derecha. Medido sobre todas las
   // rutas: el numero de avisos no cambia, cambia el lado en 46, y juzgados con
   // el giro real de la ruta en el cruce aciertan 29 ahora frente a 3 antes.
   if(d&&!d.sinRamas&&!d.porCalle){
    let iC=i,dC=dist(pts[i],elCruce);
    for(let k=i-1;k>=1&&routeCumulative[i]-routeCumulative[k]<=40;k--){const e=dist(pts[k],elCruce);if(e<dC){dC=e;iC=k}}
    for(let k=i+1;k<pts.length-1&&routeCumulative[k]-routeCumulative[i]<=40;k++){const e=dist(pts[k],elCruce);if(e<dC){dC=e;iC=k}}
    const mC=Math.min(routeCumulative[iC],routeCumulative[pts.length-1]-routeCumulative[iC]);
    const gC=mC>=6?geometriaEn(iC,Math.min(LADO_VENTANA,mC)):null;
    const dN=gC?decideCruce(elCruce,pts[iC],gC.antes,gC.despues):null;
    if(dN&&!dN.sinRamas&&dN.lado!==d.lado&&dN.mantente===d.mantente)d=Object.assign({},d,{lado:dN.lado});
   }
   // UNA CARRETERA QUE SIGUE Y UN RAMAL MENOR AL LADO: «sigue recto por…»
   // solo si de verdad dejas la carretera. Lo pidio el autor en el km 6,37 de
   // recyde: la carretera sigue y a la izquierda solo esta la entrada a un
   // caserio, «no deberia influir en nada». El cruce quedaba a 22 m del punto
   // donde se miraba la ruta, en plena curva, y por el rumbo la entrada se
   // parecia mas que la carretera. En esos cruces (marcados en el fichero) se
   // vuelve a decidir mirando la ruta en su punto mas cercano AL CRUCE, y si
   // ahi sigue por la carretera no se dice nada. En las horquillas de dos
   // carreteras no se toca: ahi el aviso sirve.
   if(d&&d.mantente&&elCruce.carretera){
    // A 40 m por la ruta como mucho, no a 40 puntos: en un lazo, 40 puntos
    // pueden ser otra pasada por el mismo sitio (revision con GPT).
    let iC=i,dC=dist(pts[i],elCruce);
    for(let k=i-1;k>=1&&routeCumulative[i]-routeCumulative[k]<=40;k--){const e=dist(pts[k],elCruce);if(e<dC){dC=e;iC=k}}
    for(let k=i+1;k<pts.length-1&&routeCumulative[k]-routeCumulative[i]<=40;k++){const e=dist(pts[k],elCruce);if(e<dC){dC=e;iC=k}}
    const mC=Math.min(routeCumulative[iC],routeCumulative[pts.length-1]-routeCumulative[iC]);
    const gC=iC!==i&&mC>=6?geometriaEn(iC,Math.min(VENTANA,mC)):null;
    if(gC&&decideCruce(elCruce,pts[iC],gC.antes,gC.despues)===null)d=null;
   }
   if(d&&d.curva){
    // Una sola vez por cruce, como los avisos de cruce.
    if(!(crucesDichos.has(elCruce)&&!haSalido(elCruce,crucesDichos.get(elCruce),i))){curvaCalle=true;grados=d.grados;ladoCruce=d.lado;cruceAvisado=elCruce}
    d=null;
   }
   if(d&&d.sinRamas){
    // Fichero de cruces antiguo, sin ramas: se decide como siempre, por el
    // angulo del propio track.
    porElCruce=angle>=CRUCE_GIRO;
    // Y si no llega en 12 m, se mira en 30: un giro redondeado reparte el
    // angulo y, medido justo en el cruce, parece casi recto. Visto en una ruta
    // del autor: giro real de 114 grados a la derecha que en 12 m eran 44 y se
    // quedaba sin aviso. El lado, de esa misma ventana ancha.
    if(!porElCruce){
     const ancho=geometriaEn(i,Math.min(30,margen));
     if(ancho&&ancho.angle>=CRUCE_GIRO){
      porElCruce=true;grados=ancho.angle;ladoCruce=ancho.cross>0?'izquierda':'derecha';
     }
    }
    // SIGUE SIENDO UN SITIO, aunque sus ramas no encajen (23 nov 2026).
    // «sinRamas» tambien sale cuando la salida real no se parece a ninguna
    // rama del nodo, y eso pasa en cruces de verdad. El aviso se clasifica y
    // se dice igual que antes -curva es curva-, pero se cuenta DESDE EL NODO
    // y no se deja borrar por un aviso de al lado que tenga otro nodo.
    // En el km 1,755 de Otzarreta hay 44 m de camino hasta el aviso anterior
    // y solo 27 en linea recta: el cruce donde el autor gira a la derecha se
    // quedaba mudo. Lo marco en el terreno: «faltó aquí».
    if(porElCruce&&nodoEnRuta&&!curvaCalle
       &&!(crucesDichos.has(elCruce)&&!haSalido(elCruce,crucesDichos.get(elCruce),i)))
     cruceSinRamas=elCruce;
   }else if(d&&!(crucesDichos.has(elCruce)&&!haSalido(elCruce,crucesDichos.get(elCruce),i))){
    cruceAvisado=elCruce;
    porElCruce=true;
    grados=d.grados;ladoCruce=d.lado;mantente=d.mantente;sigue=!!d.sigue;via=d.via|0;noRecto=d.mantente&&d.recto===false;entradaLateral=!!d.entradaLateral;matizRamal=d.matizRamal||0;
   }
  }
  // Que el cruce no pida aviso NO cierra el punto: encima de un cruce puede
  // haber una horquilla, y «una curva cerrada tambien se avisa». Sin esto,
  // una revuelta de 170 grados con un camino saliendo al lado se quedaba
  // muda por seguir por el mismo camino.
  if(!porElCruce){
   let vale=angle>=CURVA_SOLA||curvaCalle;
   if(vale&&!curvaCalle){
    const confirma=geometriaEn(i,20);
    if(confirma!==null&&confirma.angle<(angle>=130?100:85))vale=false; // pico aislado
   }
   if(!vale){
    // Lo que no es curva cerrada en 12 m puede ser una horquilla. Un pico
    // aislado del GPS tambien cae aqui, y el prepaso no lo marca porque se va
    // y vuelve: por eso se consulta despues y no en vez de.
    const h=horquillas.get(i);
    if(!h)continue;
    grados=h.grados;ladoCruce=h.lado;iHorquilla=h.codo;
   }
  }
  // Dos avisos pegados serian dos «ahora» uno encima del otro. Pero EL CRUCE
  // MANDA: si el de antes era una curva o una horquilla y este es un cruce, se
  // queda el cruce, que es lo que el autor pidio que no se perdiera nunca.
  // La revuelta de tu misma via se dice como curva, no como cruce.
  const esCruce=!!cruceAvisado&&!curvaCalle;
  const nodoAqui=cruceAvisado||cruceSinRamas;
  const previo=junctions[junctions.length-1];
  if(previo&&dist(previo.point,b)<35&&!(nodoAqui&&previo.nodo&&previo.nodo!==nodoAqui)){
   if(!((nodoEnRuta&&!curvaCalle)&&!previo.nodo))continue;
   junctions.pop();
  }
  // EL LADO SE GUARDA SIEMPRE, TAMBIEN EN UNA HERRADURA. Antes, al pasar de
  // los 145 grados, «direction» se quedaba en «vuelta» y el lado se perdia por
  // el camino: la flecha se dibujaba girando a la derecha aunque la curva
  // fuera a la izquierda. Lo vio el autor en una herradura de 173 grados.
  const hacia=ladoCruce||(cross>0?'izquierda':'derecha');
  // «DA LA VUELTA» SOLO CUANDO DE VERDAD TE DAS LA VUELTA. Estaba en 145 y
  // el autor se encontro un cruce de 147 grados anunciado como «Cruce · da
  // la vuelta»: lo vio y dijo «no sé qué sea un giro, por muy cerrado que
  // sea; además me ha indicado que dé la vuelta, no que gire». Y tiene
  // razon en lo peligroso: oir «da la vuelta» en marcha invita a volver por
  // donde has venido, que es lo contrario de lo que toca.
  // Ahora el umbral es el mismo 160 con el que se detectan las horquillas,
  // asi que las dos cosas dicen lo mismo: por debajo es un giro cerrado, y
  // de 160 para arriba es una herradura de verdad.
  const direction=grados>=HORQUILLA?'vuelta':hacia;
  // UNA IDA Y VUELTA SI ES DAR LA VUELTA. Si lo que viene despues vuelve
  // por encima de lo que se acaba de andar (a menos de RETORNO_M), no es una
  // curva: es volver por el mismo camino, y ahi no hay lado que decir.
  const retorno=direction==='vuelta'&&vuelvePorLoAndado(i);
  // EL AVISO SE CUENTA DESDE EL CRUCE (revision con GPT, 17 nov 2026): el
  // punto donde mas se dobla la ruta puede quedar 25 m antes del nodo, y desde
  // ahi «en 10 metros» se decia con el cruce a 35. Si lo ha decidido un cruce,
  // el aviso va en el punto de la ruta mas cercano a su nodo.
  const ultimo=junctions[junctions.length-1];
  const iA=nodoAqui&&iNodo!=null&&iNodo!==i&&(!ultimo||iNodo>ultimo.i)?iNodo
   :(iHorquilla!=null&&iHorquilla!==i&&pts[iHorquilla]?iHorquilla:i);
  junctions.push(Object.assign({i:iA,point:pts[iA],along:routeCumulative[iA],direction,hacia,angle:Math.round(grados),cruce:esCruce,mantente,retorno},sigue?{sigue:true,via}:{},noRecto?{noRecto:true}:{},entradaLateral?{entradaLateral:true}:{},matizRamal?{matizRamal}:{},nodoEnRuta&&!curvaCalle?{nodo:elCruce,ramales}:{}));
  if(nodoAqui)crucesDichos.set(nodoAqui,i);
 }
 // El detector de la app Android aporta curvas por pico y por lado.
 // La clasificación ya calculada mantiene cruces, retornos y herraduras.
 const anteriores=junctions.slice();
 for(const curva of detectaCurvasDelTrack(pts,routeCumulative)){
  const coincide=anteriores.find(j=>Math.abs(j.along-curva.along)<=
   (j.direction==='vuelta'?42:j.nodo?35:12)&&(j.nodo||j.direction==='vuelta'||j.hacia===curva.hacia));
  if(!coincide)junctions.push(curva);
  else if(!coincide.cruce&&coincide.direction!=='vuelta')coincide.curvaNueva=true;
 }
 // Al contar desde el cruce, un aviso puede haber quedado por delante del
 // siguiente: en orden de la ruta, que es como los recorre la aplicacion.
 junctions.sort((p,q)=>p.i-q.i);
 // UN CRUCE QUE LAS RAMAS NO EXPLICAN SIGUE SIENDO UN CRUCE. El 24 de
 // noviembre de 2026 el autor se quedo sin aviso en la salida de la autovia
 // de Berriz: «no me ha dicho ni gira a la derecha ni izquierda, tengo que
 // adivinar». Medido sobre su grabacion de esa noche: hay un nodo de OSM a
 // 13 m, llega con rumbo 359 y sale con 44 -un giro de 45 grados a la
 // derecha, 38 medidos en los 12 m de la ventana-, y se callaba por dos
 // cosas a la vez: el cruce se avisa desde 45 y las ramas que OSM conoce en
 // ese nodo -174, 354 y 258- NO INCLUYEN por donde salio.
 //
 // El mismo dia, bajando de Elgeta, dos revueltas de pista entre caserios le
 // avisaron dos veces por pura forma del trazado. Sus palabras: «¿y por que
 // estas si me marca?». La forma hablaba y el cruce callaba, que es al
 // reves de lo que hace falta.
 //
 // Asi que cuando hay un nodo al lado y la ruta GIRA CLARO, se avisa del
 // giro aunque las ramas no lo expliquen: el dato incompleto no puede
 // significar silencio en un cruce de verdad. Solo se mira donde no hay ya
 // un aviso a NODO_HUECO, asi que esto unicamente AÑADE.
 for(const g of girosEnNodo(pts,routeCumulative))
  if(!junctions.some(j=>Math.abs(j.along-g.along)<NODO_HUECO))junctions.push(g);
 junctions.sort((p,q)=>p.i-q.i);
 // LA CONTRACURVA (22 dic 2026). Una curva fuerte y, enseguida, otra fuerte
 // al lado contrario: las dos se avisan, aunque la segunda no llegue sola a
 // CURVA_SOLA. Marca ✋ del autor en el km 19,43 de su grabacion del 21 dic:
 // curva a la izquierda de 105 grados (con nodo) y, a 80 m, otra a la derecha
 // de unos 115 repartidos en 75 m, sin cruce. La segunda solo salia cuando la
 // copia simplificada le dejaba una esquina marcada -en su grabacion del 16
 // si, en la del 21 no-: «antes indicaba la otra curva también, no solo una».
 // Se mide en CONTRA_VENTANA m a cada lado (no en 12: la curva va repartida)
 // y solo hasta CONTRA_M despues de un aviso que ya existe, asi que unicamente
 // AÑADE la segunda de una pareja; nunca una curva suelta.
 for(const a of junctions.slice()){
  if(a.rotonda||a.direction==='vuelta'||!(a.angle>=CONTRA_PRIMERA))continue;
  let mejor=null;
  for(let k=a.i+1;k<pts.length&&routeCumulative[k]-a.along<=CONTRA_M;k++){
   if(routeCumulative[k]-a.along<CONTRA_SEPARA)continue;
   const g=geometriaEn(k,CONTRA_VENTANA);
   if(!g||g.angle<CONTRA_GIRO)continue;
   const hacia=g.cross>0?'izquierda':'derecha';
   if(hacia===a.hacia)continue;
   if(!mejor||g.angle>mejor.angle)mejor={k,angle:g.angle,hacia};
  }
  if(!mejor)continue;
  const at=routeCumulative[mejor.k];
  // UNA PAREJA, NO UNA TANDA: con otro aviso a CONTRA_AISLADA m antes de la
  // primera o despues de la segunda, serian tres seguidos y se amontonan
  // (juntaAvisosPegados: «dos se distinguen; tres ya no»).
  if(junctions.some(j=>j!==a&&j.along>=a.along-CONTRA_AISLADA&&j.along<=at+CONTRA_AISLADA))continue;
  // «Curva a la X», como las del trazado (curvaNueva): no es cerrada, va repartida.
  junctions.push({i:mejor.k,point:pts[mejor.k],along:at,direction:mejor.hacia,hacia:mejor.hacia,
   angle:Math.round(mejor.angle),cruce:false,mantente:false,retorno:false,curvaNueva:true,contracurva:true});
 }
 junctions.sort((p,q)=>p.i-q.i);
 if(crucesOsm.length&&rotondasOsm.length)resuelveRotondas(pts);
}
// Medido sobre las 76 rutas publicadas, 1.725 km: con 35 grados salen 313
// avisos nuevos, uno cada 5,5 km, y todos son de CRUCE, no de curva. Con 40
// serian 232 y el caso del autor se quedaria fuera, que son 38.
const NODO_GIRO=35,NODO_CERCA=20,NODO_HUECO=60,NODO_VENTANA=12,NODO_SEPARA=80,NODO_RAMA=35;
// La contracurva: ver «LA CONTRACURVA» en calculaCrucesDe.
const CONTRA_PRIMERA=75,CONTRA_GIRO=90,CONTRA_VENTANA=60,CONTRA_M=120,CONTRA_SEPARA=35,CONTRA_AISLADA=60;
function girosEnNodo(pts,cum){
 const out=[];
 if(!Array.isArray(crucesOsm)||!crucesOsm.length||!Array.isArray(pts)||pts.length<3)return out;
 if(!Array.isArray(cum)||cum.length<pts.length)return out;
 // Rejilla, para no comparar cada punto con cada nodo.
 const CELDA=0.0005,clave=(la,lo)=>Math.round(la/CELDA)+'_'+Math.round(lo/CELDA);
 const rejilla=new Map();
 for(const n of crucesOsm){
  const k=clave(n[0],n[1]);
  if(!rejilla.has(k))rejilla.set(k,[]);
  rejilla.get(k).push(n);
 }
 const nodoAlLado=p=>{
  const ca=Math.round(p[0]/CELDA),co=Math.round(p[1]/CELDA);
  for(let da=-1;da<=1;da++)for(let dd=-1;dd<=1;dd++){
   const l=rejilla.get((ca+da)+'_'+(co+dd));
   if(!l)continue;
   for(const n of l)if(dist(p,n)<=NODO_CERCA)return n;
  }
  return null;
 };
 let ultimo=-1e9;
 for(let i=1;i<pts.length-1;i++){
  let a=i,b=i;
  while(a>0&&cum[i]-cum[a]<NODO_VENTANA)a--;
  while(b<pts.length-1&&cum[b]-cum[i]<NODO_VENTANA)b++;
  if(a===i||b===i)continue;
  const g=difRumbo(bearingBetween(pts[i],pts[b]),bearingBetween(pts[a],pts[i]));
  if(Math.abs(g)<NODO_GIRO)continue;
  if(cum[i]-ultimo<NODO_SEPARA)continue;
  const n=nodoAlLado(pts[i]);
  if(!n)continue;
  // Y SOLO SI LAS RAMAS NO EXPLICAN POR DONDE SALES. Si el nodo conoce una
  // rama que casa con tu salida, el cruce ya lo decidio decideCruce y su
  // silencio es deliberado: ahi estan «un cruce donde sigues por el mismo
  // camino no se avisa», «sigue la carretera» o el fronton. Esto es solo
  // para el caso contrario, el de Berriz: nodo al lado, giro claro y una
  // salida que no esta en los datos.
  const ramas=[];
  if(Array.isArray(n[2]))for(const gr of n[2])for(const r of gr)if(Number.isFinite(r))ramas.push((r+360)%360);
  if(!ramas.length)continue;
  const sale=bearingBetween(pts[i],pts[b]);
  let masCerca=Infinity;
  for(const r of ramas)masCerca=Math.min(masCerca,Math.abs(difRumbo(r,sale)));
  if(masCerca<=NODO_RAMA)continue;
  ultimo=cum[i];
  const lado=g<0?'izquierda':'derecha';
  out.push({i,point:pts[i],along:cum[i],direction:lado,hacia:lado,
    angle:Math.round(Math.abs(g)),cruce:true,mantente:false,nodo:n});
 }
 return out;
}
// UNA ROTONDA ES UN CRUCE, NO DOS. El autor cruzo una rotonda siguiendo recto
// y oyo «gira a la derecha»; a la derecha habia una calle de direccion
// prohibida. En OSM la entrada y la salida son dos cruces, y cada uno, visto
// suelto, es un giro de 50 a 90 grados -casi siempre a la derecha, que es por
// donde se entra-. Simulado sobre las 186 rotondas de la zona con sus ramas
// reales: de 3.824 pasos siguiendo recto, en 3.473 se decia algun giro.
// Ahora, donde la ruta pasa por una rotonda, se quitan los avisos de dentro y
// se compara el rumbo con el que LLEGAS (los ROT_BRAZO m de antes) con el
// rumbo con el que SALES (los de despues). Recto -menos de ROT_RECTO grados-
// no se dice nada, como en cualquier cruce que se pasa de largo; si no, UN
// aviso a la entrada, con el lado de la salida. Da igual por que lado de la
// isleta vaya el track: cuenta por donde entras y por donde sales.
// EL NUMERO DE LA SALIDA. Se cuentan, en el sentido en que se gira, las
// BOCAS del fichero que quedan entre la entrada de la ruta y la suya: todas
// las que se ven, tambien las prohibidas (vienen con 360 grados de mas). Lo
// dejo claro el autor en la rotonda del km 5 de recyde: la primera calle a la
// derecha es de direccion prohibida, «seria la segunda». Los rumbos son desde
// el centro y a radio+20 m, como los del fichero.
// - La salida de la ruta tiene que casar con una boca por la que se pueda
//   salir a menos de SAL_CASA grados; si no, no se da numero.
// - Las que quedan a menos de SAL_ENTRADA de la entrada son la propia
//   carretera por la que se llega: no se cuentan.
// - Con mas de SAL_BOCAS bocas (rotondas grandes de varios anillos) el
//   recuento es dudoso, y pasada la SAL_MAX nadie cuenta: sin numero.
var SAL_CASA=35,SAL_ENTRADA=15,SAL_MAX=6,SAL_BOCAS=7,SAL_DUDA=15;
// La ultima APK que no sabe decir el numero de salida («rs»).
var APK_SIN_SALIDAS='4.9.47';
// SI DOS SALIDAS SE CONFUNDEN, SE MIRA MAS LEJOS (2 dic 2026). Dos salidas a 23°
// una de otra (el km 12,9 de «Grabacion»: 2° y 25°) se separan mas cuanto mas te
// alejas: a radio+20 m la ruta quedaba a 6° de una y a 17° de la otra -dudoso-,
// pero a 40-75 m del centro iba fija a 4°, a 2° de una y a 21° de la otra. Solo se
// usa esa segunda medida si resuelve la duda Y cae en la MISMA boca que la
// primera; en cualquier otro caso sigue sin numero, como antes.
function salidaDeRotonda(rot,rIn,rOut,rOutLejos){
 const n=salidaDeRotondaA(rot,rIn,rOut);
 if(n||!Number.isFinite(rOutLejos))return n;
 const m=salidaDeRotondaA(rot,rIn,rOutLejos);
 if(!m)return 0;
 const S=rot[3],cerca=a=>S.salidas.map(x=>x%360).reduce((b,x)=>Math.abs(difRumbo(x,a))<Math.abs(difRumbo(b,a))?x:b);
 return cerca(rOut)===cerca(rOutLejos)?m:0;
}
function salidaDeRotondaA(rot,rIn,rOut){
 const S=rot&&rot[3];
 if(!S||!Array.isArray(S.salidas)||!S.salidas.length||S.salidas.length>SAL_BOCAS||!Number.isFinite(rIn)||!Number.isFinite(rOut))return 0;
 const bocas=S.salidas.map(a=>({r:a%360,libre:a<360}));
 const tras=a=>S.sentido>0?((rIn-a)%360+360)%360:((a-rIn)%360+360)%360;
 // Con TODAS las bocas, tambien las prohibidas: andando se puede salir por
 // una calle de direccion prohibida para coches, y entonces casar con la libre
 // de al lado daria el numero de otra (revision con GPT).
 let mia=null,err=Infinity,segundo=Infinity;
 for(const b of bocas){const e=Math.abs(difRumbo(b.r,rOut));if(e<err){segundo=err;err=e;mia=b}else if(e<segundo)segundo=e}
 // Una boca de entrada exclusivamente no es una salida válida en bici ni en coche.
 // Se puede contar como referencia visual, pero nunca anunciar que se salga por ella.
 if(!mia||!mia.libre||err>SAL_CASA)return 0;
 // Y si OTRA boca, sea libre o prohibida, queda casi igual de cerca de la
 // salida de la ruta, no se sabe cual es (puede ser el GPS): sin numero. En
 // los dos sentidos, no solo cuando gana la prohibida (revision con GPT).
 if(segundo-err<SAL_DUDA)return 0;
 const hasta=tras(mia.r);
 if(hasta<=SAL_ENTRADA)return 0;
 let n=0;
 for(const b of bocas){const t=tras(b.r);if(t>SAL_ENTRADA&&t<=hasta+.5)n++}
 return n>=1&&n<=SAL_MAX?n:0;
}
var ORDINALES=['','primera','segunda','tercera','cuarta','quinta','sexta','séptima','octava'];
function textoSalida(n){return ORDINALES[n]?'toma la '+ORDINALES[n]+' salida':''}
function resuelveRotondas(pts){
 // ROT_DENTRO ERA 3 m Y PERDIA ROTONDAS DE VERDAD. Para contar como cruzada,
 // la ruta tenia que meterse a radio+3 m del centro, y una ruta dibujada en el
 // creador pasa unos metros por fuera del anillo: no va por su eje. Medido el
 // 23 de noviembre de 2026 sobre las 75 rutas publicadas, 9 rotondas buenas se
 // quedaban fuera por entre 3,2 y 6,8 m, y en su sitio sonaban dos giros
 // sueltos -la entrada y la salida-, que es justo lo que conto el autor: «en
 // esta ruta no me indica la tercera salida, sino que primero gira a la
 // izquierda y luego gira a la derecha», y «hay algo a la hora de crear que
 // hace que no lo detecte al leerlo».
 //
 // El margen solo no vale: a 9,6 m hay una calle que pasa al lado de una
 // rotonda de 28 m en cuatro rutas (markinaurjauziak, santaeufemia,
 // mallukitoko y markinabolibar), y esa no se cruza. Lo que de verdad separa
 // «la cruzo» de «paso a su lado» es el ANGULO QUE DAS ALREDEDOR DEL CENTRO:
 // las 9 buenas barren de 53 a 151 grados, y las que pasan de largo, de 0 a
 // 27. Asi que las dos cosas: meterse a radio+8 y barrer 45 grados.
 const ROT_MARGEN=10,ROT_DENTRO=8,ROT_BARRIDO=45,ROT_VENTANA=14,ROT_BRAZO=30,ROT_RECTO=35,ROT_SIN_SALIDA=25,ROT_VUELTA=150;
 const cum=routeCumulative,n=pts.length,total=cum[n-1];
 const enMetro=m=>{
  let k=1;while(k<n-1&&cum[k]<m)k++;
  const tr=cum[k]-cum[k-1],t=tr>0?Math.max(0,Math.min(1,(m-cum[k-1])/tr)):1;
  return [pts[k-1][0]+t*(pts[k][0]-pts[k-1][0]),pts[k-1][1]+t*(pts[k][1]-pts[k-1][1])];
 };
 for(const rot of rotondasOsm){
  const c=[rot[0],rot[1]],r=Math.max(rot[2],6)+ROT_MARGEN;
  // Dentro: el punto, o un tramo suyo que pasa por la rotonda. La copia
  // simplificada de una ruta guardada puede cruzar una rotonda pequeña con
  // una sola recta, sin ningun punto dentro.
  const kx=111195*Math.cos(c[0]*R),ky=111195;
  const tramo=(p,q)=>{const ax=(p[1]-c[1])*kx,ay=(p[0]-c[0])*ky,dx=(q[1]-p[1])*kx,dy=(q[0]-p[0])*ky,nn=dx*dx+dy*dy,t=nn?Math.max(0,Math.min(1,-(ax*dx+ay*dy)/nn)):0;return Math.hypot(ax+t*dx,ay+t*dy)};
  const dentro=q=>dist(pts[q],c)<=r||(q>0&&tramo(pts[q-1],pts[q])<=r)||(q+1<n&&tramo(pts[q],pts[q+1])<=r);
  let k=0;
  while(k<n){
   while(k<n&&!dentro(k))k++;
   if(k>=n)break;
   const a=k;
   while(k+1<n&&dentro(k+1))k++;
   const b=k;k++;
   // Los metros donde la ruta entra en la rotonda y sale de ella, medidos de
   // metro en metro: con la copia simplificada no tiene por que haber un
   // punto en el borde.
   let mIn=-1,mOut=-1,cerca=Infinity;
   const m0=cum[Math.max(a-1,0)],m1=cum[Math.min(b+1,n-1)];
   let barrido=0,rumboAnt=null;
   const ventana=Math.max(rot[2],6)+ROT_VENTANA;
   for(let m=m0;m<=m1;m+=1){
    const q=enMetro(m),d=dist(q,c);
    if(d<cerca)cerca=d;
    if(d<=r){if(mIn<0)mIn=m;mOut=m}
    // Grados recorridos alrededor del centro, que es lo que distingue
    // cruzar la rotonda de pasar por una calle de al lado.
    if(d>ventana){rumboAnt=null;continue}
    const rumbo=bearingBetween(c,q);
    if(rumboAnt!==null){let dr=rumbo-rumboAnt;if(dr>180)dr-=360;if(dr<-180)dr+=360;barrido+=Math.abs(dr)}
    rumboAnt=rumbo;
   }
   // PASAR AL LADO NO ES CRUZARLA. El margen sirve para medir, pero la ruta
   // tiene que meterse en el anillo (su radio y ROT_DENTRO de error de GPS):
   // en markinaurjauziak y santaeufemia la ruta pasa por una calle a 10 m de
   // una rotonda de 28 m de radio, sin entrar, y su cruce de al lado es suyo.
   if(mIn<0||cerca>Math.max(rot[2],6)+ROT_DENTRO||barrido<ROT_BARRIDO)continue;
   // LA BOCA DE LA ROTONDA NO ES UN CRUCE APARTE. La ventana de metros era
   // mIn-15 y dejaba fuera la entrada por poco: en la ruta del autor del 23
   // de noviembre de 2026 quedaba un «gira a la derecha 66°» a 15 m de la
   // rotonda, y como manda el aviso mas cercano, la rotonda perdia el turno
   // y su «toma la tercera salida» llegaba a 0 m, ya dentro. Quien decide
   // sigue siendo la DISTANCIA AL CENTRO -radio+25 m, o sea el anillo y sus
   // bocas-, que es geometria y no un numero al tuntun; la ventana de metros
   // solo acota por donde mirar, asi que se abre a 40.
   junctions=junctions.filter(j=>!(j.along>=mIn-40&&j.along<=mOut+40&&dist(j.point,c)<=r+15));
   // Sin brazo antes o despues (la ruta empieza o acaba en la rotonda) no
   // hay con que comparar: se quitan los de dentro y no se dice nada.
   if(mIn<8||total-mOut<8)continue;
   const antes=enMetro(Math.max(0,mIn-ROT_BRAZO)),despues=enMetro(Math.min(total,mOut+ROT_BRAZO));
   const neto=difRumbo(bearingBetween(enMetro(mOut),despues),bearingBetween(antes,enMetro(mIn)));
   // QUE SALIDA (16 nov 2026). El autor: «la primera salida, a la derecha, si
   // la detecta; pero si es la segunda no marca, no sabe». Con las salidas
   // del fichero se cuenta: y entonces se avisa TAMBIEN yendo recto, que es
   // justo cuando hace falta saber cual de las salidas es la buena.
   // La entrada y la salida, donde la ruta esta a radio+20 m del centro (como
   // las bocas del fichero); si no llega a alejarse tanto, en el borde.
   const lejos=rot[2]+20,aLejos=(m0,paso)=>{for(let m=m0,k=0;k<90&&m>=0&&m<=total;k++,m+=paso)if(dist(enMetro(m),c)>=lejos)return enMetro(m);return enMetro(m0)};
   const rIn=bearingBetween(c,aLejos(mIn,-1)),rOut=bearingBetween(c,aLejos(mOut,1));
   const lejano=(()=>{const L=rot[2]+55;for(let m=mOut,k=0;k<140&&m<=total;k++,m+=1)if(dist(enMetro(m),c)>=L)return bearingBetween(c,enMetro(m));return NaN})();
   const salida=salidaDeRotonda(rot,rIn,rOut,lejano);
   const recto=Math.abs(neto)<ROT_RECTO;
   // SIN SALIDA CONOCIDA SOLO SE CALLA SI VAS CASI RECTO (2 dic 2026). Con
   // ROT_RECTO a secas, el km 12,9 de «Grabacion» (35,0° con la ruta entera,
   // 34,9° con la simplificada a 1 m que guarda la app) desaparecia de la
   // lista por una decima de grado. ROT_RECTO sigue mandando en el texto
   // («recto, salida N»); lo que se calla es lo que no llega a ROT_SIN_SALIDA.
   if(!salida&&Math.abs(neto)<ROT_SIN_SALIDA)continue;
   let i=1;while(i+1<n&&cum[i+1]<=mIn)i++;
   const lado=neto<0?'izquierda':'derecha',vuelta=!salida&&Math.abs(neto)>=ROT_VUELTA;
   const aviso={i,point:pts[i],along:cum[i],direction:vuelta?'vuelta':lado,hacia:lado,
    angle:Math.round(Math.abs(neto)),cruce:true,mantente:false,retorno:vuelta,rotonda:true,recorridoRotonda:mOut-cum[i],anillo:[c[0],c[1],rot[2]]};
   if(salida){aviso.salida=salida;if(recto)aviso.recto=true}
   // LAS BOCAS DE LA ROTONDA, relativas a tu marcha al entrar, para que la
   // pantalla del cruce dibuje el anillo con sus salidas en su sitio. Se
   // quitan las dos tuyas -por donde entras y por donde sales-, igual que en
   // ramalesQueConfunden. Una APK que no sepa de esto las ignora.
   const S=rot&&rot[3];
   if(S&&Array.isArray(S.salidas)&&S.salidas.length&&S.salidas.length<=SAL_BOCAS){
    const frente=(rIn+180)%360;
    const sep=(a,b)=>{const d=Math.abs(a-b)%360;return d>180?360-d:d};
    const rel=a=>{let d=(a-frente)%360;if(d>180)d-=360;if(d<-180)d+=360;return Math.round(d)};
    const otras=S.salidas.map(a=>((a%360)+360)%360)
      .filter(a=>sep(a,rIn)>25&&sep(a,rOut)>25).map(rel);
    if(otras.length)aviso.bocas=otras;
   }
   let p=0;while(p<junctions.length&&junctions[p].i<i)p++;
   junctions.splice(p,0,aviso);
  }
 }
}
// Punto de avance sobre la ruta, no solo distancia en línea recta.
// Para las pruebas: en la pagina «module» no existe y esto no hace nada.
if(typeof module==='object'&&module&&module.exports){module.exports={ramalesGarai,filtraMicroapartes,apartesDe,quitaApartes,quitaRetrocesos,completaElorrioConfirmado,completaDonagarai,completaRamalesOficiales,corrigeLados,zigzagTrasGiro,girosGemelos,trazadoRevisado,juntaAvisosPegados,ramalesQueConfunden,juntaAvisosDelMismoSitio,teselasDeRuta,fueraDeZona,cargaTeselas,avisoDeCruces,cargaIndiceTeselas,juntaZonas,aplicaZona,ConfirmaRamalWeb,distARuta,eligePorForma,decideCrucePorCalle,salidaDeRotonda,textoSalida,ladoFlecha,actualizaVelocidad,distanciasDeAviso,pitidos,callaYa,closestMeters,resetJunctionView,guardaZona,zonaGuardada,descifraRamas,descifraZona,bajaZona,cargaZonaCruces,aplicaCruces,enviaGirosNativos,esCurvaSola,difRumbo,decideCruce,girosEnNodo,espaciaParaGiros,quitaPicos,quitaRetrocesosLargos,nudosDe,garabatosDe,nudosDeExtremos,quitaCurvasDeNudos,computeJunctions,detectaCurvasDelTrack,calculaCrucesDe,resuelveRotondas};
 Object.defineProperty(module.exports,'rotondasOsm',{get:()=>rotondasOsm,set:v=>{rotondasOsm=v}});
 Object.defineProperty(module.exports,'ramalesOficiales',{get:()=>ramalesOficiales,set:v=>{ramalesOficiales=v}});
 Object.defineProperty(module.exports,'avisosManuales',{get:()=>avisosManuales,set:v=>{avisosManuales=v}});
 Object.defineProperty(module.exports,'velocidadSuave',{get:()=>velocidadSuave,set:v=>{velocidadSuave=v}});
}
