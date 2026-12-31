// INDICACIONES CON MAPA (22 dic 2026). Solo en la Pro y apagado de serie: el autor, «metelo en la Pro con el
// interruptor». En CARRETERAS Y CALLES los avisos de cruce y rotonda salen de Valhalla, que pega la ruta al
// mapa completo; en pista y sendero siguen los de siempre, y las curvas tambien. Si no hay mapa, si falla o si se
// apaga, quedan los avisos de siempre.
// La vuelta y las calles, el 22 dic 2026 («ponlo tambien para la vuelta y las calles»). Al reves la ruta se pega
// dada la vuelta, menos en autopista y autovia: por esa calzada no se puede ir en sentido contrario.
const MAPA_ACTIVO='indicaciones-mapa',MAPA_TROZO_M=5000,MAPA_SOLAPE_M=300,MAPA_PASO_M=20;
const MAPA_AUTOVIA=['motorway','trunk'];
const MAPA_VIAS=[...MAPA_AUTOVIA,'primary','secondary','tertiary','unclassified','residential'];
let mapaTanda=0;
function mapaEncendido(){try{return !!window.TrabakutikMapa&&localStorage.getItem(MAPA_ACTIVO)==='1'}catch(e){return false}}

function puntoEnMetro(pts,cum,m){
 if(m<=0)return pts[0];
 for(let k=1;k<pts.length;k++)if(cum[k]>=m){
  const t=(m-cum[k-1])/Math.max(0.001,cum[k]-cum[k-1]),a=pts[k-1],b=pts[k];
  return [a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])];
 }
 return pts[pts.length-1];
}
// Los trozos que se mandan: puntos cada 20 m como mucho (una ruta guardada puede traer rectas de cientos).
function trozosDeRuta(pts,cum){
 const total=cum[cum.length-1],trozos=[];
 for(let ini=0;ini<total;ini+=MAPA_TROZO_M){
  const desde=Math.max(0,ini-MAPA_SOLAPE_M),hasta=Math.min(total,ini+MAPA_TROZO_M+MAPA_SOLAPE_M),puntos=[],metros=[];
  let antes=desde;
  const mete=m=>{puntos.push(puntoEnMetro(pts,cum,m));metros.push(m)};
  mete(desde);
  for(let k=0;k<pts.length;k++){
   if(cum[k]<=desde||cum[k]>=hasta)continue;
   while(cum[k]-antes>MAPA_PASO_M){antes+=MAPA_PASO_M;mete(antes)}
   mete(cum[k]);antes=cum[k];
  }
  while(hasta-antes>MAPA_PASO_M){antes+=MAPA_PASO_M;mete(antes)}
  mete(hasta);
  trozos.push({ini,fin:Math.min(total,ini+MAPA_TROZO_M),puntos,metros});
 }
 return trozos;
}
function descifraForma(s){
 let i=0,la=0,lo=0;const r=[];
 while(i<s.length){
  const v=[];
  for(let n=0;n<2;n++){let c,res=0,des=0;do{c=s.charCodeAt(i++)-63;res|=(c&31)<<des;des+=5}while(c>=32);v.push(res&1?~(res>>1):res>>1)}
  la+=v[0];lo+=v[1];r.push([la/1e6,lo/1e6]);
 }
 return r;
}
// En que metro de la ruta cae un punto de Valhalla. «desde» evita saltar a la vuelta en un recorrido que repite.
function metroDe(trozo,q,desde){
 let mejor={d:Infinity,m:0,i:desde};
 for(let i=Math.max(0,desde-5);i<trozo.puntos.length;i++){
  const d=dist(q,trozo.puntos[i]);
  if(d<mejor.d-3)mejor={d,m:trozo.metros[i],i};
  if(mejor.d<15&&trozo.metros[i]-mejor.m>150)break;
 }
 return mejor;
}
// Tipos de maniobra de Valhalla que se dicen. Fuera a proposito: salida y llegada, «continue», incorporaciones y
// los cambios de sentido (en las pruebas se inventaba alguno).
const MANIOBRA_MAPA={
 9:['derecha','sigue'],10:['derecha','gira'],11:['derecha','gira'],14:['izquierda','gira'],15:['izquierda','gira'],
 16:['izquierda','sigue'],18:['derecha','mantente'],19:['izquierda','mantente'],20:['derecha','mantente'],
 21:['izquierda','mantente'],23:['derecha','mantente'],24:['izquierda','mantente']};
