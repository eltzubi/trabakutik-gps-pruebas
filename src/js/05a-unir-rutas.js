// UNIR TUS RUTAS EN UNA NUEVA (pieza 05a).
//
// Lo pidio el autor: «deberia ser facil crear rutas entre mis rutas». Antes
// «Crear ruta» abria un borrador vacio aunque hubiera una ruta abierta, y para
// unir dos rutas habia que marcar a mano 7 a 10 puntos. Ahora:
//   1. «Crear ruta» con una ruta abierta la carga ENTERA como primer tramo.
//   2. «Añadir ruta mía» (en el creador) abre la lista de tus rutas; la que
//      elijas se añade al final: un enlace desde el ultimo punto hasta el
//      extremo mas cercano de la ruta (lo calcula el mismo planificador de
//      siempre) y despues su trazado entero, del lado que continua.
// Usa el modelo de siempre (anclasGps, tramosGps): cada ruta añadida es UN
// tramo y el enlace es otro, asi que Deshacer, Rehacer, las letras y Guardar
// funcionan sin tocar nada.
//
// Un enlace de menos de ENLACE_MINIMO metros no se calcula: los extremos ya
// se tocan. El borrador se queda en `unirPendiente` solo mientras se espera a
// que el autor decida si el enlace va en recta (cuando no hay camino).
const ENLACE_MINIMO=10;
let unirSelector=false,unirPendiente=null,baseUnirCargada=null;

