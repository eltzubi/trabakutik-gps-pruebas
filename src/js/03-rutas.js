// CERCA DE MI: salida a 4 km o trazado a 1,5 km, y como mucho las 20 mas
// cercanas.
//
// Antes habia ademas un tope de 15 km de largo, y por eso el autor, parado en
// Intxorta, veia UNA ruta cuando por delante le pasaban nueve: 47 de sus 72
// rutas pasan de 15 km. Una ruta larga que te pasa a doscientos metros esta
// cerca de ti; lo larga que sea es otra cosa. El tope de largo se ha quitado.
//
// En su sitio hay un tope de CUANTAS, no de cuan largas, porque sin ninguno
// el boton no servia de nada en el sitio donde mas falta hace: 55 de sus
// rutas arrancan en 500 m de Trabakua, asi que ahi «cerca de mi» serian 62
// de 72 y la pantalla quedaria igual que con «Todas».
//
// Orden: por lo cerca que te pasa. A igualdad -en Trabakua todas salen del
// mismo punto- la mas corta primero, que es la que se puede hacer desde ahi.
const nearbyRadius=4000,nearbyPaso=1500,nearbyMaximo=20;
let nearbyCercanas=new Set();
function routeLength(i){
 const t=tracks[i];if(!t?.points?.length)return Infinity;
 if(t._nearLength===undefined){let sum=0;for(let j=1;j<t.points.length;j++)sum+=dist(t.points[j-1],t.points[j]);t._nearLength=sum}
 return t._nearLength;
}
// Lo cerca que te pilla esa ruta: por su salida o por donde pasa, lo que mande.
function distanciaCerca(i){
 const t=tracks[i];
 if(!nearbyOrigin||!(t?.points?.length>1))return Infinity;
 // La salida es un punto del propio trazado, asi que esto ya la incluye: no
 // hace falta mirarla aparte.
 return closestMeters(nearbyOrigin,t.points);
}
function dentroDeCerca(i){
 const t=tracks[i];
 return !!nearbyOrigin&&t?.points?.length>1&&
  (dist(nearbyOrigin,t.points[0])<=nearbyRadius||closestMeters(nearbyOrigin,t.points)<=nearbyPaso);
}
// Las fichas de estas rutas figuran en las dos actividades de Trabakutik.
const rutasMixtas=new Set(['muniozguren.html','iruzubieta.html','urregarai.html']);
function coincideActividad(ruta,actividad){
 return actividad==='all'||rutasMixtas.has(ruta.href)||
  ruta.color===(actividad==='bici'?'teal':'violet');
}
function indicesCercanos(actividad='all'){
 if(!nearbyOnly||!nearbyOrigin||!tracks.length)return [];
 const dentro=tracks.map((t,i)=>i).filter(i=>coincideActividad(tracks[i],actividad)&&dentroDeCerca(i));
 dentro.sort((a,b)=>distanciaCerca(a)-distanciaCerca(b)||routeLength(a)-routeLength(b));
 return dentro.slice(0,nearbyMaximo);
}
function recalculaCerca(){
 nearbyCercanas=new Set(indicesCercanos());
 nearbyCount=nearbyCercanas.size;
}
function nearTrack(i){return !nearbyOnly||nearbyCercanas.has(i)}
function updateNearbyLayers(){
 if(!nearbyOnly||!tracks.length)return;
 recalculaCerca();
 refreshRouteLayers();
}
function applyNearbyPosition(p){
 if(!nearbyOnly)return;
 nearbyOrigin=p.slice();nearbyLast=p.slice();
 updateNearbyLayers();
 showRoutesIfOpen();
 notice(nearbyCount?nearbyCount+' rutas cerca de ti · de la que más cerca te pasa a la que menos':'No hay ninguna ruta con salida a 4 km ni que te pase a 1,5 km');
}
function showRoutesIfOpen(){
 if(!$('savedDialog').classList.contains('hidden')&&!$('routeDialog').classList.contains('hidden'))showRoutes();
}
let errorCerca='',peticionCerca=0;
function posicionParaRutas(respuesta){
 const reciente=quickNativePosition()||(fixVisualGps&&Date.now()-fixVisualGps.time<120000&&fixVisualGps.accuracy<=150?position:null);
 if(reciente){respuesta(reciente,'');return}
 let fin=false;
 function termina(p,mensaje=''){
  if(fin)return;
  fin=true;clearTimeout(limite);respuesta(p,mensaje);
 }
 function error(e){
  const ultima=quickNativePosition();
  if(ultima)return termina(ultima);
  termina(null,e?.code===1?'Permite la ubicación precisa en Ajustes de Android → Trabakutik → Permisos.':'No se pudo obtener tu posición. Activa la ubicación y vuelve a intentarlo.');
 }
 const limite=setTimeout(error,13000);
 try{
  navigator.geolocation.getCurrentPosition(({coords:c})=>{
   if(!Number.isFinite(c.latitude)||!Number.isFinite(c.longitude))return error();
   if(c.accuracy>1500)return termina(null,'Ubicación demasiado imprecisa. Activa la ubicación precisa y reintenta.');
   termina([c.latitude,c.longitude],c.accuracy>150?'Ubicación aproximada (±'+Math.round(c.accuracy)+' m).':'');
  },error,{timeout:12000,maximumAge:30000,enableHighAccuracy:true});
 }catch{error()}
}
function quickNativePosition(){
 try{
  if(!window.TrabakutikAndroid?.getLastLocation)return null;
  const raw=window.TrabakutikAndroid.getLastLocation();
  if(!raw)return null;
  const info=JSON.parse(raw);
  if(!Number.isFinite(info.lat)||!Number.isFinite(info.lon)||info.age>120000||info.accuracy>150)return null;
  return [info.lat,info.lon];
 }catch(e){return null}
}
// Flechas pequeñas sobre el recorrido azul, siguiendo el orden real del GPX.
let directionArrows=L.layerGroup().addTo(map);
function calculaFlechasRuta(puntos,proyectados,giros,sentido){
 const metros=[0];
 for(let i=1;i<puntos.length;i++)metros.push(metros[i-1]+dist(puntos[i-1],puntos[i]));
 const total=metros[metros.length-1];
 function puntoEn(m){
  let izq=0,der=metros.length-1;
  while(izq+1<der){
   const mitad=(izq+der)>>1;
   if(metros[mitad]<=m)izq=mitad;else der=mitad;
  }
  const a=puntos[izq],b=puntos[der],largo=metros[der]-metros[izq];
  const t=largo?(m-metros[izq])/largo:0;
  return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
 }
 const zonas=[];
 for(const giro of giros.filter(Number.isFinite).sort((a,b)=>a-b)){
  const zona=zonas[zonas.length-1];
  // Dos cruces a 30 m o menos comparten la misma zona limpia.
  if(zona&&giro-15<=zona[1])zona[1]=giro+15;
  else zonas.push([giro-15,giro+15]);
 }
 const flechas=[],celdas=new Map(),distanciaEntreFlechas=22;
 let siguiente=50,recorrido=0,exclusion=0;
 for(let i=1;i<puntos.length;i++){
  const a=proyectados[i-1],b=proyectados[i],paso=Math.hypot(b.x-a.x,b.y-a.y);
  if(!paso)continue;
  for(;siguiente<=recorrido+paso;siguiente+=100){
   const t=(siguiente-recorrido)/paso,m=metros[i-1]+t*(metros[i]-metros[i-1]);
   while(exclusion<zonas.length&&m>zonas[exclusion][1])exclusion++;
   if(exclusion<zonas.length&&m>=zonas[exclusion][0])continue;
   const antes=puntoEn(Math.max(0,m-8)),despues=puntoEn(Math.min(total,m+8));
   if(dist(antes,despues)<3)continue; // la tangente no es fiable en una vuelta muy cerrada
   const angulo=(bearingBetween(antes,despues)+(sentido<0?180:0))%360;
   const x=a.x+t*(b.x-a.x),y=a.y+t*(b.y-a.y);
   const col=Math.floor(x/distanciaEntreFlechas),fila=Math.floor(y/distanciaEntreFlechas);
   const flecha={punto:puntoEn(m),angulo,x,y,m,oculta:false};
   for(let c=col-1;c<=col+1;c++)for(let f=fila-1;f<=fila+1;f++){
    for(const otra of celdas.get(c+','+f)||[]){
     if(Math.hypot(x-otra.x,y-otra.y)>distanciaEntreFlechas)continue;
     flecha.oculta=true;
     if(Math.abs((angulo-otra.angulo+540)%360-180)>105)otra.oculta=true;
    }
   }
   const clave=col+','+fila;
   if(!celdas.has(clave))celdas.set(clave,[]);
   celdas.get(clave).push(flecha);
   flechas.push(flecha);
  }
  recorrido+=paso;
 }
 return flechas.filter(f=>!f.oculta);
}
let ubicacionesFlechas=null,zonaFlechas=null;
function updateDirectionArrows(reutiliza=false){
 const zoom=map.getZoom();
 if(routePoints.length<2||zoom<13){
  directionArrows.clearLayers();ubicacionesFlechas=null;zonaFlechas=null;return;
 }
 const vista=map.getBounds();
 if(reutiliza&&zonaFlechas?.contains(vista))return;
 directionArrows.clearLayers();
 if(!reutiliza||!ubicacionesFlechas){
  const giros=(sentidoRuta<0?junctionsReves||junctions:junctions).map(g=>g.along);
  ubicacionesFlechas=calculaFlechasRuta(routePoints,routePoints.map(p=>map.project(p,zoom)),giros,sentidoRuta);
 }
 zonaFlechas=vista.pad(.25);
 for(const {punto,angulo} of ubicacionesFlechas){
  if(!zonaFlechas.contains(punto))continue;
  const icon=L.divIcon({className:'',iconSize:[18,22],iconAnchor:[9,11],html:'<div class="flecha-sentido" style="transform:rotate('+angulo+'deg)"><svg width="18" height="22" viewBox="0 0 18 22" aria-hidden="true"><path d="M9 2L16 19L9 15L2 19Z" fill="#ffffff" stroke="#071822" stroke-width="2.4" stroke-linejoin="round"/></svg></div>'});
  L.marker(punto,{icon,interactive:false,keyboard:false,zIndexOffset:450}).addTo(directionArrows);
 }
}
map.on('zoomend',()=>updateDirectionArrows());
map.on('moveend',()=>updateDirectionArrows(true));
function setRouteTitle(name,href){
 const title=$('mapTitle');
 title.textContent=name;
 const valid=typeof href==='string'&&/^[a-z0-9_-]+\.html$/i.test(href);
 title.disabled=!valid;
 title.dataset.href=valid?href:'';
 title.title=valid?'Abrir ficha de '+name:'Esta ruta no tiene ficha publicada';
 title.setAttribute('aria-label',valid?'Ver ficha de '+name:name);
}
$('mapTitle').onclick=()=>{
 const href=$('mapTitle').dataset.href;
 if(!href||!/^[a-z0-9_-]+\.html$/i.test(href))return;
 // La app Android intercepta el enlace y conserva el navegador GPS abierto.
 if(typeof vaALaWeb==='function')vaALaWeb();
 window.location.href='https://trabakutik.com/'+href;
};
// EL NOMBRE DEL PANEL DE ABAJO TAMBIEN ABRE LA FICHA (16 nov 2026). El
// autor: «al pulsar en los titulos de las rutas, si estan en la web, deberian
// mandar a la pagina de su ruta». En marcha la ficha de arriba esconde su
// titulo y el unico nombre a la vista es el de abajo. Hace lo mismo que el de
// arriba; sin ficha publicada (ruta propia, GPX), no hace nada.
if($('tripRuta')){
 const abre=()=>{if(!$('mapTitle').disabled)$('mapTitle').click()};
 $('tripRuta').onclick=abre;
 $('tripRuta').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();abre()}};
}
function haloRutaActiva(base){
 return base==='pnoa'||(typeof document!=='undefined'&&document.body?.classList?.contains?.('tbApp'))?'#ffffff':'#071822';
}
function verdeSenderismo(base){
 return base==='pnoa'?'#76ff03':'#2ecc71';
}
function trazoRutaActiva(puntos){
 const estilo={pane:'rutaActiva',opacity:1,interactive:false,lineCap:'round',lineJoin:'round'};
 return L.featureGroup([
  L.polyline(puntos,{...estilo,color:haloRutaActiva($('basemap')?.value),weight:9}),
  L.polyline(puntos,{...estilo,color:(typeof document!=='undefined'&&document.body?.classList?.contains?.('tbApp'))?'#0063da':'#00e5ff',weight:6})
 ]);
}
function actividadVisible(t){
 return rutasMixtas.has(t.href)?'Mixta':t.color==='teal'?'E-bike':'Senderismo';
}
function trazoRutaDeFondo(t,puntos){
 const actividad=actividadVisible(t),verde=verdeSenderismo($('basemap')?.value);
 const estilo={pane:'rutasDeFondo',weight:3,interactive:false,lineCap:'round',lineJoin:'round'};
 if(actividad==='Senderismo')return L.featureGroup([L.polyline(puntos,{...estilo,color:verde,dashArray:'6 5'})]);
 const naranja=L.polyline(puntos,{...estilo,color:'#ff8c00'});
 if(actividad==='E-bike')return L.featureGroup([naranja]);
 return L.featureGroup([naranja,L.polyline(puntos,{...estilo,color:verde,dashArray:'6 7'})]);
}
function getTrackLayer(i){
 if(!layers[i]&&tracks[i]){
  const puntos=tracks[i].points.map(p=>[p[0],p[1]]);
  layers[i]=i===chosen?trazoRutaActiva(puntos):trazoRutaDeFondo(tracks[i],puntos);
 }
 return layers[i];
}
let indiceVistaRuta=-1,capaVistaRuta=null,esperaVistaZoom=null;
function cierraVistaRuta(){
 if(esperaVistaZoom){map.off('zoomend',esperaVistaZoom);esperaVistaZoom=null}
 if(indiceVistaRuta<0)return;
 indiceVistaRuta=-1;
 capaVistaRuta?.remove();
 capaVistaRuta=null;
 clearTimeout(relojVistaRuta);relojVistaRuta=0;
 $('vistaRuta').hidden=true;
 map.fire('vistaRutaCambiada');
}
// Tambien en marcha (9 dic 2026, lo pidio el autor): tocar otra ruta solo la
// marca; cambiar exige el boton. Guiando, el mapa no se mueve de tu posicion,
// la marca se va sola a los VISTA_EN_MARCHA_MS y no cuenta el toque que va
// pegado a un zoom, un arrastre o un doble toque. La grabacion sigue.
const VISTA_EN_MARCHA_MS=10000,GESTO_RECIENTE_MS=600,ESPERA_DOBLE_TOQUE_MS=320;
let relojVistaRuta=0,ultimoGestoMapa=0,toqueVistaPendiente=0,pellizco=false;
function puedeVerRutaEnMapa(){
 return mode==='nav'&&!recordingPendingSave&&otherTracksVisible;
}
function muestraVistaRuta(i){
 const ruta=tracks[i];
 if(!ruta||i===chosen||!puedeVerRutaEnMapa())return;
 cierraVistaRuta();
 // Leaflet puede terminar el zoom anterior DESPUÉS de encuadrar el track.
 // Esperar al zoom real antes de mostrar la ficha. Guiando nunca se recentra.
 if(!guiaIniciada()&&map._animatingZoom){
  const seleccion=chosen;
  esperaVistaZoom=()=>{
   esperaVistaZoom=null;
   if(chosen===seleccion&&tracks[i]===ruta&&!guiaIniciada())muestraVistaRuta(i);
  };
  map.once('zoomend',esperaVistaZoom);
  return;
 }
 indiceVistaRuta=i;
 const puntos=ruta.points.map(p=>[p[0],p[1]]);
 const trazo={pane:'rutaActiva',interactive:false,lineCap:'round',lineJoin:'round',opacity:1};
 capaVistaRuta=L.featureGroup([
  L.polyline(puntos,{...trazo,color:'#071822',weight:10}),
  L.polyline(puntos,{...trazo,color:'#ff4faa',weight:6}),
 ]).addTo(map);
 $('vistaRutaNombre').textContent=toName(ruta);
 const enlace=$('vistaRutaFicha');
 enlace.hidden=!/^[a-z0-9_-]+\.html$/i.test(ruta.href||'');
 if(!enlace.hidden)enlace.href='https://trabakutik.com/'+ruta.href;
 $('vistaRuta').hidden=false;
 const enMarcha=guiaIniciada();
 $('vistaRutaElegir').textContent=enMarcha?'Cambiar a esta ruta':'Elegir ruta';
 if(enMarcha){
  relojVistaRuta=setTimeout(cierraVistaRuta,VISTA_EN_MARCHA_MS);
  map.fire('vistaRutaCambiada');
  return;
 }
 const lienzo=$('map'),tam=map.getSize();
 const margen=Math.min(lienzo.clientWidth,lienzo.clientHeight)/(2*Math.SQRT2);
 const padding=[Math.max(28,tam.x/2-margen+26),Math.max(28,tam.y/2-margen+26)];
 map.fitBounds(capaVistaRuta.getBounds(),{padding,maxZoom:16,animate:false,reset:true});
 map.fire('vistaRutaCambiada');
}
function rutaDeFondoEnPunto(punto){
 let indice=-1,menor=12;
 for(let i=0;i<layers.length;i++){
  if(i===chosen||!layers[i]||!map.hasLayer(layers[i]))continue;
  const linea=layers[i].getLayers()[0];
  const cerca=linea?.closestLayerPoint(punto);
  if(cerca&&cerca.distance<menor){menor=cerca.distance;indice=i}
 }
 return indice;
}
function gestoMapa(){ultimoGestoMapa=Date.now()}
function tocaRutaEnMapa(e){
 if(!puedeVerRutaEnMapa()||$('mapasPanel')?.hidden===false||!e.layerPoint)return;
 const i=rutaDeFondoEnPunto(e.layerPoint);
 if(i>=0)muestraVistaRuta(i);
}
map.on('click',e=>{
 if(!guiaIniciada()){tocaRutaEnMapa(e);return}
 if(Date.now()-ultimoGestoMapa<GESTO_RECIENTE_MS)return;
 clearTimeout(toqueVistaPendiente);
 toqueVistaPendiente=setTimeout(()=>{toqueVistaPendiente=0;tocaRutaEnMapa(e)},ESPERA_DOBLE_TOQUE_MS);
});
map.on('dblclick',()=>{clearTimeout(toqueVistaPendiente);toqueVistaPendiente=0;gestoMapa()});
map.on('dragend zoomstart',gestoMapa);
{
 const lienzoToques=map.getContainer?.();
 lienzoToques?.addEventListener?.('touchstart',e=>{if(e.touches.length>1)pellizco=true},{passive:true});
 lienzoToques?.addEventListener?.('touchend',e=>{if(pellizco){gestoMapa();if(!e.touches.length)pellizco=false}},{passive:true});
}
$('vistaRutaCerrar')?.addEventListener('click',cierraVistaRuta);
$('vistaRutaElegir')?.addEventListener('click',()=>{
 if(indiceVistaRuta>=0&&puedeVerRutaEnMapa())selectRoute(indiceVistaRuta);
});
function refreshRouteLayers(){
 const muestraFondo=otherTracksVisible&&routeListScope!=='current';
 if(!muestraFondo||(indiceVistaRuta>=0&&nearbyOnly&&!nearTrack(indiceVistaRuta)))cierraVistaRuta();
 $('backgroundRouteLegend')?.classList.toggle('hidden',!muestraFondo);
 map.fire('rutasDeFondoCambiadas');
 tracks.forEach((t,i)=>{
  const show=i===chosen||(muestraFondo&&(!nearbyOnly||nearTrack(i)));
  if(show){const layer=getTrackLayer(i);if(layer&&!map.hasLayer(layer))layer.addTo(map);}
  else if(layers[i]){map.removeLayer(layers[i]);layers[i]=null;}
 });
 if(chosen>=0&&layers[chosen])layers[chosen].bringToFront();
 if(savedLine)savedLine.bringToFront();
}
map.on('fondoCambiado',({key})=>{
 const activa=savedLine||layers[chosen];
 activa?.getLayers()[0]?.setStyle({color:haloRutaActiva(key)});
 layers.forEach((layer,i)=>{
  if(!layer||i===chosen)return;
  const actividad=actividadVisible(tracks[i]);
  if(actividad!=='E-bike'){
   const lineas=layer.getLayers();
   lineas[lineas.length-1].setStyle({color:verdeSenderismo(key)});
  }
 });
});
function drawAll(){
 layers.forEach(l=>{if(l)map.removeLayer(l)});layers=[];
 refreshRouteLayers();
 if(chosen>=0){
  if(typeof window!=='undefined'&&window.encuadraRutaTb)window.encuadraRutaTb(layers[chosen].getBounds());
 else map.fitBounds(layers[chosen].getBounds(),{padding:[35,35]});
  $('title').textContent=toName(tracks[chosen]);
  setRouteTitle(toName(tracks[chosen]),tracks[chosen].href);
  $('distance').textContent=(typeof document!=='undefined'&&document.body?.classList?.contains?.('tbApp'))?(datosDeRuta[tracks[chosen].href]||fmt(routeLength(chosen))):'Ruta activa en cian';
 }
 if(savedLine) savedLine.bringToFront();
 syncScopeMap();
 updateDirectionArrows();
}
$('eye').onclick=()=>{
 otherTracksVisible=!otherTracksVisible;
 refreshRouteLayers();
 $('eye').setAttribute('aria-pressed',String(otherTracksVisible));
 $('eye').setAttribute('aria-label',otherTracksVisible?'Ocultar rutas de fondo':'Mostrar rutas de fondo');
 $('eye').title=otherTracksVisible?'Ocultar rutas de fondo':'Mostrar rutas de fondo';
 // El numero de rutas cargadas y cual es la primera de la lista (la mas nueva): asi, si una ruta no sale en el
 // movil, se ve de un vistazo si la lista esta entera o es una copia vieja (3 dic 2026: «en la apk no esta»).
 const cuantas=tracks.length?' · '+tracks.length+' rutas'+(tracks[0]?' · la primera: '+toName(tracks[0]):''):'';
 notice((otherTracksVisible?'Rutas de fondo visibles':'Rutas de fondo ocultas')+cuantas);
};
function updateNativeLaunchLink(){
 // El boton de guardar el mapa depende de que haya ruta, y esta funcion se
 // llama en los cuatro sitios donde la ruta cambia. pintaMandos lo repasa
 // ademas en cada posicion, por si alguna vez se carga una ruta por otro
 // camino -un GPX importado, por ejemplo-.
 pintaBotonMapa();
 const link=$('openNativeGps');
 if(window.TrabakutikAndroid||!/Android/i.test(navigator.userAgent)||chosen<0||!tracks[chosen]?.href){
  link.classList.add('hidden');link.removeAttribute('href');return;
 }
 const slug=tracks[chosen].href.replace(/\.html$/,'');
 if(!/^[a-z0-9_-]+$/i.test(slug)){link.classList.add('hidden');return;}
 link.href=enlaceApp(slug);
 link.classList.remove('hidden');
}
async function fetchRouteJson(url,options={}){
 const controller=new AbortController();
 const timer=setTimeout(()=>controller.abort(),15000);
 try{
  const response=await fetch(url,{...options,signal:controller.signal});
  if(!response.ok)throw new Error('HTTP '+response.status);
  const data=await response.json();
  // La ficha y el creador piden aquí la misma línea detallada.
  const slug=String(url).match(/\/Rutas-Mallabia\/main\/data\/([a-z0-9_-]+)\.json$/i)?.[1];
  if(slug&&data?.tracks?.[0])data.tracks[0].points=trazadoRevisado(slug,data.tracks[0].points);
  return data;
 }finally{clearTimeout(timer)}
}
let selectedRouteRequest=0;
// HASTA QUE LLEGA EL TRAZADO FINO, NO SE AVISA DE GIROS (3 dic 2026, el autor: «cuando cambio de ruta
// falla todo, empieza a avisar mal, y luego, segun me voy haciendo con la ruta, mejora»). Al elegir
// una ruta se usa primero la GENERAL (simplificada a 10 m, 37 m entre puntos, sin los cruces de OSM) y
// el fino se baja despues; mientras tanto -y si no hay cobertura, hasta 15 s- los giros salian de una
// linea que no es la buena y se mandaban tambien al servicio de Android. «rutaFinaPendiente» guarda el
// numero de peticion; vale solo si sigue siendo la ultima y hay ruta elegida (abrir una guardada o
// crear una la invalida sola). Si el fino no llega, se vuelve a avisar con la general, como antes.
let rutaFinaPendiente=0;
function esperandoRutaFina(){return rutaFinaPendiente>0&&rutaFinaPendiente===selectedRouteRequest&&chosen>=0}
function liberaRutaFina(i,request){
 if(rutaFinaPendiente!==request||chosen!==i||selectedRouteRequest!==request)return;
 rutaFinaPendiente=0;
 try{computeJunctions()}catch(e){console.warn('Giros de la ruta general no calculados',e)}
}
async function loadDetailedSelected(i,request){
 const slug=tracks[i]?.href?.replace(/\.html$/,'');
 if(!slug||!/^[a-z0-9_-]+$/i.test(slug)){liberaRutaFina(i,request);return}
 try{
  // El mapa general tiene una simplificación de 10 m; cada ficha conserva 1 m.
  const url='https://raw.githubusercontent.com/eltzubi/Rutas-Mallabia/main/data/'+slug+'.json';
  const payload=await fetchRouteJson(url,{cache:'no-store'});
  const pts=payload.tracks?.[0]?.points;
  if(!Array.isArray(pts)||pts.length<2||pts.length>15000||!pts.every(p=>Array.isArray(p)&&Number.isFinite(p[0])&&Number.isFinite(p[1])))throw new Error('Trazado detallado no válido');
  if(chosen!==i||selectedRouteRequest!==request)return;
  // Antes esto era SOLO para dibujar, por miedo a «mandar 10.000 puntos al
  // servicio». Ese miedo era a un fantasma: medidos los 70 tracks, el mayor
  // tiene 2.302 puntos y la mediana 1.058, y setRoute admite 15.000.
  // Mientras tanto la línea que se VEÍA era la fina y la que se MEDÍA era la
  // gorda -37 m entre puntos, hasta 7,5 m de separación entre una y otra-.
  // Dos líneas distintas: de ahí que el punto pareciera pegado al track y el
  // aviso dijera «a 15 m», y de ahí que la flecha fuera a saltos.
  const detailedLine=pts.map(p=>[p[0],p[1],Number.isFinite(p[2])?p[2]:null]);
  if(layers[i])map.removeLayer(layers[i]);
  layers[i]=trazoRutaActiva(detailedLine).addTo(map).bringToFront();
  // Y ahora sí: la fina manda también para medir. Se rehacen los cruces -que
  // recalculan routeCumulative- y se le manda al servicio.
  if(detailedLine.length<=12000){
   routePoints=detailedProfilePoints=detailedLine;pintaBotonMapa();
   ultimoAlong=ultimoPuntoAlong=null;alongPrevio=null;alongAcum=0;
   liveProfileAlong=null;liveNativeMetrics=null;faltaSubidaRuta=null;
   // LOS PUNTOS PRIMERO, LOS GIROS DESPUES. Aqui estaba al reves:
   // computeJunctions acaba mandando los giros al servicio, asi que durante
   // unos milisegundos el servicio tenia los giros del trazado FINO contra
   // la ruta GENERAL, y los indices que caben en la ruta vieja apuntan a
   // otro sitio. Una posicion que entre justo ahi canta un giro a cientos
   // de metros de donde toca. Lo avisa por escrito el comentario de
   // enviaGirosNativos: «los giros van SIEMPRE detras de los puntos».
   // Se vacia la lista antes de mandar los puntos para que el servicio no
   // se quede ni un instante con los giros viejos sobre la linea nueva;
   // computeJunctions le manda enseguida los buenos.
   if(rutaFinaPendiente===request)rutaFinaPendiente=0;   // llego el fino: ya se puede avisar
   junctions=[];junctionsReves=null;
   try{syncNativeRoute()}catch(e){console.warn('Ruta fina no enviada',e)}
   computeJunctions();
   updateElevation();
   aplicaCruces();   // y los cruces de OSM sobre la linea fina, que es la buena
  }
  liberaRutaFina(i,request);   // con mas de 12.000 puntos el fino no se usa: se avisa con la general
  notice(guiaIniciada()?'Ruta Garmin con detalle · grabando y avisando de los giros':'Ruta Garmin cargada · pulsa Navegar track');
 }catch(e){
  if(chosen===i&&selectedRouteRequest===request)notice('Ruta cargada · detalle original no disponible, usando trazado general');
  liberaRutaFina(i,request);
  console.warn('No se pudo cargar el trazado detallado',e);
 }
}
function selectRoute(i){
 cierraVistaRuta();
 hitosDeAviso=[];
 const request=++selectedRouteRequest;
 rutaFinaPendiente=request;
 activeSavedId=null;$('clearActiveRoute').classList.remove('hidden');
 resetOffRoute(guiaIniciada()&&routePoints.length>1);resetJunctionView();junctionWarned.clear();junctionZoom=null;
 if(savedLine){map.removeLayer(savedLine);savedLine=null}
 chosen=i;
 navProfileCollapsed=true;
 profileHeightsError=false;
 updateNativeLaunchLink();

 // Los cruces llegan con la ruta fina, no con la gorda: hasta que llegue, sin
 // cruces, y computeJunctions solo avisa de curvas de herradura.
 crucesOsm=[];
 routePoints=tracks[i].points.map(p=>[p[0],p[1]]);pintaBotonMapa();
 // Ocultar el análisis anterior antes de pintar, sin esperar al cálculo diferido de giros.
 if(typeof revisaRetrocesos==='function'&&revisionEnApp())revisaRetrocesos();
 updateElevation();
 drawAll();
 if(typeof window!=='undefined')window.proRutaAbierta?.(tracks[i].href);
 $('savedDialog').classList.add('hidden');
 notice('Ruta seleccionada · preparando recorrido');
 // Primero devolver control al navegador y pintar; calcular los giros
 // en el siguiente ciclo, sin bloquear la apertura desde la ficha.
 setTimeout(()=>{
  if(chosen!==i||selectedRouteRequest!==request)return;
  // Los puntos primero, siempre. syncNativeRoute manda tambien los giros que
  // haya, y computeJunctions los recalcula y los vuelve a mandar detras.
  // Vaciados antes, como en loadDetailedSelected: los que hay aqui son los de
  // la ruta anterior y no pueden llegar al servicio ni un instante.
  junctions=[];junctionsReves=null;
  try{syncNativeRoute()}catch(e){console.warn('Ruta no enviada',e)}
  computeJunctions();
  if(guiaIniciada())enciendeNavegacionNativa();
  aplicaCruces();
  notice('Ruta seleccionada · cargando detalle del Garmin');
  loadDetailedSelected(i,request);
 },60);
}
let routeListScope='all',actividadRutas='all';
function syncScopeMap(){
 nearbyOnly=routeListScope==='near';
 if(nearbyOnly)recalculaCerca();else{nearbyCercanas=new Set();nearbyCount=0}
 refreshRouteLayers();
 if(routeListScope==='current')notice('Mostrando solo la ruta actual');
 else if(routeListScope==='near')notice(nearbyOrigin?nearbyCount+' rutas cercanas disponibles':'Buscando ubicación GPS…');
 else notice(otherTracksVisible?'Mostrando rutas de Trabakutik':'Mapa limpio · pulsa el icono de capas para ver todas las rutas');
}
function showRoutes(){
 const q=$('search').value.toLowerCase().trim(),list=$('items');list.replaceChildren();
 document.querySelectorAll('#routeListScope button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.scope===routeListScope)));
 $('routeListActivity').classList.toggle('hidden',routeListScope==='current');
 document.querySelectorAll('#routeListActivity button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.activity===actividadRutas)));
 if(routeListScope==='near'&&!nearbyOrigin){list.textContent=errorCerca||'Buscando tu posición GPS…';return}
 if(routeListScope==='current'&&chosen<0){list.textContent=routePoints.length>1?'Ruta propia activa: '+$('mapTitle').textContent:'No hay una ruta activa';return}
 let n=0;
 const indices=routeListScope==='near'?indicesCercanos(actividadRutas)
  :routeListScope==='current'?[chosen]:tracks.map((t,i)=>i).filter(i=>coincideActividad(tracks[i],actividadRutas));
 if(routeListScope==='near'&&nearbyOrigin&&!indices.length){
  const otras=tracks.map((t,i)=>({i,d:distanciaCerca(i)}))
   .filter(({i,d})=>Number.isFinite(d)&&coincideActividad(tracks[i],actividadRutas)&&resultadoRuta(tracks[i],q))
   .sort((a,b)=>a.d-b.d).slice(0,10);
  if(otras.length)list.textContent='Sin rutas próximas. Estas son las más cercanas del catálogo.';
  indices.push(...otras.map(r=>r.i));
 }
 indices.forEach(i=>{
  const t=tracks[i];
  const resultado=resultadoRuta(t,q);if(!resultado)return;
  n++;const b=document.createElement('button');b.className='routeitem';
  // Titulo arriba y, debajo, los kilometros y el desnivel: eligiendo ruta en
  // el monte es lo primero que uno mira. Salen de rutas.json, el mismo sitio
  // que los titulos; si no estan, la fila se queda solo con el nombre.
  const txt=document.createElement('span');txt.className='ri-txt';
  const nom=document.createElement('span');nom.className='ri-name';nom.textContent=resultado;txt.append(nom);
  if(datosDeRuta[t.href]){const km=document.createElement('span');km.className='ri-km';const nivel=nivelRuta(datosDeRuta[t.href]);km.textContent=datosDeRuta[t.href]+(nivel?' · Esfuerzo '+nivel.toLowerCase():'');txt.append(km)}
  const actividad=document.createElement('span');actividad.className='ri-km';actividad.textContent=actividadVisible(t);
  txt.append(actividad);
  if(routeListScope==='near'){
   const cerca=distanciaCerca(i);
   if(Number.isFinite(cerca)){
    const acceso=document.createElement('span');acceso.className='ri-km';
    acceso.textContent=fmt(cerca)+' hasta el trazado';
    txt.append(acceso);
   }
  }
  b.append(txt);
  const mark=document.createElement('span');const uniendo=typeof modoUnirActivo==='function'&&modoUnirActivo();mark.textContent=uniendo?'Añadir':i===chosen?'Seleccionada':'Ver';b.append(mark);b.onclick=()=>uniendo?eligeRutaParaUnir(i):selectRoute(i);list.append(b);
 });
 if(!n)list.textContent=routeListScope==='near'?'Sin coincidencias a 1,5 km del recorrido o 4 km de la salida.':'Sin coincidencias';
 if(routeListScope==='near'&&errorCerca)list.prepend(errorCerca);
}
document.querySelectorAll('#routeListScope button').forEach(b=>b.onclick=()=>{
 routeListScope=b.dataset.scope;
 const turno=++peticionCerca;
 errorCerca='';
 if(routeListScope==='near')nearbyOrigin=null;
 syncScopeMap();
 if(routeListScope==='near')posicionParaRutas((p,mensaje)=>{
  if(turno!==peticionCerca||routeListScope!=='near')return;
  errorCerca=mensaje;
  if(p)applyNearbyPosition(p);
  showRoutes();
 });
 showRoutes();
});
document.querySelectorAll('#routeListActivity button').forEach(b=>b.onclick=()=>{
 actividadRutas=b.dataset.activity;
 showRoutes();
});
$('search').oninput=showRoutes;
function changeMode(m){
 if(m!=='nav')cierraVistaRuta();
 centrarEditorAlLocalizar=false;
 if(m!=='create')cancelaAlternativas();
 if(m!=='create'){cancelaMapaGps();$('saveCreated').disabled=drawPoints.length<2}

 const creating=m==='create';
 $('modeNav').textContent=creating?'← Salir':'⌖ Navegar';
 const actions=$('createActions'),profile=$('elevationPanel'),modes=document.querySelector('.modes');
 if(creating){$('map').appendChild(actions);$('creadorBarra').prepend(modes)}else{document.querySelector('footer.bottom').prepend(modes);modes.after(actions)}
 if(creating)$('map').appendChild(profile);else document.querySelector('footer.bottom').before(profile);
 document.body.classList.toggle('creating-route',creating);
 // Al crear, el fondo suma todas las rutas de Mis rutas (12-alternativas).
 if(typeof map!=='undefined'&&otherTracksVisible)map.fire?.('rutasGuardadasCambiadas');
 if(m==='create'&&junctionActive>=0)resetJunctionView();mode=m;for(const [key,b] of [['nav','modeNav'],['create','modeCreate']])$(b).setAttribute('aria-pressed',String(m===key));
 // Dos pestanas, no tres. «Grabacion» era un modo aparte y no lo es: el
 // servicio navega y graba a la vez desde siempre, y desde que la guia
 // funciona tambien grabando lo unico que separaba a «Navegar» de
 // «Grabacion» era que fila de botones se veia. Lo dijo el autor: «si abro
 // ruta o cargo ruta, con dar grabacion y yo me mueva ya estaria
 // navegando». Asi que en «Ruta» se ven las dos filas y el unico modo de
 // verdad que queda es «Crear», que cambia la pantalla entera.
 $('navActions').classList.toggle('hidden',m!=='nav'||!enLaApp);

 $('recordActions').classList.toggle('hidden',m!=='nav'||!enLaApp);
 $('soloApp').classList.toggle('hidden',enLaApp||m!=='nav');
 if(m==='create'&&!calculandoMapaGps)estadoMapaGps('');$('createActions').classList.toggle('hidden',m!=='create');$('drawTip').hidden=m!=='create';if(m==='create')cargaCaminosOsm();   // para poder calcular sin cobertura
 if(m==='create'&&!redGps){notice('Preparando caminos y alturas…');fetch('data/alturas.json',{cache:'no-cache'}).then(r=>r.ok?r.json():null).catch(()=>null).then(alt=>{alturasGps=alt;if(!anclasGps.length&&!calculandoMapaGps)redGps=construyeRed(tracks,alturasGps);notice(alt?'Red y desniveles disponibles. Marca el inicio.':'Red lista; no se han podido cargar las alturas.');}).catch(()=>notice('No se pudo preparar la red.'))}notice(m==='create'?'Marca puntos sobre las rutas. En un cruce, elige la bolita azul de continuación':routePoints.length>1?(guiaIniciada()?'Siguiendo la ruta seleccionada':'Ruta cargada · pulsa Navegar track'):'Elige una ruta para empezar a navegar');map.closePopup();updateElevation();map.fire('modoCreadorCambiado');setTimeout(()=>map.invalidateSize(),60)}
$('modeNav').onclick=()=>changeMode('nav');$('modeCreate').onclick=()=>changeMode('create');$('crearDesdeRuta').onclick=()=>{changeMode('create');if(typeof creaDesdeRutaAbierta==='function')creaDesdeRutaAbierta()};
const CELDA_M=15,PASO_M=5,MAX_ENGANCHE_M=120,MARCA_LARGA=120,LAT0=43.2,KX=111320*Math.cos(LAT0*Math.PI/180);
let redGps=null,anclasGps=[],tramosGps=[],alturasGps=null,createdSavedItem=null;
// Los puntos manuales solo pertenecen al borrador: nunca se añaden a las
// conexiones ni a las cestas de la red pública de caminos.
// Se quedan declaradas -en el valor de «Caminos»- porque las miran el
// manejador del mapa y mueveAnclaGps; ya nadie las cambia.
let trazadoManual=false;

// Para las pruebas: en la pagina «module» no existe y esto no hace nada. El
// estado se exporta con accesores, que leen la variable de verdad.
if(typeof module==='object'&&module&&module.exports){
 module.exports={routeLength,distanciaCerca,dentroDeCerca,coincideActividad,indicesCercanos,recalculaCerca,nearTrack,
  calculaFlechasRuta,haloRutaActiva,fetchRouteJson,nearbyRadius,nearbyPaso,nearbyMaximo};
 Object.defineProperties(module.exports,{
  nearbyCercanas:{get:()=>nearbyCercanas,enumerable:true}});
}