// Lo que dice Valhalla de UN trozo: los tramos de carretera y las maniobras, en metros de la ruta.
function leeTrozo(trozo,res,clases){
 const carretera=[],maniobras=[],deFrente=[];
 const vias=res.vias||{},forma=vias.shape?descifraForma(vias.shape):[];
 let i=0;
 for(const e of vias.edges||[]){
  const a=forma[e.begin_shape_index],b=forma[e.end_shape_index],c=forma[(e.begin_shape_index+e.end_shape_index)>>1];
  if(!a||!b||!c)continue;
  const pa=metroDe(trozo,a,i),pc=metroDe(trozo,c,pa.i),pb=metroDe(trozo,b,pc.i);i=pa.i;
  if(!clases.includes(e.road_class)||!['road','ramp','turn_channel','living_street'].includes(e.use))continue;
  if(pc.d<=15&&pb.m>pa.m)carretera.push([Math.max(pa.m,trozo.ini),Math.min(pb.m,trozo.fin)]);
 }
 const viajes=[res.ruta?.trip,...(res.ruta?.alternates||[]).map(x=>x.trip)].filter(Boolean);
 let j=0;
 for(const viaje of viajes)for(const leg of viaje.legs||[]){
  const f=descifraForma(leg.shape),lista=leg.maneuvers||[];
  for(let n=0;n<lista.length;n++){
   const m=lista[n],p=metroDe(trozo,f[m.begin_shape_index],j);j=p.i;
   if(p.d>40||p.m<trozo.ini||p.m>=trozo.fin)continue;
   if(m.type===26){
    const sale=lista.slice(n+1).find(x=>x.type===27),q=sale?metroDe(trozo,f[sale.begin_shape_index],p.i):p;
    maniobras.push({m:p.m,fin:q.m,rotonda:true,salida:m.roundabout_exit_count||0});
   // «Salida de frente» (17) o «sigue recto en el desvio» (22): no hay lado que decir, y el aviso de
   // siempre no se quita (en el viaje del 21 de diciembre se perdia el de la salida del km 6,45).
   }else if(m.type===17||m.type===22)deFrente.push(p.m);
   else if(MANIOBRA_MAPA[m.type])maniobras.push({m:p.m,lado:MANIOBRA_MAPA[m.type][0],clase:MANIOBRA_MAPA[m.type][1]});
  }
 }
 return {carretera,maniobras,deFrente};
}
// Junta lo de siempre con lo del mapa. «respuestas» va en paralelo a «trozos»; un trozo sin respuesta no toca nada.
// Donde el autor quito un aviso (data/avisos-manuales.json), el mapa no lo vuelve a poner.
function quitadosAMano(){
 const href=typeof chosen==='number'&&typeof tracks!=='undefined'&&tracks[chosen]?.href;
 const m=href&&typeof avisosManuales!=='undefined'&&avisosManuales?.rutas?.[href.replace(/\.html$/,'')]||{};
 return (m.quitar||[]).concat(m.apartes||[]).filter(q=>Number.isFinite(q.km)).map(q=>[q.km*1000,q.margen||40]);
}
function fusionaMapa(lista,pts,cum,trozos,respuestas,clases=MAPA_VIAS,callados=quitadosAMano()){
 const carretera=[],maniobras=[],deFrente=[];
 trozos.forEach((t,k)=>{
  const res=respuestas[k];
  if(!res||res.error||!res.ruta||!res.vias)return;
  const l=leeTrozo(t,res,clases);carretera.push(...l.carretera);maniobras.push(...l.maniobras);deFrente.push(...l.deFrente);
 });
 carretera.sort((a,b)=>a[0]-b[0]);
 const tramos=[];
 for(const t of carretera){
  const u=tramos[tramos.length-1];
  if(u&&t[0]-u[1]<=30)u[1]=Math.max(u[1],t[1]);else tramos.push(t.slice());
 }
 const enCarretera=m=>tramos.some(([a,b])=>m>=a-30&&m<=b+30);
 const nuevos=[],sinSitio=[];
 for(const x of maniobras){
  if(!enCarretera(x.m)||callados.some(([m,margen])=>Math.abs(m-x.m)<=margen))continue;
  let i=0;for(let k=1;k<pts.length;k++)if(Math.abs(cum[k]-x.m)<Math.abs(cum[i]-x.m))i=k;
  // El servicio avisa en un punto de la ruta: si no hay ninguno cerca, se queda el aviso de siempre.
  if(i<1||Math.abs(cum[i]-x.m)>80){sinSitio.push(x.m);continue}
  const fin=x.fin??x.m,entra=bearingBetween(puntoEnMetro(pts,cum,x.m-35),puntoEnMetro(pts,cum,x.m)),
   sale=bearingBetween(puntoEnMetro(pts,cum,fin),puntoEnMetro(pts,cum,fin+35)),giro=difRumbo(sale,entra);
  const j={i,along:cum[i],point:pts[i],cruce:true,delMapa:true,angle:Math.round(Math.abs(giro))};
  if(x.rotonda)Object.assign(j,{rotonda:true,salida:x.salida,recto:Math.abs(giro)<30,direction:giro<0?'izquierda':'derecha'});
  else{
   j.direction=x.lado;
   if(x.clase!=='gira'){j.mantente=true;if(x.clase==='mantente')j.matizRamal=2;else j.noRecto=true}
  }
  nuevos.push(j);
 }
 // DONDE EMPIEZA O ACABA LA CARRETERA (28 dic 2026). Al mapa se le pregunta como si fueras en coche: cuando dejas la general por
 // una pista no dice nada, y aqui se borraba el nuestro (marca del autor en Zengotitagane, km 1,94: «muy importante, dejamos la
 // carretera general para adentrarnos en pista»). Ahi, si el mapa calla, se queda el de siempre. Y lo puesto a mano manda siempre.
 const total=cum[cum.length-1],bordes=tramos.flat().filter(m=>m>60&&m<total-60);
 const enBorde=m=>bordes.some(b=>Math.abs(b-m)<=45)&&!nuevos.some(n=>Math.abs(n.along-m)<=60);
 // Se van los avisos de CRUCE y rotonda de siempre en carretera; las curvas y las herraduras se quedan.
 const quedan=lista.filter(j=>!(j.cruce||j.rotonda)||j.direction==='vuelta'||j.manual||!enCarretera(j.along)||enBorde(j.along)
  ||sinSitio.concat(deFrente).some(m=>Math.abs(j.along-m)<=60));
 let juntos=quedan.concat(nuevos.filter(n=>!quedan.some(q=>Math.abs(q.along-n.along)<(q.manual?45:15)))).sort((a,b)=>a.i-b.i);
 if(typeof juntaAvisosDelMismoSitio==='function')juntos=juntaAvisosDelMismoSitio(juntaAvisosPegados(juntos));
 return {lista:juntos,puestos:nuevos.length,quitados:lista.length-quedan.length,carreteraM:Math.round(tramos.reduce((s,[a,b])=>s+b-a,0))};
}
// La lista de la vuelta lleva el punto y la distancia de la ruta tal como esta: se le da la vuelta para pegarla
// y se le devuelve despues.
function fusionaVuelta(lista,pts,cum,trozos,respuestas){
 const n=pts.length,total=cum[n-1],rpts=pts.slice().reverse(),rcum=cum.map((_,k)=>total-cum[n-1-k]);
 const gira=j=>Object.assign({},j,{i:n-1-j.i,along:total-j.along});
 const r=fusionaMapa(lista.map(gira).sort((a,b)=>a.i-b.i),rpts,rcum,trozos,respuestas,MAPA_VIAS.filter(c=>!MAPA_AUTOVIA.includes(c)),
  quitadosAMano().map(([m,margen])=>[total-m,margen]));
 r.lista=r.lista.map(j=>Object.assign(gira(j),{reves:true})).reverse();
 return r;
}
let mapaResumen='';
// La llama computeJunctions al acabar. Va por detras, trozo a trozo, para no congelar la pantalla.
function indicacionesMapa(){
 const tanda=++mapaTanda;
 if(routePoints.length<3)return;
 if(!mapaEncendido()){
  if(typeof regresoAutomatico==='function'&&regresoAutomatico())preparaMapa(routePoints,routeCumulative);
  return;
 }
 const pts=routePoints,cum=routeCumulative.slice(),base=junctions.slice(),trozos=trozosDeRuta(pts,cum),respuestas=[];
 const baseReves=Array.isArray(junctionsReves)?junctionsReves.slice():null,n=pts.length;
 const trozosReves=baseReves?trozosDeRuta(pts.slice().reverse(),cum.map((_,k)=>cum[n-1]-cum[n-1-k])):[];
 const todos=trozos.concat(trozosReves);
 preparaMapa(pts,cum);
 let k=0;
 const sigue=()=>{
  if(tanda!==mapaTanda||routePoints!==pts||!mapaEncendido())return;
  if(k<todos.length){
   try{respuestas[k]=JSON.parse(window.TrabakutikMapa.sigue(JSON.stringify(todos[k].puntos)))}catch(e){respuestas[k]=null}
   k++;setTimeout(sigue,30);return;
  }
  const r=fusionaMapa(base,pts,cum,trozos,respuestas.slice(0,trozos.length)),sin=respuestas.filter(x=>!x||x.error).length;
  const v=baseReves?fusionaVuelta(baseReves,pts,cum,trozosReves,respuestas.slice(trozos.length)):null;
  mapaResumen=r.carreteraM?'En esta ruta: '+(r.carreteraM/1000).toFixed(1)+' km de carretera y calle · '+r.puestos+' avisos del mapa en lugar de '+r.quitados
   :'El mapa no ha dado carretera en esta ruta';
  if(v?.carreteraM)mapaResumen+=' · a la vuelta, '+v.puestos+' en lugar de '+v.quitados;
  if(sin)mapaResumen+=' · '+sin+' de '+todos.length+' trozos sin mapa';
  if(!r.carreteraM&&!v?.carreteraM)return;
  if(r.carreteraM)junctions=r.lista;
  if(v?.carreteraM)junctionsReves=v.lista;
  junctionWarned.clear();junctionZoomOnce.clear();
  if(typeof pintaGirosRuta==='function')pintaGirosRuta();
  enviaGirosNativos();
 };
 setTimeout(sigue,50);
}
// Pide el mapa de 40 km alrededor y el de la ruta. Si hay que bajar algo, al acabar se vuelve a calcular.
function preparaMapa(pts,cum){
 let aqui=[0,0];
 try{const p=JSON.parse(window.TrabakutikAndroid.getLastLocation()||'null');if(p&&Number.isFinite(p.lat))aqui=[p.lat,p.lon]}catch(e){}
 if(!aqui[0]&&pts?.length)aqui=pts[0];
 const muestra=[];
 if(pts?.length)for(let m=0;m<=cum[cum.length-1];m+=1000)muestra.push(puntoEnMetro(pts,cum,m));
 const antes=estadoMapa().cuadros;
 window.TrabakutikMapa.prepara(aqui[0]||0,aqui[1]||0,JSON.stringify(muestra));
 const espera=()=>{
  if(!mapaEncendido())return;
  if(estadoMapa().descargando){setTimeout(espera,3000);return}
  if(estadoMapa().cuadros>(antes||0)&&routePoints===pts)indicacionesMapa();
 };
 setTimeout(espera,1500);
}
function estadoMapa(){try{return JSON.parse(window.TrabakutikMapa.estado())}catch(e){return {}}}
// El interruptor, en el panel de «Avisos y aprendizaje».
if(typeof window!=='undefined'&&window.TrabakutikMapa&&typeof document!=='undefined'&&typeof $==='function'){
 const cont=$('avisosCopiar')?.parentElement;
 if(cont){
  const boton=document.createElement('button'),nota=document.createElement('p');
  boton.type='button';nota.className='save-status';
  const pinta=()=>{
   const si=mapaEncendido(),e=estadoMapa();
   boton.textContent='Indicaciones con mapa (en pruebas): '+(si?'activadas':'desactivadas');
   boton.setAttribute('aria-pressed',String(si));
   nota.textContent=si?[e.mensaje,e.cuadros?e.cuadros+' cuadros, '+e.mb+' MB':'',mapaResumen].filter(Boolean).join(' · '):'';
   if(si&&!$('avisosDialogo').classList.contains('hidden'))setTimeout(pinta,2000);
  };
  boton.addEventListener('click',()=>{
   const si=!mapaEncendido();
   try{if(si)localStorage.setItem(MAPA_ACTIVO,'1');else localStorage.removeItem(MAPA_ACTIVO)}catch(e){}
   mapaResumen='';
   if(si)window.TrabakutikMapa.reintenta?.();
   if(si&&routePoints.length<3)preparaMapa(null,null);
   // Al apagarlo se recalcula: vuelven los avisos de siempre.
   if(routePoints.length>2)computeJunctions();
   pinta();
  });
  cont.appendChild(boton);cont.appendChild(nota);
  $('avisosMarcados').addEventListener('click',()=>setTimeout(pinta,50));
 }
}