function modoUnirActivo(){
 return unirSelector&&typeof document!=='undefined'&&!$('savedDialog').classList.contains('hidden');
}
// Puntos validos [lat,lon,alt|null]; el resto se tira.
function puntosParaUnir(pts){
 return (Array.isArray(pts)?pts:[]).filter(p=>Array.isArray(p)&&Number.isFinite(p[0])&&Number.isFinite(p[1]))
  .map(p=>[p[0],p[1],Number.isFinite(p[2])?p[2]:null]);
}
// La ruta en el sentido que continua desde `desde`: si su otro extremo esta
// mas cerca, se da la vuelta. `enlace` son los metros hasta el extremo elegido.
function orientaRutaParaUnir(pts,desde){
 if(!desde||pts.length<2)return {pts,invertida:false,enlace:0};
 const i=dist(desde,pts[0]),f=dist(desde,pts[pts.length-1]);
 return f<i?{pts:pts.slice().reverse(),invertida:true,enlace:f}:{pts,invertida:false,enlace:i};
}
function largoDeRuta(pts){let m=0;for(let i=1;i<pts.length;i++)m+=dist(pts[i-1],pts[i]);return m}
// Añade la ruta ENTERA como un tramo, desde el ultimo punto del borrador (o
// desde su propio inicio si el borrador esta vacio). No calcula nada.
function anadeRutaAlBorrador(pts){
 let ini;
 if(!anclasGps.length){
  ini=nodoManualGps(pts[0][0],pts[0][1],pts[0][2]);
  anclasGps.push(ini);tramosGps.push([ini]);
 }else ini=anclasGps[anclasGps.length-1];
 const ultimo=pts[pts.length-1];
 const cierre=cierraEnElInicio(ultimo);
 const fin=cierre!==null?cierre:nodoManualGps(ultimo[0],ultimo[1],ultimo[2]);
 const tr=[ini,...pts.slice(1,-1).map(q=>nodoManualGps(q[0],q[1],q[2])),fin];
 tr.mapa=true;
 anclasGps.push(fin);tramosGps.push(tr);
 updateDraw();
}
// Une una ruta al borrador. Devuelve true si quedo añadida; false si hace
// falta que el autor decida (enlace en recta) o no se pudo.
async function unirRutaAlBorrador(puntos,nombre){
 if(typeof enBici==='function'&&enBici()){notice('El track añadido no tiene comprobación ciclista.');return false}
 if(calculandoMapaGps){notice('Espera a que termine el cálculo.');return false}
 if(!redGps){notice('Preparando los caminos… vuelve a probar en unos segundos.');return false}
 let pts=puntosParaUnir(puntos);
 if(pts.length<2){notice('Esa ruta no tiene trazado.');return false}
 tramoSinCamino=null;unirPendiente=null;
 const etiqueta=nombre?'«'+nombre+'»':'la ruta';
 if(!anclasGps.length){
  anadeRutaAlBorrador(pts);
  notice('Ruta '+etiqueta+' cargada · '+fmt(largoDeRuta(pts))+'. Añade otra con «Añadir ruta mía».');
  return true;
 }
 const ultimo=redGps.nodos[anclasGps[anclasGps.length-1]];
 const {pts:orientada,enlace}=orientaRutaParaUnir(pts,ultimo);
 pts=orientada;
 let textoEnlace='sin enlace: se tocan';
 if(enlace>=ENLACE_MINIMO){
  const antes=anclasGps.length,ancla=anclasGps[antes-1];
  unirPendiente={pts,nombre,ancla};
  await planificaTramoMapa(ultimo.slice(0,2),pts[0].slice(0,2));
  if(anclasGps.length===antes){
   // Sin camino: planificaTramoMapa ya dejo ofrecida la recta (botón del
   // estado). Si no la ofrece, no hay nada pendiente.
   if(!tramoSinCamino)unirPendiente=null;
   return false;
  }
  unirPendiente=null;
  textoEnlace='enlace de '+fmt(enlace);
  estadoMapaGps('');
 }
 anadeRutaAlBorrador(pts);
 notice('Añadida '+etiqueta+' · '+textoEnlace+' · '+fmt(largoDeRuta(pts)));
 return true;
}
// Lo llama «Unir en recta» (uneEnRectaMapa) cuando acaba: si esa recta era el
// enlace de una ruta a medio añadir, se termina de añadir.
function continuaUnionRuta(hasta){
 const p=unirPendiente;unirPendiente=null;
 if(!p||!hasta||dist(hasta,p.pts[0])>1||anclasGps.length<2||anclasGps[anclasGps.length-2]!==p.ancla)return false;
 anadeRutaAlBorrador(p.pts);
 notice('Añadida «'+(p.nombre||'la ruta')+'» · enlace en recta · '+fmt(largoDeRuta(p.pts)));
 return true;
}
// El trazado de una ruta de tu lista: el fino de su ficha (1 m) y, si no
// llega, el general del mapa (10 m).
async function trazadoDeRutaPropia(i){
 const t=tracks[i];
 const general=()=>t.points.map(p=>[p[0],p[1],Number.isFinite(p[2])?p[2]:null]);
 const slug=t?.href?.replace(/\.html$/,'');
 if(!slug||!/^[a-z0-9_-]+$/i.test(slug))return general();
 try{
  const carga=await fetchRouteJson('https://raw.githubusercontent.com/eltzubi/Rutas-Mallabia/main/data/'+slug+'.json');
  const pts=carga.tracks?.[0]?.points;
  if(Array.isArray(pts)&&pts.length>1&&pts.length<=15000&&pts.every(p=>Array.isArray(p)&&Number.isFinite(p[0])&&Number.isFinite(p[1])))
   return pts.map(p=>[p[0],p[1],Number.isFinite(p[2])?p[2]:null]);
 }catch(e){}
 return general();
}
// La red de caminos del creador tarda un instante en estar lista tras abrirlo.
function esperaRedCreador(ms=12000){
 return new Promise(ok=>{
  const t0=Date.now();
  (function mira(){
   if(redGps||Date.now()-t0>ms)return ok(!!redGps);
   setTimeout(mira,120);
  })();
 });
}
// «Crear ruta» con una ruta abierta: se carga entera como primer tramo.
async function creaDesdeRutaAbierta(){
 if(typeof enBici==='function'&&enBici())return false;
 if(anclasGps.length||routePoints.length<2||routePoints===baseUnirCargada)return false;
 const abierta=routePoints,nombre=($('mapTitle')?.textContent||'').trim();
 const i=chosen;
 baseUnirCargada=abierta;
 notice('Cargando la ruta abierta en el creador…');
 let pts=abierta;
 // Con la ruta del catalogo, el trazado fino (el abierto puede ser aun el general).
 if(i>=0&&tracks[i]&&abierta.length<=tracks[i].points.length)pts=await trazadoDeRutaPropia(i);
 if(!await esperaRedCreador()||anclasGps.length||mode!=='create'){baseUnirCargada=null;return false}
 const ok=await unirRutaAlBorrador(pts,i>=0&&tracks[i]?toName(tracks[i]):nombre);
 return ok;
}
// La lista de tus rutas, la de siempre, pero eligiendo una se AÑADE al borrador.
function abreSelectorUnion(){
 if(typeof cancelaAlternativas==='function')cancelaAlternativas();
 unirSelector=true;
 $('rutasTitulo').textContent='Añadir una ruta mía';
 $('rutasTabs').classList.add('hidden');
 $('savedItems').classList.add('hidden');
 $('routeDialog').classList.remove('hidden');
 $('savedDialog').classList.remove('hidden');
 $('search').value='';
 if(routeListScope!=='all')document.querySelector('#routeListScope [data-scope="all"]').click();
 actividadRutas='all';
 showRoutes();
}
function cierraSelectorUnion(){
 if(!unirSelector)return;
 unirSelector=false;
 $('rutasTitulo').textContent='Mis rutas';
 $('rutasTabs').classList.remove('hidden');
}
async function eligeRutaParaUnir(i){
 cierraSelectorUnion();
 $('savedDialog').classList.add('hidden');
 notice('Buscando el enlace con «'+toName(tracks[i])+'»…');
 const pts=await trazadoDeRutaPropia(i);
 return unirRutaAlBorrador(pts,toName(tracks[i]));
}
if(typeof document!=='undefined'&&typeof $==='function'&&$('creaAnadirRuta')&&typeof $('creaAnadirRuta').addEventListener==='function'){
 $('creaAnadirRuta').addEventListener('click',abreSelectorUnion);
 $('closeSaved').addEventListener('click',cierraSelectorUnion);
}
if(typeof module==='object'&&module&&module.exports){
 module.exports={ENLACE_MINIMO,modoUnirActivo,puntosParaUnir,orientaRutaParaUnir,largoDeRuta,anadeRutaAlBorrador,unirRutaAlBorrador,continuaUnionRuta,trazadoDeRutaPropia,esperaRedCreador,creaDesdeRutaAbierta,abreSelectorUnion,cierraSelectorUnion,eligeRutaParaUnir};
 Object.defineProperties(module.exports,{unirPendiente:{get:()=>unirPendiente,set:v=>{unirPendiente=v},enumerable:true},unirSelector:{get:()=>unirSelector,set:v=>{unirSelector=v},enumerable:true},baseUnirCargada:{get:()=>baseUnirCargada,set:v=>{baseUnirCargada=v},enumerable:true}});
}
