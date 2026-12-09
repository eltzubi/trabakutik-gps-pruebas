// Estado del bloqueo de pantalla (ver «BLOQUEAR LA PANTALLA» mas abajo):
// arriba, porque pintaDespeja lo lee y puede correr antes de llegar alli.
let bloqueada=false,quitaReloj=null;
const QUITA_MS=1000;
// EN IPHONE NO HAY APLICACION, Y MANDAR A BAJARSELA ES UN CALLEJON SIN SALIDA:
// lo que hay en instalar.html es un APK de Android, y un iPhone no lo puede
// instalar -Apple solo deja instalar desde su tienda, y esto no esta ahi-.
// Asi que a un iPhone se le dice lo que SI puede hacer. Un iPad moderno se
// declara «Macintosh», y por eso se mira tambien si la pantalla es tactil.
const esApple=/iP(hone|od|ad)/.test(navigator.userAgent)||
  (/Mac/i.test(navigator.userAgent)&&navigator.maxTouchPoints>1);
if(!enLaApp){
 $('navActions').classList.add('hidden');$('recordActions').classList.add('hidden');
 $('soloApp').classList.remove('hidden');
 if(esApple){
  $('soloAppTitulo').textContent='En iPhone no hay aplicación';
  $('soloAppTexto').textContent='Los avisos con el móvil en el bolsillo los tiene que dar una aplicación, '+
   'y en iPhone solo se instalan desde el App Store: esta no está ahí. Aquí puedes ver el mapa y las rutas, '+
   'crear la tuya, bajarte el GPX y navegar con la pantalla encendida. Si añades esta página a la pantalla '+
   'de inicio —Compartir, «Añadir a pantalla de inicio»— se abre como una aplicación.';
  $('soloAppBaja').classList.add('hidden');
 }
}
$('audioMode').onclick=conmutaModoAudio;pintaModoAudio();
pintaEstadoGps();
$('locate').onclick=()=>{
 limpiaCursorPerfil();
 if(relieveActivo)relieveManual=false;
 if(mode==='create')centrarEditorAlLocalizar=!position;
 else{followGps=true;manualMapUntil=0}
 if(position)map.setView(position,Math.max(16,map.getZoom()),{animate:false});
 if(!position||watch===null)startGPS();
 window.trabakutikSyncNative?.();pintaMandos();
};
// «⋯»: el cuadrito de sonido, mapa y zoom. Se cierra a los 6 s, y tocar dentro lo
// renueva (para dar varios toques al zoom). Tocar el mapa tambien lo cierra.
const MAS_CIERRA_MS=6000;
let masReloj=null;
// El cuadrito se abre en vertical DEBAJO de «⋯», en la misma columna de la
// derecha (mismo borde derecho); si no cabe por abajo, sube lo justo sin
// salirse de la ventana.
function colocaMasPanel(){
 try{
  const p=$('masPanel'),b=$('masMandos');
  if(!p||!b||!p.style||!b.getBoundingClientRect)return;
  const r=b.getBoundingClientRect(),alto=window.innerHeight||0,ancho=window.innerWidth||0;
  if(!alto||!ancho)return;
  const h=p.offsetHeight||60;
  p.style.setProperty('--mas-right',Math.round(Math.max(8,ancho-r.right))+'px');
  p.style.setProperty('--mas-top',Math.round(Math.max(8,Math.min(alto-h-8,r.bottom+6)))+'px');
 }catch(e){}
}
// No modifica los estados de GPS, grabación, navegación ni creación.
const mandoCompleto=$('pantallaCompleta');
function pintaPantallaCompleta(activa){
 document.body.classList.toggle('mapa-completo',activa);
 if(mandoCompleto){
  mandoCompleto.setAttribute('aria-pressed',String(activa));
  const nombre=activa?'Salir de pantalla completa':'Pantalla completa';
  mandoCompleto.setAttribute('aria-label',nombre);mandoCompleto.title=nombre;
  mandoCompleto.querySelector('path').setAttribute('d',activa?'M3 8h5V3m13 5h-5V3M8 21v-5H3m13 5v-5h5':'M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5');
 }
 if($('masPanel')&&!$('masPanel').hidden)muestraMas(false);
 requestAnimationFrame(()=>{try{map.invalidateSize()}catch(e){}try{colocaGiro()}catch(e){}});
}
if(mandoCompleto)mandoCompleto.onclick=()=>{
 const activa=!document.body.classList.contains('mapa-completo');
 pintaPantallaCompleta(activa);
 // En WebView o navegadores sin soporte, permanece el modo de mapa ampliado.
 if(activa&&document.documentElement.requestFullscreen&&!document.fullscreenElement){
  try{const p=document.documentElement.requestFullscreen();if(p&&p.catch)p.catch(()=>{});}catch(e){}
 }else if(!activa&&document.fullscreenElement&&document.exitFullscreen){
  try{const p=document.exitFullscreen();if(p&&p.catch)p.catch(()=>{});}catch(e){}
 }
};
document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement&&document.body.classList.contains('mapa-completo'))pintaPantallaCompleta(false);});
// Relieve opcional: Leaflet sigue siendo el motor de navegación.
let relieveCatalogoFirma='',relieveCatalogoDirty=true;
let relieve=null,relieveActivo=false,relieveGeneracion=0,relieveReloj=null,relieveBase='ign',relieveCarga=null,relieveDatos='',relieveSincroniza=false,relieveManual=false;
function cargaRelieve(){
 if(window.maplibregl)return Promise.resolve();
 if(relieveCarga)return relieveCarga;
 relieveCarga=new Promise((ok,no)=>{
  const css=document.createElement('link');css.rel='stylesheet';css.href='https://unpkg.com/maplibre-gl@5.6.1/dist/maplibre-gl.css';document.head.append(css);
  const script=document.createElement('script');script.src='https://unpkg.com/maplibre-gl@5.6.1/dist/maplibre-gl.js';script.onload=ok;script.onerror=()=>{script.remove();css.remove();relieveCarga=null;no(new Error('No se pudo cargar MapLibre'))};document.head.append(script);
 });return relieveCarga;
}
function datosRelieve(){
 const features=[];
 function linea(points,tipo){if(!Array.isArray(points))return;const c=points.filter(p=>Array.isArray(p)&&Number.isFinite(p[0])&&Number.isFinite(p[1])).map(p=>[p[1],p[0]]);if(c.length>1)features.push({type:'Feature',properties:{tipo},geometry:{type:'LineString',coordinates:c}})}
 linea(routePoints,'ruta');linea(recorded,'grabacion');
 if(indiceVistaRuta>=0)linea(tracks[indiceVistaRuta]?.points,'vistaRuta');
 const cursor=cursorPerfilMarca?.getLatLng();
 if(cursor)features.push({type:'Feature',properties:{tipo:'cursorPerfil'},geometry:{type:'Point',coordinates:[cursor.lng,cursor.lat]}});
 if(Array.isArray(position)&&Number.isFinite(position[0])&&Number.isFinite(position[1]))features.push({type:'Feature',properties:{tipo:'gps'},geometry:{type:'Point',coordinates:[position[1],position[0]]}});
 return {type:'FeatureCollection',features};
}
// El catálogo es exclusivamente visual: nunca se copia al track activo.
function catalogoRelieve(){
 const features=[];
 if(otherTracksVisible&&routeListScope!=='current')tracks.forEach((t,i)=>{
  if(i===chosen||(nearbyOnly&&!nearTrack(i)))return;
  const c=(t.points||[]).filter(p=>Array.isArray(p)&&Number.isFinite(p[0])&&Number.isFinite(p[1])).map(p=>[p[1],p[0]]);
  if(c.length>1)features.push({type:'Feature',properties:{indice:i,color:actividadVisible(t)==='E-bike'?'#ffad54':'#87dba5'},geometry:{type:'LineString',coordinates:c}});
 });
 return {type:'FeatureCollection',features};
}
function actualizaCatalogoRelieve(){
 if(!relieve||!relieve.isStyleLoaded())return;
 const firma=[otherTracksVisible,routeListScope,nearbyOnly,chosen,tracks.length].join(':');
 if(!relieveCatalogoDirty&&firma===relieveCatalogoFirma)return;
 relieve.getSource('catalogo').setData(catalogoRelieve());
 relieveCatalogoFirma=firma;relieveCatalogoDirty=false;
}
map.on('rutasDeFondoCambiadas',()=>{relieveCatalogoDirty=true;if(relieveActivo)actualizaCatalogoRelieve()});
map.on('vistaRutaCambiada',()=>{if(relieveActivo){relieveManual=false;actualizaRelieve()}});
map.on('cursorPerfilCambiado',()=>{if(relieveActivo){if(cursorPerfilMarca)relieveManual=false;actualizaRelieve()}});
function actualizaRelieve(){
 if(!relieveActivo)return;
 if(mode==='create'){cierraRelieve();changeBase(relieveBase);return}
 if(!relieve||!relieve.isStyleLoaded())return;
 actualizaCatalogoRelieve();
 const d=datosRelieve(),firma=JSON.stringify(d);
 if(firma!==relieveDatos){relieve.getSource('datos').setData(d);relieveDatos=firma}
 if(relieveManual||relieve.isMoving())return;
 const c=map.getCenter(),g=relieve.getCenter(),z=map.getZoom()-1,bearing=-anguloMapa;
 if(Math.abs(c.lat-g.lat)>0.00001||Math.abs(c.lng-g.lng)>0.00001||Math.abs(z-relieve.getZoom())>.02||Math.abs(diferenciaRumbo(relieve.getBearing(),bearing))>1){
  relieveSincroniza=true;relieve.jumpTo({center:[c.lng,c.lat],zoom:z,bearing});relieveSincroniza=false;
 }
}
function cierraRelieve(){
 relieveGeneracion++;relieveActivo=false;relieveManual=false;clearInterval(relieveReloj);relieveReloj=null;
 if(relieve){relieve.remove();relieve=null}
 $('relieveMapa').hidden=true;$('relieveMandos').hidden=true;relieveDatos='';relieveCatalogoFirma='';relieveCatalogoDirty=true;
}
let relieveFondo='ign';
function pliegaRelieve(abierto){$('relieveMandos').classList.toggle('abierto',abierto);$('relieveToggle').setAttribute('aria-expanded',String(abierto));$('relieveToggle').textContent=abierto?'3D −':'3D ⚙'}
$('relieveToggle').onclick=()=>pliegaRelieve(!$('relieveMandos').classList.contains('abierto'));

function pintaFondoRelieve(){
 $('relieveIgn').setAttribute('aria-pressed',String(relieveFondo==='ign'));
 $('relieveSat').setAttribute('aria-pressed',String(relieveFondo==='sat'));
 $('relieveTopo').setAttribute('aria-pressed',String(relieveFondo==='topo'));
 if(relieve&&relieve.getLayer('sat3d')){
  relieve.setLayoutProperty('fondo','visibility',relieveFondo==='ign'?'visible':'none');
  relieve.setLayoutProperty('sat3d','visibility',relieveFondo==='sat'?'visible':'none');
  relieve.setLayoutProperty('topo3d','visibility',relieveFondo==='topo'?'visible':'none');
  $('relieveEstado').textContent=relieveFondo==='sat'?'PNOA / IGN · conexión necesaria':relieveFondo==='topo'?'MapTiler / IGN · conexión necesaria':'Relieve IGN · conexión necesaria';
 }
}
$('relieveIgn').onclick=()=>{relieveFondo='ign';pintaFondoRelieve();pliegaRelieve(true)};
$('relieveSat').onclick=()=>{relieveFondo='sat';pintaFondoRelieve();pliegaRelieve(true)};
$('relieveTopo').onclick=()=>{relieveFondo='topo';pintaFondoRelieve();pliegaRelieve(true)};
async function abreRelieve(){
 if(mode==='create'){ $('basemap').value=relieveBase;notice('Para editar el trazado utiliza un mapa 2D');return}
 if(relieveActivo)return;
 const token=++relieveGeneracion;relieveActivo=true;relieveBase=Object.keys(baseMaps).find(k=>baseMaps[k]===currentBase)||'ign';
 pliegaRelieve(true);$('relieveMandos').classList.remove('error-relieve');$('relieveToggle').title='Ajustes de relieve';$('relieveMandos').hidden=false;$('relieveEstado').textContent='Cargando relieve…';
 try{
 await cargaRelieve();if(token!==relieveGeneracion)return;
 if(!window.maplibregl)throw new Error('MapLibre no disponible');
 $('relieveMapa').hidden=false;
 const c=map.getCenter(),pitch=Number($('relievePitch').value);
 const style={version:8,sources:{fondo:{type:'raster',tiles:['https://www.ign.es/wmts/mapa-raster?SERVICE=WMTS&VERSION=1.0.0&REQUEST=GetTile&LAYER=MTN&STYLE=default&FORMAT=image/jpeg&TILEMATRIXSET=GoogleMapsCompatible&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}'],tileSize:256,maxzoom:17,attribution:'© IGN España'},sat3d:{type:'raster',tiles:['https://www.ign.es/wmts/pnoa-ma?SERVICE=WMTS&VERSION=1.0.0&REQUEST=GetTile&LAYER=OI.OrthoimageCoverage&STYLE=default&FORMAT=image/jpeg&TILEMATRIXSET=GoogleMapsCompatible&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}'],tileSize:256,maxzoom:19,attribution:'© IGN / PNOA'},topo3d:{type:'raster',tiles:['https://api.maptiler.com/maps/outdoor-v2/256/{z}/{x}/{y}.png?key='+MAPTILER_KEY],tileSize:256,maxzoom:20,attribution:'© MapTiler © OpenStreetMap contributors'},dem:{type:'raster-dem',tiles:['https://xyz-mdt.idee.es/1.0.0/raster-dem/{z}/{x}/{y}.png'],tileSize:256,maxzoom:15,encoding:'mapbox',attribution:'© IGN / IDEE'},catalogo:{type:'geojson',data:catalogoRelieve()},datos:{type:'geojson',data:datosRelieve()}},layers:[{id:'fondo',type:'raster',source:'fondo'},{id:'sat3d',type:'raster',source:'sat3d',layout:{visibility:'none'}},{id:'topo3d',type:'raster',source:'topo3d',layout:{visibility:'none'}},{id:'catalogoHalo',type:'line',source:'catalogo',layout:{'line-join':'round','line-cap':'round'},paint:{'line-color':'#17232d','line-width':4,'line-opacity':0.65}},{id:'catalogoRutas',type:'line',source:'catalogo',layout:{'line-join':'round','line-cap':'round'},paint:{'line-color':['get','color'],'line-width':2,'line-opacity':0.85}},{id:'halo',type:'line',source:'datos',filter:['==',['get','tipo'],'ruta'],paint:{'line-color':'#10232d','line-width':8}},{id:'ruta',type:'line',source:'datos',filter:['==',['get','tipo'],'ruta'],paint:{'line-color':'#00e5ff','line-width':5}},{id:'grabacion',type:'line',source:'datos',filter:['==',['get','tipo'],'grabacion'],paint:{'line-color':'#ef4444','line-width':4}},{id:'gps',type:'circle',source:'datos',filter:['==',['get','tipo'],'gps'],paint:{'circle-radius':8,'circle-color':'#187cff','circle-stroke-width':3,'circle-stroke-color':'#ffffff'}}],terrain:{source:'dem',exaggeration:1}};
 const capaVista={type:'line',source:'datos',filter:['==',['get','tipo'],'vistaRuta']};
 style.layers.push(
  {id:'cursorPerfilBorde',type:'circle',source:'datos',filter:['==',['get','tipo'],'cursorPerfil'],
   paint:{'circle-radius':13,'circle-color':'#111827','circle-stroke-width':2,'circle-stroke-color':'#fff'}},
  {id:'cursorPerfilPunto',type:'circle',source:'datos',filter:['==',['get','tipo'],'cursorPerfil'],
   paint:{'circle-radius':7,'circle-color':'#ffb341'}}
 );
 const antesDeActiva=style.layers.findIndex(capa=>capa.id==='halo');
 style.layers.splice(antesDeActiva,0,
  {...capaVista,id:'vistaRutaHalo',paint:{'line-color':'#071822','line-width':10}},
  {...capaVista,id:'vistaRutaLinea',paint:{'line-color':'#ff4faa','line-width':6}}
 );
 relieve=new window.maplibregl.Map({container:'relieveMapa',style,center:[c.lng,c.lat],zoom:map.getZoom()-1,pitch,bearing:-anguloMapa,maxPitch:75});
 relieve.on('load',()=>{if(token!==relieveGeneracion)return;relieveCatalogoDirty=true;pintaFondoRelieve();actualizaRelieve()});
 relieve.on('click',cierraMapasAlTocar);
 // Seleccionar solo por toque deliberado. No sustituir una ruta que se está guiando o grabando.
 relieve.on('click','catalogoRutas',e=>{
  if(!relieveActivo||!$('mapasPanel').hidden)return;
  const i=Number(e.features?.[0]?.properties?.indice);
  if(Number.isInteger(i)&&i>=0)muestraVistaRuta(i);
 });
 relieve.on('error',()=>{if(token===relieveGeneracion){$('relieveEstado').textContent='Alguna capa no carga · vuelve a IGN si falla';$('relieveMandos').classList.add('error-relieve');$('relieveToggle').title='Alguna capa no carga'}});
 relieve.on('movestart',e=>{if(!relieveSincroniza&&e.originalEvent)relieveManual=true});
 relieve.on('moveend',e=>{if(!relieveActivo||relieveSincroniza||!e.originalEvent)return;relieveManual=true});
 relieve.on('pitch',()=>{if(!relieve)return;const p=Math.round(relieve.getPitch());$('relievePitch').value=p;$('relieveGrados').value=p+'°'});
 relieveReloj=setInterval(actualizaRelieve,700);
 }catch(e){if(token!==relieveGeneracion)return;cierraRelieve();changeBase(relieveBase);notice('No se pudo abrir el relieve 3D · mapa normal disponible')}
}
$('basemap').onchange=e=>{if(e.target.value==='3d'){void abreRelieve()}else{cierraRelieve();changeBase(e.target.value)}};
const botonesMapa=$('mapasOpciones').querySelectorAll('button[data-mapa]');
function pintaMapas(){
 const clave=$('basemap').value;
 for(const boton of botonesMapa)boton.setAttribute('aria-pressed',String(boton.dataset.mapa===clave));
}
// LA BARRA DE MAPAS, DEBAJO DE LA FICHA (9 dic 2026, el autor la eligio entre tres sitios): abierta encima
// tapaba «Mapa de rutas» y el estado del GPS. Se coloca justo debajo de la ficha, con su mismo ancho.
// Con la ficha escondida (ruta abierta con el mapa bajo) va arriba a la izquierda, en el hueco hasta la columna de
// mandos, sin pasar del borde de abajo del mapa: medido a 320x568, colgada de su sitio de siempre caia encima del perfil.
function colocaMapasBajoFicha(){
 if(typeof document==='undefined'||typeof getComputedStyle!=='function')return;
 const p=$('mapasPanel'),f=document.querySelector('#map>.info'),c=$('mandosMapa'),m=$('map');
 if(!p||!p.style)return;
 p.style.top=p.style.left=p.style.right=p.style.width=p.style.maxHeight='';
 if(p.hidden||!m)return;
 const visible=e=>e&&e.offsetHeight&&getComputedStyle(e).display!=='none'&&getComputedStyle(e).visibility!=='hidden';
 let arriba,izquierda,ancho;
 if(visible(f)){arriba=f.offsetTop+f.offsetHeight+6;izquierda=f.offsetLeft;ancho=f.offsetWidth}
 else if(visible(c)){arriba=8;izquierda=8;ancho=c.offsetLeft-16}
 else return;
 p.style.top=arriba+'px';p.style.left=izquierda+'px';p.style.right='auto';p.style.width=ancho+'px';
 p.style.maxHeight=Math.max(60,m.clientHeight-arriba-6)+'px';
}
function abreMapas(abierto){
 $('mapasPanel').hidden=!abierto;$('mapasToggle').setAttribute('aria-expanded',String(abierto));
 if(abierto){if(!$('masPanel').hidden)muestraMas(false);pintaMapas()}
 colocaMapasBajoFicha();
}
if(typeof window!=='undefined'&&window.addEventListener)window.addEventListener('resize',colocaMapasBajoFicha);
function cierraMapasAlTocar(){
 if(!$('mapasPanel').hidden)abreMapas(false);
}
map.on('click',cierraMapasAlTocar);
function muestraMandosSimulacion(abierto){
 const b=$('simMandosToggle');
 if(!b)return;
 b.setAttribute('aria-expanded',String(abierto));
 if(!abierto){abreMapas(false);muestraMas(false)}
}
if($('simMandosToggle'))$('simMandosToggle').onclick=()=>{
 muestraMandosSimulacion($('simMandosToggle').getAttribute('aria-expanded')!=='true');
};
$('mapasToggle').onclick=()=>abreMapas($('mapasPanel').hidden);
for(const boton of botonesMapa)boton.onclick=()=>{
 $('basemap').value=boton.dataset.mapa;$('basemap').dispatchEvent(new Event('change'));pintaMapas();
};
map.on('fondoCambiado',pintaMapas);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('mapasPanel').hidden){abreMapas(false);$('mapasToggle').focus()}});
pintaMapas();

$('relievePitch').oninput=e=>{const p=Number(e.target.value);$('relieveGrados').value=p+'°';if(relieve)relieve.setPitch(p)};
map.on('fondoCambiado',()=>{if(relieveActivo)cierraRelieve()});
if(window.ResizeObserver)new window.ResizeObserver(()=>{if(relieve)relieve.resize()}).observe($('relieveMapa'));
function muestraMas(abierto){
 if(abierto)abreMapas(false);
 const p=$('masPanel'),b=$('masMandos');if(!p||!b)return;
 p.hidden=!abierto;b.setAttribute('aria-expanded',String(abierto));b.classList.toggle('abierto',abierto);
 if(abierto)colocaMasPanel();
 if(masReloj){clearTimeout(masReloj);masReloj=null}
 if(abierto)masReloj=setTimeout(()=>muestraMas(false),MAS_CIERRA_MS);
}
if($('masMandos')){
 $('masMandos').onclick=()=>muestraMas($('masPanel').hidden);
 $('masPanel').addEventListener('click',()=>muestraMas(true));
 if(typeof map.on==='function')map.on('click',()=>muestraMas(false));
}
// Zoom táctil de Leaflet y MapLibre: no hay botones +/−.
if(window.ResizeObserver){
 const columnas=[$('eye').closest('.tools'),$('locate').closest('.tools')],panel=$('creadorDock');
 const mideColumna=()=>{for(const columna of columnas){
  const mandos=columna.getBoundingClientRect(),creador=panel.getBoundingClientRect();
  const seCruzan=creador.width>0&&creador.right>mandos.left&&creador.left<mandos.right;
  columna.style.maxHeight=seCruzan?Math.max(0,Math.floor(creador.top-mandos.top-6))+'px':'';
 }};
 const observa=new window.ResizeObserver(mideColumna);
 for(const id of ['map','creadorDock','elevationPanel'])observa.observe($(id));
}
// Esto solo sabia manejar TRANSICIONES: si el servicio no grababa y la pagina
// tampoco creia grabar, no entraba en ninguna rama y la botonera se quedaba
// como estuviera. El autor se encontro con «Pausar» y «Parar» puestos sin
// estar grabando y sin que apareciera «Iniciar»: sin salida. Esto reconcilia
// con la verdad en vez de confiar en haber visto todos los pasos.
// Un único inicio en la botonera: grabar activa también la navegación.
// Mantener oculto el antiguo acceso para que los sondeos no lo hagan reaparecer.
// El pie se esconde solo al arrancar la guia y vuelve al parar. En medio
// manda el boton: si lo abres a mano, se queda abierto hasta que lo cierres.
let guiandoAntes=false;
function pintaDespeja(){
 const b=$('despeja');if(!b)return;
 b.classList.toggle('hidden',!guiaIniciada());
 b.textContent=document.body.classList.contains('despejado')?'⌃ Mandos':'⌄ Ocultar';
 // Y su estado, para el lector de pantalla: abiertos o no los mandos.
 if(b.setAttribute)b.setAttribute('aria-expanded',document.body.classList.contains('despejado')?'false':'true');
 // El panel de abajo se ve mientras guia, con datos o sin ellos todavia:
 // dentro va el boton de mandos.
 const tb=$('tripBox');
 if(tb){const ver=guiaIniciada();if(!ver&&bloqueada)desbloquea();if(ver===tb.classList.contains('hidden')){tb.classList.toggle('hidden',!ver);document.body.classList.toggle('con-panel',ver);try{map.invalidateSize()}catch(e){}try{colocaGiro()}catch(e){}}}
}
function actualizaDespeje(){
 const ahora=guiaIniciada();
 if(ahora!==guiandoAntes){
  guiandoAntes=ahora;
  document.body.classList.toggle('despejado',ahora);
  try{map.invalidateSize()}catch(e){}
 }
 pintaDespeja();
}
function pintaBotonNavegar(){
 const b=$('navGo');if(b)b.classList.add('hidden');
 actualizaDespeje();
}
function reconciliaBotonera(){
 if(recording)return;
 const debe=recordingPendingSave?'stopped':'ready';
 if(estadoBotonera!==debe)recordingControls(debe);
}
function recordingControls(state){estadoBotonera=state;setTimeout(actualizaDespeje,0);document.body.classList.toggle('is-recording',state==='recording'||state==='paused');
 $('recordStart').classList.toggle('hidden',state!=='ready');
 $('recordPause').classList.toggle('hidden',state!=='recording');
 $('recordResume').classList.toggle('hidden',state!=='paused');
 $('recordStop').classList.toggle('hidden',state!=='recording'&&state!=='paused');
 $('saveRecording').classList.toggle('hidden',state!=='stopped');
 $('discardRecording').classList.toggle('hidden',state!=='stopped');
 $('saveRecording').disabled=state==='stopped'&&!window.TrabakutikAndroid&&recorded.length<2;
 // Los botones del panel de abajo son los mismos de la botonera, a mano.
 if($('tripPausa')){$('tripPausa').classList.toggle('hidden',state!=='recording');$('tripSigue').classList.toggle('hidden',state!=='paused');$('tripParar').classList.toggle('hidden',state!=='recording'&&state!=='paused');
  // Y desactivados cuando lo esta el de verdad: si no, parecerian pulsables sin hacer nada.
  $('tripPausa').disabled=!!$('recordPause').disabled;$('tripSigue').disabled=!!$('recordResume').disabled;$('tripParar').disabled=!!$('recordStop').disabled}
}
// BLOQUEAR LA PANTALLA. Lo que mas se repite en las quejas de Komoot y
// Wikiloc despues de los giros falsos: con el movil en el bolsillo, en el
// manillar o bajo la lluvia, un toque sin querer cambia de pantalla o pausa
// («It desperately needs a "lock controls" button … if a drop of sweat lands
// on the phone screen»). Lo pidio el autor el 15 de noviembre de 2026. Una
// capa por encima de todo se traga los toques; se quita MANTENIENDO pulsado
// su boton QUITA_MS, que un roce o una gota no hacen. El mapa, la ficha del
// giro y la voz siguen; el aviso de caida es un dialogo de Android, por
// encima de la pagina, y no lo tapa. Al dejar de guiar se quita sola.
function bloquea(){
 const c=$('candado');if(!c)return;
 bloqueada=true;c.classList.remove('hidden');document.body.classList.add('bloqueada');
 try{$('candadoQuita').focus()}catch(e){}
}
function desbloquea(){
 cancelaQuita();bloqueada=false;
 const c=$('candado');if(c)c.classList.add('hidden');
 document.body.classList.remove('bloqueada');
}
function empiezaQuita(e){
 if(e&&e.preventDefault)e.preventDefault();
 cancelaQuita();
 const b=$('candadoQuita');if(b)b.classList.add('pulsando');
 quitaReloj=setTimeout(()=>{quitaReloj=null;desbloquea();try{$('tripBloquea').focus()}catch(x){}},QUITA_MS);
}
function cancelaQuita(){
 if(quitaReloj){clearTimeout(quitaReloj);quitaReloj=null}
 const b=$('candadoQuita');if(b)b.classList.remove('pulsando');
}
// LAS CIFRAS DE LA FICHA, LO MAS GRANDES QUE QUEPAN (16 nov 2026: el autor las
// queria mas grandes). Van a 28 px, pero «46,18 km» al track o «1331 m» de
// altitud no caben a ese tamaño en su columna: entonces se encogen lo justo,
// de px en px, solo esa cifra. Se vuelve a medir cada vez que cambia el texto.
// El registro de la hoja SOS, con el numero concordado («1 golpe», no «1 golpes»).
function textoRegistroCaidas(golpes,caidas){
 return 'Registro: '+golpes+(golpes===1?' golpe fuerte':' golpes fuertes')+' en marcha · '
  +(caidas===0?'ninguno contó':caidas+(caidas===1?' contó':' contaron'))+' como caída';
}
const CIFRAS_FICHA=['compassText','ffProx','ffTrack','ffAlt'];
// La unidad pequeña: el numero se queda grande y « m», «km» o « min» van en
// <small>. El texto no cambia (textContent igual). Idempotente: si ya esta
// envuelto no toca nada, asi que el observador no se cicla.
function cifraYUnidad(b){
 if(!b||typeof b.replaceChildren!=='function'||typeof document==='undefined')return;
 if(b.querySelector&&b.querySelector('small,.n'))return;
 const t=b.textContent,x=partesCifra(t);
 if(b.parentElement&&b.parentElement.classList)b.parentElement.classList.toggle('sin-dato',!x);
 if(!x||!x.uni.trim())return;
 const n=document.createElement('span');n.className='n';n.textContent=x.pre+x.num;
 const u=document.createElement('small');u.textContent=x.uni;
 b.replaceChildren(n,u);
}
function ajustaCifras(){
 for(const id of CIFRAS_FICHA){
  const b=$(id);if(!b||!b.parentElement||typeof getComputedStyle!=='function')continue;
  cifraYUnidad(b);
  b.style.fontSize='';
  // La del rumbo comparte columna con la brujula: su ancho no cuenta.
  const caja=b.parentElement,brujula=caja.querySelector('svg');
  const libre=()=>caja.clientWidth-(brujula?brujula.getBoundingClientRect().width+8:6);
  // El ancho del TEXTO, no de la caja: una cifra en bloque ocupa la columna
  // entera aunque el texto sea corto.
  const ancho=()=>{const r=document.createRange();r.selectNodeContents(b);return r.getBoundingClientRect().width};
  let tam=parseFloat(getComputedStyle(b).fontSize)||16,n=0;
  while(ancho()>libre()&&tam>11&&n++<24){tam-=1;b.style.fontSize=tam+'px'}
 }
}
if(typeof MutationObserver==='function'&&typeof document!=='undefined'&&$('ffAlt')){
 let pendiente=false;
 const pide=()=>{if(pendiente)return;pendiente=true;requestAnimationFrame(()=>{pendiente=false;ajustaCifras()})};
 const vigila=new MutationObserver(pide);
 for(const id of CIFRAS_FICHA){const b=$(id);if(b)vigila.observe(b,{childList:true,characterData:true,subtree:true})}
 vigila.observe(document.body,{attributes:true,attributeFilter:['class']});
 addEventListener('resize',pide);
}
if($('candado')&&typeof $('candado').addEventListener==='function'){
 $('tripBloquea').onclick=bloquea;
 const quita=$('candadoQuita'),capa=$('candado');
 quita.addEventListener('pointerdown',empiezaQuita);
 for(const ev of ['pointerup','pointercancel','pointerleave'])quita.addEventListener(ev,cancelaQuita);
 quita.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&!e.repeat)empiezaQuita(e)});
 quita.addEventListener('keyup',cancelaQuita);
 quita.addEventListener('click',e=>e.preventDefault());
 quita.addEventListener('contextmenu',e=>e.preventDefault());
 // Todo lo que no sea el boton de quitar se queda en la capa.
 for(const ev of ['click','dblclick','pointerdown','touchstart','touchmove','wheel','contextmenu'])
  capa.addEventListener(ev,e=>{if(e.target!==quita&&!(quita.contains&&quita.contains(e.target))){e.preventDefault();e.stopPropagation()}},{passive:false});
}
// Pulsan el boton de verdad: asi valen sus avisos y confirmaciones.
if($('tripPausa')){$('tripPausa').onclick=()=>$('recordPause').click();$('tripSigue').onclick=()=>$('recordResume').click();$('tripParar').onclick=()=>$('recordStop').click()}
// QUE EL MOVIL NO CORTE LA NAVEGACION PARA AHORRAR BATERIA. Samsung corta
// las apps en segundo plano, y con la pantalla apagada se quedarian sin sonar
// los giros y el aviso de caida. Al empezar, si la app tiene la bateria
// restringida, se ofrece quitarlo; como mucho una vez cada BATERIA_CADA_MS,
// para no dar la lata a quien dice que no. Una APK vieja no lo sabe decir y
// no se pregunta nada.
const BATERIA_CADA_MS=7*24*3600e3;
function compruebaBateria(ahora=Date.now()){
 const app=window.TrabakutikAndroid;
 if(!app||typeof app.bateriaSinRestriccion!=='function'||typeof app.pideBateriaSinRestriccion!=='function')return false;
 let libre=true;try{libre=app.bateriaSinRestriccion()}catch(e){return false}
 if(libre)return false;
 let ultima=0;try{ultima=Number(localStorage.getItem('trabakutik-bateria-preguntada'))||0}catch(e){}
 if(ahora-ultima<BATERIA_CADA_MS)return false;
 try{localStorage.setItem('trabakutik-bateria-preguntada',String(ahora))}catch(e){}
 if(confirm('Tu móvil puede cortar la navegación con la pantalla apagada para ahorrar batería: se quedarían sin sonar los giros y el aviso de caída.\n\n¿Dejar que Trabakutik funcione sin esa restricción?')){
  try{app.pideBateriaSinRestriccion()}catch(e){}
  return true;
 }
 return false;
}
$('recordStart').onclick=()=>{
 cierraVistaRuta();
 // Empezar de verdad para el simulacro: no hay que pararlo a mano, y grabarlo
 // seria grabar un recorrido inventado (2 dic 2026).
 if(typeof simulandoNativo!=='undefined'&&simulandoNativo){if(typeof paraLaSimulacion==='function')paraLaSimulacion();simulandoNativo=false;if(typeof pintaSimulacion==='function')pintaSimulacion()}
 // Una ruta recién guardada sigue dibujada como borrador. Si se pulsa
 // Grabar desde Ruta, activar esa copia guardada antes del servicio.
 if(routePoints.length<2&&createdSavedItem&&sameTrack(drawPoints,createdSavedItem.points))loadSaved(createdSavedItem);
 apagadoHasta=0;pausado=false;recordingPendingSave=false;enciendeNavegacionNativa();if(watch===null&&!fuenteNativa)startGPS(true);if(window.TrabakutikAndroid)window.TrabakutikAndroid.startRecording();recorded=[];lastBrowserRecordTime=0;lastBrowserRecordPoint=null;recording=true;grabacionPedidaEn=Date.now();if(recordLayer){map.removeLayer(recordLayer);recordLayer=null}recordingControls('recording');notice(routePoints.length>1?'Grabando y siguiendo · '+$('mapTitle').textContent:'Grabando · sin ruta activa para navegar');if(typeof setTimeout==='function')setTimeout(()=>{try{compruebaBateria()}catch(e){}},1500)};
// En un circuito te cruzas con la salida varias veces, y parar por error
// deja la grabacion a medias. Si queda ruta por delante, se dice cuanta.
// La pausa detiene SOLO la grabacion. La ubicacion, los avisos de giro y el
// de fuera de ruta siguen: lo que se para es anotar puntos, no orientarte.
// Al reanudar se corta el trazo, para que el descanso no salga como una
// linea recta de un sitio a otro.
let pausado=false;
function pausaGrabacion(si){
 pausado=si;
 recordingControls(si?'paused':'recording');
 if(window.TrabakutikAndroid){
  try{
   if(si&&window.TrabakutikAndroid.pauseRecording)window.TrabakutikAndroid.pauseRecording();
   if(!si&&window.TrabakutikAndroid.resumeRecording)window.TrabakutikAndroid.resumeRecording();
  }catch(e){console.warn('Pausa nativa no disponible',e)}
 }else if(!si&&recorded.length&&recorded[recorded.length-1]!==null){
  recorded.push(null);lastBrowserRecordPoint=null;lastBrowserRecordTime=0;
 }
 notice(si?'Grabaci\u00f3n EN PAUSA \u00b7 la ubicaci\u00f3n y los avisos de giro siguen'
          :'Grabaci\u00f3n reanudada');
}
function avisoDeCortes(){
 if(cortesGrabacion<1)return '';
 return ' \u00b7 ATENCI\u00d3N: el track tiene '+cortesGrabacion+
  (cortesGrabacion===1?' corte':' cortes')+' por p\u00e9rdida de se\u00f1al';
}
function confirmaParar(){
 let falta='';
 if(routeCumulative.length>1&&Number.isFinite(ultimoAlong)){
  const total=routeCumulative[routeCumulative.length-1];
  const hecho=Math.max(0,Math.min(total,sentidoRuta>0?ultimoAlong:total-ultimoAlong));
  const queda=total-hecho;
  if(queda>300)falta='\n\nTe faltan '+fmt(queda)+' de la ruta.';
 }
 return confirm('\u00bfFinalizar la grabaci\u00f3n y la navegaci\u00f3n?'+falta);
}
$('recordPause').onclick=()=>pausaGrabacion(true);
$('recordResume').onclick=()=>pausaGrabacion(false);
// LO QUE HA GASTADO LA SALIDA. El servicio lo apunta mientras graba y escribe
// el resumen al cerrar el GPX, asi que aqui solo se pregunta; el cierre tarda
// un instante y por eso se insiste unos segundos. Sin aplicacion no hay nada
// que preguntar: en un navegador no se puede leer la bateria del telefono.
function pideGasto(texto,intentos){
 const puente=window.TrabakutikAndroid;
 if(!puente||!puente.gastoBateria)return;
 let gasto='';try{gasto=puente.gastoBateria()||''}catch(e){gasto=''}
 if(gasto){notice(texto+' · '+gasto);return}
 if(intentos>0)setTimeout(()=>pideGasto(texto,intentos-1),700);
}
$('recordStop').onclick=()=>{if(!confirmaParar())return;pausado=false;if(window.TrabakutikAndroid)window.TrabakutikAndroid.stopRecording();apagaGps();recording=false;recordingPendingSave=true;recordingControls('stopped');const fin=(window.TrabakutikAndroid?'Salida finalizada · Guardar GPX o Descartar':recorded.length<2?'Salida finalizada · faltan 2 posiciones para guardar GPX':'Salida finalizada · Guardar GPX o Descartar')+avisoDeCortes();notice(fin);pideGasto(fin,9)};
$('saveRecording').onclick=()=>{
 if(!nativeTrackComplete&&window.TrabakutikAndroid?.saveRecording){
  window.TrabakutikAndroid.saveRecording();
  notice('Elige dónde guardar el GPX completo; la pantalla solo muestra el tramo final.');
  return;
 }
 if(recorded.filter(p=>p!==null).length<2){notice('No hay suficientes posiciones para guardar. Puedes descartar la grabación.');return}
 const def='Grabación '+new Date().toLocaleDateString('es-ES')+' '+new Date().toLocaleTimeString('es-ES',{hour:'2-digit',minute:'2-digit'});
 const name=prompt('Nombre para la grabación',def);
 if(name===null)return;
 openSaveDialog(recorded,name.trim()||def,'recording');
};
// Al terminar o descartar se apaga el GPS del todo. Antes nadie llamaba a clearWatch,
// asi que el telefono seguia pidiendo posicion con la salida terminada y
// la aplicacion se comportaba como si siguieras navegando. Se van la
// flecha azul, las indicaciones de giro y el aviso de fuera de ruta, y se
// para tambien el servicio de Android. La ruta elegida se queda dibujada
// en el mapa, que para eso la elegiste; con el boton de centrar vuelve a
// encenderse el GPS cuando quieras.
function apagaGps(){
 // Bloquear primero las posiciones y sondeos que ya estaban pendientes.
 gpsApagadoPorTi=true;navegaNativo=false;giraNativo=false;
 try{window.speechSynthesis?.cancel()}catch(e){}
 if(audio){try{audio.close().catch(()=>{})}catch(e){}audio=null}
 if(watch!==null){navigator.geolocation.clearWatch(watch);watch=null}
 try{if(window.TrabakutikAndroid?.stopNavigation)window.TrabakutikAndroid.stopNavigation()}
 catch(e){console.warn('No se pudo parar la navegación nativa',e)}
 if(junctionActive>=0)resetJunctionView();
 resetOffRoute();
 if(me){map.removeLayer(me);me=null}
 position=null;lastCourse=null;courseFix=null;ultimoFix=0;refParado=null;refParadoT=0;sinGpsAvisado=false;
 // El servicio tarda un momento en pararse de verdad. Sin esta tregua el
 // sondeo lo vería aún activo y volvería a encender la flecha recién apagada.
 fuenteNativa=false;ultimoTiempoNativo=0;apagadoHasta=Date.now()+8000;
 followGps=true;manualMapUntil=0;
 rumboSuave=null;rumboMapa=null;anguloFlecha=null;
 pintaBrujula(null);aplicaGiroMapa(true);
 // Lo has apagado TU. El vigilante de abajo no debe ponerse a anunciar que
 // busca señal: no la busca nadie. Antes lo hacia, y a los cinco segundos
 // «GPS apagado» se convertia en «Sin posicion reciente del GPS · buscando
 // señal», que es mentira y ademas asusta.
 gpsApagadoPorTi=true;
 gpsSolicitado=false;
 fixVisualGps=null;ubicacionVisualGps=null;pintaEstadoGps();
 $('distance').textContent='GPS apagado';
 pintaBotonNavegar();
}
$('discardRecording').onclick=()=>{
 if(!confirm('¿Descartar esta grabación? Se borrará el recorrido sin guardarlo y se apagará el GPS.'))return;
 if(window.TrabakutikAndroid)window.TrabakutikAndroid.discardRecording();
 recording=false;recordingPendingSave=false;recorded=[];
 if(recordLayer){map.removeLayer(recordLayer);recordLayer=null}
 recordingControls('ready');
 apagaGps();
 notice('Grabación descartada · GPS apagado');
};
window.trabakutikNativeGpxSaved=()=>{
 if(!recording){
  finishRecording();notice('GPX guardado en el móvil · navegación detenida');
 }
};
window.addEventListener('beforeunload',e=>{if(recording||recordingPendingSave||(drawPoints.length>1&&!createdSavedItem)){e.preventDefault();e.returnValue=''}});
// 'no-cache' no quiere decir que no se guarde: quiere decir que antes de
// usar lo guardado se le pregunta al servidor. GitHub Pages manda
// max-age=600, asi que durante diez minutos el WebView daba por buena la
// copia vieja sin preguntar, y la lista seguia enseñando rutas de antes
// aunque la pagina ya fuera la nueva. Con esto, si no ha cambiado nada el
// servidor contesta 304 y no se descarga ni un byte; si ha cambiado, llega
// lo nuevo. Importa sobre todo en trailhead.json, que son 500 kB.
fetch('data/rutas.json',{cache:'no-cache'}).then(r=>r.json()).then(d=>{
 const es=d.es||{};
 for(const k in es) if(es[k]&&es[k].h){ if(es[k].n)nombresDeRuta[es[k].h]=es[k].n; if(es[k].s)datosDeRuta[es[k].h]=es[k].s; }
 // Puede llegar despues de que se haya pintado algo: se repinta.
 if(chosen>=0&&tracks[chosen]){$('title').textContent=toName(tracks[chosen]);setRouteTitle(toName(tracks[chosen]),tracks[chosen].href)}
 updateElevation();
 showRoutesIfOpen();
}).catch(e=>console.warn('No se han podido cargar los nombres de las rutas',e));
// Correcciones por ruta de los avisos (ver aplicaAvisosManuales en 08-cruces.js). Si llegan con una ruta ya elegida,
// se recalculan los avisos; si no llegan, todo sigue como siempre.
fetch('data/avisos-manuales-aprendizaje.json',{cache:'no-cache'}).then(r=>r.ok?r.json():null).then(d=>{
 if(!d||!d.rutas)return;
 avisosManuales=d;
 if(chosen>=0&&routePoints.length>2&&!esperandoRutaFina())computeJunctions();
}).catch(()=>{}).then(()=>{
 // SOLO LA APK DE APRENDIZAJE (9 dic 2026, el autor: «hace falta una APK nueva cada vez que haga un cambio, ¿no se puede
 // hacer por la web?»). Las correcciones por ruta se piden tambien a la rama, para no recompilar por cada una (GitHub
 // las guarda unos 5 minutos). Va DESPUES de la copia que lleva la APK, para que no la pise una vieja. Sin red, o si el
 // fichero no vale, se queda lo que lleva la APK. En plena guia no se recalcula: se aplica al abrir la ruta otra vez.
 if(!window.TrabakutikAndroid?.esAprendizajePrueba?.())return;
 const ctl=new AbortController(),plazo=setTimeout(()=>ctl.abort(),5000);
 return fetch('https://raw.githubusercontent.com/eltzubi/trabakutik-gps-pruebas/motor-aprendizaje-seguro/data/avisos-manuales-aprendizaje.json',{cache:'no-cache',signal:ctl.signal})
  .then(r=>r.ok?r.json():null).then(d=>{
   clearTimeout(plazo);
   if(!d||!d.rutas||typeof d.rutas!=='object'||Array.isArray(d.rutas))return;
   avisosManuales=d;
   if(chosen>=0&&routePoints.length>2&&!esperandoRutaFina()&&!guiaIniciada())computeJunctions();
  });
}).catch(()=>{});
fetchRouteJson('data/trailhead.json',{cache:'no-cache'}).then(data=>{
 tracks=data.tracks.filter(t=>t.points?.length>1);
 const slug=new URLSearchParams(location.search).get('ruta');
 const n=slug?tracks.findIndex(t=>t.href.replace(/\.html$/,'')===slug.replace(/\.html$/,'')):-1;
 if(mode==='nav'&&routePoints.length<2){
  if(n>=0)selectRoute(n);
  else{drawAll();notice('Elige una ruta, o pulsa Empezar para solo grabar por donde vas')}
 }else refreshRouteLayers();
 rutasListas=true;showRoutesIfOpen();
}).catch(e=>notice('No se han podido cargar las rutas: '+e.message));
// Guardar la pagina en el movil para poder abrirla SIN COBERTURA. Ver sw.js.
// La aplicacion de Android no lleva la pagina dentro: la carga de GitHub
// Pages y ademas con la cache del WebView desactivada, asi que sin esto, en
// el monte y sin red, abrir la app de cero no daba nada.
// Tocar el panel no cierra; tocar su fondo equivale a la X.
for(const [id,close] of [['savedDialog',()=>$('closeSaved').click()],['saveDialog',closeSaveDialog]]){
 $(id).addEventListener('click',e=>{if(e.target===$(id))close()});
}
document.addEventListener('keydown',e=>{
 if(e.key!=='Escape')return;
 for(const id of ['closeSave','closeSaved']){
  const button=$(id);if(!button.closest('.popup').classList.contains('hidden')){button.click();break}
 }
});

if('serviceWorker' in navigator){
 addEventListener('load',()=>{
  if(window.TrabakutikAndroid?.esAprendizajePrueba?.())return;
  navigator.serviceWorker.register('sw.js')
   .catch(e=>console.warn('Sin copia guardada para usar sin cobertura',e));
 });
}
// ====================== EL MAPA, GUARDADO PARA EL MONTE =====================
// El service worker ya guardaba las teselas QUE MIRAS, hasta 900. Eso sirve si
// antes de salir te acuerdas de repasar la ruta entera a mano, zoom a zoom; si
// no, en el km 12 el track va sobre fondo blanco. Esto baja de una vez el
// pasillo de teselas de toda la ruta.
//
// SOLO DEL IGN. No es pereza: la politica de teselas de OpenStreetMap dice
// literalmente «Offline use is not permitted on tile.openstreetmap.org» y
// prohibe «pre-emptive fetching of tiles other than those a user is actively
// viewing»; OpenTopoMap no dice nada del asunto y pide no cargarles el
// servidor. El IGN, en cambio, publica sus productos Y SUS SERVICIOS con
// licencia CC-BY 4.0 -Orden FOM/2807/2015-, que permite reproducirlos citando
// el origen, y ese credito ya sale al pie del mapa.
//
// Hasta el zoom 17 y no mas: el mapa-raster del IGN no tiene teselas propias
// por encima (maxNativeZoom 17), asi que el 18 seria la del 17 ampliada y
// costaria el doble que todo lo demas junto. Medido en galdaramiño, 36,6 km:
// z13 26 teselas, z14 43, z15 96, z16 225, z17 488; 878 en total, unos 13 MB.
const MAPA_Z_MIN=13,MAPA_Z_MAX=17,MAPA_MARGEN=1,MAPA_A_LA_VEZ=4;
const MAPA_CACHE='mapas-gps-1';
const CAPAS_GUARDABLES={ign:'IGN',pnoa:'satélite'};
let bajadaMapa=null;

// El pasillo de teselas de una ruta: las que pisa el track y MAPA_MARGEN
// alrededor, en cada zoom.
// SE LLAMA «DEL MAPA» Y NO «DE RUTA» PORQUE HABIA DOS (29 nov 2026). La pieza
// 08 tiene la suya con ese nombre -las del fichero de CRUCES- y las doce
// piezas comparten un solo ambito: en nuevo.html ganaba esta, que va detras,
// y la de los cruces acababa llamando a esta con un solo argumento. El bucle
// «for(let z=undefined;z<=undefined;z++)» no da ni una vuelta, asi que
// devolvia [] y las rutas que se salen de la caja de Mallabia se quedaban SIN
// datos de cruces en ese trozo. Las pruebas no lo veian porque cargan cada
// pieza por separado con require(), y ahi cada una tiene la suya.
function teselasDelMapa(puntos,zMin,zMax,margen){
 const out=[];
 if(!Array.isArray(puntos)||puntos.length<2)return out;
 for(let z=zMin;z<=zMax;z++){
  const n=Math.pow(2,z),vistas=new Set();
  const mete=(x,y)=>{
   for(let a=-margen;a<=margen;a++)for(let b=-margen;b<=margen;b++){
    const X=x+a,Y=y+b;
    if(X<0||Y<0||X>=n||Y>=n)continue;
    const k=X+'/'+Y;
    if(!vistas.has(k)){vistas.add(k);out.push({z,x:X,y:Y})}
   }
  };
  let prev=null;
  for(const p of puntos){
   const lat=p[0]*Math.PI/180;
   const x=Math.floor((p[1]+180)/360*n);
   const y=Math.floor((1-Math.log(Math.tan(lat)+1/Math.cos(lat))/Math.PI)/2*n);
   // Dos puntos seguidos del track pueden caer a varias teselas de distancia
   // -una recta larga de la copia simplificada-: sin rellenar el hueco, el
   // pasillo saldria con agujeros justo en los zooms altos.
   if(prev&&(Math.abs(x-prev[0])>1||Math.abs(y-prev[1])>1)){
    const pasos=Math.max(Math.abs(x-prev[0]),Math.abs(y-prev[1]));
    for(let k=1;k<pasos;k++)mete(Math.round(prev[0]+(x-prev[0])*k/pasos),
                                 Math.round(prev[1]+(y-prev[1])*k/pasos));
   }
   mete(x,y);prev=[x,y];
  }
 }
 return out;
}
// La URL de una tesela sale de la propia capa de Leaflet: repetir aqui las
// direcciones del IGN seria tener dos sitios donde equivocarse.
function urlTesela(clave,t){
 const capa=baseMaps[clave];
 if(!capa||!capa._url)return null;
 return L.Util.template(capa._url,{z:t.z,x:t.x,y:t.y,s:'a',r:''});
}
function cacheDeMapas(){
 return caches.keys().then(ks=>caches.open(ks.find(k=>k.indexOf('mapas-')===0)||MAPA_CACHE));
}
function mapaGuardadoInfo(){
 if(!('caches' in window))return Promise.resolve({teselas:0,bytes:0});
 return cacheDeMapas().then(c=>c.keys().then(ks=>{
  // El tamaño se estima: pedir cada respuesta para leer su content-length son
  // casi mil lecturas y esto se pinta al abrir el dialogo. Las del IGN pesan
  // entre 10 y 23 KB segun el zoom; 16 es la media medida.
  return {teselas:ks.length,bytes:ks.length*16000};
 })).catch(()=>({teselas:0,bytes:0}));
}
function borraMapaGuardado(){
 return caches.keys().then(ks=>Promise.all(
  ks.filter(k=>k.indexOf('mapas-')===0).map(k=>caches.delete(k))));
}
function guardaMapaRuta(clave,puntos,alPaso){
 const lista=teselasDelMapa(puntos,MAPA_Z_MIN,MAPA_Z_MAX,MAPA_MARGEN);
 const estado={total:lista.length,hechas:0,fallos:0,cancelada:false};
 bajadaMapa=estado;
 return cacheDeMapas().then(c=>{
  let i=0;
  // Cuatro a la vez y no mas: es lo que piden los servidores de teselas que
  // publican un limite, y al IGN no hay por que tratarlo peor.
  const obrero=()=>{
   if(i>=lista.length||estado.cancelada)return Promise.resolve();
   const t=lista[i++],url=urlTesela(clave,t);
   if(!url){estado.fallos++;return obrero()}
   return c.match(url).then(ya=>{
    if(ya){estado.hechas++;return}
    return fetch(url,{cache:'no-store'}).then(r=>{
     if(r&&r.ok)return c.put(url,r.clone()).then(()=>{estado.hechas++});
     estado.fallos++;
    });
   }).catch(e=>{
    // Sin sitio en el telefono no es lo mismo que sin cobertura, y el aviso
    // tiene que decir cual de las dos es: lo que se hace es distinto.
    if(e&&(e.name==='QuotaExceededError'||/quota/i.test(e.message||'')))estado.sinSitio=true;
    estado.fallos++;
   }).then(()=>{alPaso(estado);return obrero()});
  };
  const equipo=[];
  for(let k=0;k<MAPA_A_LA_VEZ;k++)equipo.push(obrero());
  return Promise.all(equipo);
 }).then(()=>{bajadaMapa=null;return estado})
   .catch(e=>{bajadaMapa=null;estado.error=e;return estado});
}
function puntosDelMapa(){
 if(routePoints.length>1)return routePoints;
 if(drawPoints.length>1)return drawPoints;
 return null;
}
function pintaBotonMapa(){
 const b=$('guardaMapa');if(!b)return;
 b.hidden=!(routePoints.length>1);b.disabled=b.hidden;
 b.classList.toggle('tiene',hayMapaGuardado);
 b.title=b.disabled?'Carga una ruta para poder guardar su mapa'
   :'Guardar el mapa de esta ruta para andar sin cobertura';
}
function pintaDialogoMapa(){
 const puntos=puntosDelMapa(),clave=$('basemap').value;
 const guardable=!!CAPAS_GUARDABLES[clave];
 const lista=puntos?teselasDelMapa(puntos,MAPA_Z_MIN,MAPA_Z_MAX,MAPA_MARGEN):[];
 $('mapaTexto').innerHTML=!puntos
  ?'Primero elige una ruta: lo que se guarda es el pasillo de mapa por donde pasa.'
  :!guardable
  ?'El mapa <b>'+(($('basemap').selectedOptions[0]||{}).text||'')+'</b> no se puede guardar. '
   +'Cambia a <b>IGN</b> o a <b>Sat.</b> en el selector de al lado y vuelve a entrar aquí.'
  :'Se guardarán <b>'+lista.length+'</b> trozos de mapa <b>'+CAPAS_GUARDABLES[clave]
   +'</b> a lo largo de la ruta, hasta el zoom '+MAPA_Z_MAX+'. '
   +'Ocupan unos <b>'+Math.max(1,Math.round(lista.length*16/1024))+' MB</b> y se bajan una vez.';
 $('mapaBajar').disabled=!puntos||!guardable;
 mapaGuardadoInfo().then(info=>{
  hayMapaGuardado=info.teselas>0;
  pintaBotonMapa();
  $('mapaGuardadoYa').textContent=info.teselas
   ?'Ya tienes guardados '+info.teselas+' trozos de mapa, unos '
     +Math.max(1,Math.round(info.bytes/1048576))+' MB.'
   :'Ahora mismo no hay ningún mapa guardado.';
  // Mientras se baja, no: cerrar el dialogo no para la descarga, y borrar la
  // cache bajo los obreros que siguen guardando la deja a medias.
  $('mapaBorrar').disabled=!info.teselas||!!bajadaMapa;
 });
}
function abreDialogoMapa(){pintaDialogoMapa();$('mapaDialog').classList.remove('hidden')}
if($('guardaMapa'))$('guardaMapa').onclick=abreDialogoMapa;
if($('closeMapa'))$('closeMapa').onclick=()=>$('mapaDialog').classList.add('hidden');
if($('mapaBorrar'))$('mapaBorrar').onclick=()=>{
 if(!confirm('¿Borrar los mapas guardados en el teléfono?'))return;
 borraMapaGuardado().then(()=>{hayMapaGuardado=false;pintaDialogoMapa();
  changeBase($('basemap').value);notice('Mapas guardados borrados')});
};
if($('mapaParar'))$('mapaParar').onclick=()=>{if(bajadaMapa)bajadaMapa.cancelada=true};
if($('mapaBajar'))$('mapaBajar').onclick=()=>{
 const puntos=puntosDelMapa(),clave=$('basemap').value;
 if(!puntos||!CAPAS_GUARDABLES[clave])return;
 const barra=$('mapaBarra'),relleno=barra.querySelector('i');
 barra.classList.remove('hidden');
 $('mapaBajar').classList.add('hidden');$('mapaParar').classList.remove('hidden');
 $('mapaBorrar').disabled=true;
 const pinta=e=>{
  const hechas=e.hechas+e.fallos;
  relleno.style.width=Math.round(hechas*100/Math.max(1,e.total))+'%';
  $('mapaTexto').innerHTML='Guardando… <b>'+hechas+'</b> de '+e.total;
 };
 guardaMapaRuta(clave,puntos,pinta).then(e=>{
  $('mapaBajar').classList.remove('hidden');$('mapaParar').classList.add('hidden');
  barra.classList.add('hidden');relleno.style.width='0';
  hayMapaGuardado=e.hechas>0;
  if(e.cancelada)notice('Descarga del mapa parada · lo bajado se queda guardado');
  else if(e.sinSitio)notice('No cabe el mapa entero · libera espacio en el teléfono o borra lo guardado');
  else if(e.fallos)notice('Mapa guardado con '+e.fallos+' trozos sin bajar · repítelo con mejor cobertura');
  else notice('Mapa de la ruta guardado · ya funciona sin cobertura');
  changeBase(clave);
  pintaDialogoMapa();
 });
};
mapaGuardadoInfo().then(info=>{
 hayMapaGuardado=info.teselas>0;pintaBotonMapa();
 if(hayMapaGuardado)changeBase($('basemap').value);
});
pintaBotonMapa();
// LA HOJA DEL BOTON SOS: pedir ayuda ahora (lo de siempre) y el AVISO DE
// CAIDA. Lo pidio el autor el 15 de noviembre de 2026, con la idea de Garmin:
// si te caes con fuerza mientras grabas o navegas y te quedas quieto, suena
// una alarma. El servicio de Android gestiona la cuenta atrás y el SOS
// (DetectorCaidas, ContactosSos): aqui solo se ven y se cambian los ajustes.
// En una APK que no lo sabe hacer, el boton hace lo de antes.
function abreSos(){
 const app=window.TrabakutikAndroid;
 // Sin la hoja (un HTML viejo en la cache) o una APK que no la sabe hacer, lo
 // de siempre: pedir ayuda no puede depender de esto.
 if(!app||typeof app.getSosConfig!=='function'||!$('sosDialog')||!$('sosCuerpo')){app?.shareSos?.();return}
 $('sosDialog').classList.remove('hidden');pintaSos();
}
// Repintar rehace toda la hoja, y con ella el control que tenia el foco: con
// teclado o TalkBack el foco caia al cuerpo de la pagina. Se recuerda cual era
// (por su etiqueta o su texto) y se devuelve al nuevo.
function pintaSos(){
 const caja=$('sosCuerpo');
 const activo=caja&&typeof document!=='undefined'&&document.activeElement&&caja.contains&&caja.contains(document.activeElement)?document.activeElement:null;
 const marca=activo?(activo.getAttribute('aria-label')||activo.textContent||''):'';
 pintaSosHoja();
 if(marca&&caja.querySelectorAll)for(const n of caja.querySelectorAll('button,input'))
  if((n.getAttribute('aria-label')||n.textContent||'')===marca){n.focus();break}
}
function pintaSosHoja(){
 const app=window.TrabakutikAndroid,caja=$('sosCuerpo');if(!caja||!app?.getSosConfig)return;
 let c;try{c=JSON.parse(app.getSosConfig())}catch(e){return}
 const el=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!=null)n.textContent=txt;return n};
 caja.replaceChildren();
 const ahora=el('button','sos-ahora','Pedir ayuda ahora');ahora.type='button';
 ahora.onclick=()=>{$('sosDialog').classList.add('hidden');app.shareSos()};
 caja.append(ahora);
 const sec=el('div','sos-caida');
 const cab=el('div','sos-cab'),tit=el('div');
 const falta=!(c.contactos&&c.contactos.length)?'falta un contacto':!c.permisoSms?'falta el permiso de SMS':c.notificaciones===false?'faltan las notificaciones':'';
 tit.append(el('h3',null,'Aviso de caída'),el('small',null,c.activo?(falta?'No funciona: '+falta:'Activado'):'Apagado'));
 const sw=el('label','sos-interruptor'),chk=document.createElement('input');
 chk.type='checkbox';chk.checked=!!c.activo;chk.setAttribute('role','switch');chk.setAttribute('aria-label','Aviso de caída');
 chk.onchange=()=>{app.setFallDetection(chk.checked);pintaSos()};
 sw.append(chk,el('span'));cab.append(tit,sw);sec.append(cab);
 sec.append(el('p',null,'Si te caes con fuerza mientras grabas o navegas y te quedas quieto, suena una alarma. '+(c.envioManual===true?'La alarma se cierra tras 30 s. Para enviar tu posición a tus contactos, pulsa «Enviar S.O.S. ya».':'Si no respondes en 30 s, se envía un SMS con tu posición a tus contactos. Para cancelarlo, pulsa «Estoy bien».')+' Es una ayuda: no avisa al 112 y no detecta todas las caídas.'));
 if(typeof app.setSosProfile==='function'){
  const perfil=el('button','sos-boton ancho','Datos opcionales del SOS');perfil.type='button';
  perfil.onclick=()=>{
   const nombre=prompt('Nombre que se incluirá en el SOS (opcional)',c.usuario||'');if(nombre===null)return;
   const dato=prompt('Dato médico o contacto secundario que recibirán tus contactos (opcional)',c.datoMedico||'');if(dato===null)return;
   app.setSosProfile(nombre,dato);pintaSos();
  };
  sec.append(perfil);
 }
 const lista=c.contactos||[];
 sec.append(el('div','sos-titulo','Contactos ('+lista.length+' de '+(c.max||3)+')'));
 if(!lista.length)sec.append(el('p','sos-aviso','Sin ningún contacto no se puede avisar a nadie: añade uno.'));
 for(const k of lista){
  const fila=el('div','sos-contacto'),dato=el('div','sos-dato');
  dato.append(el('b',null,k.nombre),el('small',null,k.telefono));
  const q=el('button','sos-quitar','Quitar');q.type='button';q.setAttribute('aria-label','Quitar a '+k.nombre);
  q.onclick=()=>{if(confirm('¿Quitar a '+k.nombre+' de los contactos del SOS?')){app.removeSosContact(k.telefono);pintaSos()}};
  fila.append(el('div','sos-inicial',(k.nombre||'?').trim().charAt(0).toUpperCase()),dato,q);sec.append(fila);
 }
 if(lista.length<(c.max||3)){
  const bot=el('div','sos-botones');
  const agenda=el('button','sos-boton','Elegir de la agenda');agenda.type='button';agenda.onclick=()=>app.pickSosContact();
  const mano=el('button','sos-boton','Escribir número');mano.type='button';
  mano.onclick=()=>{
   const nombre=prompt('Nombre del contacto','');if(nombre===null)return;
   const tel=prompt('Teléfono de '+(nombre||'el contacto')+' (con prefijo si es de fuera)','');if(tel===null)return;
   if(!app.addSosContact(nombre||'Contacto',tel))alert('Ese número no vale. Escribe solo cifras, con + delante si lleva prefijo.');
   pintaSos();
  };
  bot.append(agenda,mano);sec.append(bot);
 }
 if(lista.length&&c.notificaciones===false)sec.append(el('p','sos-aviso','Las notificaciones de la app están desactivadas: sin ellas no salen los botones para cancelar la alarma y el aviso no se activa. Actívalas en Ajustes › Aplicaciones › Trabakutik GPS › Notificaciones.'));
 sec.append(el('p','sos-aviso','El SOS automático usa SMS y depende de la cobertura móvil y los permisos de Android en el momento del envío.'));
 if(lista.length&&!c.permisoSms){
  sec.append(el('p','sos-aviso','Falta el permiso para mandar SMS: sin él no se puede enviar el aviso. Si Android no te deja darlo, ve a Ajustes › Aplicaciones › Trabakutik GPS › ⋮ › Permitir ajustes restringidos.'));
  const per=el('button','sos-boton ancho','Dar permiso de SMS');per.type='button';per.onclick=()=>app.requestSmsPermission();sec.append(per);
 }
 // Un SMS de prueba de verdad, para saber que el permiso funciona.
 if(lista.length&&c.permisoSms&&typeof app.sendTestSms==='function'){
  const sms=el('button','sos-boton ancho','Enviar un SMS de prueba');sms.type='button';sms.onclick=()=>app.sendTestSms();sec.append(sms);
 }
 const probar=el('button','sos-boton prueba','Probar la alarma (no envía nada)');probar.type='button';
 probar.onclick=()=>{$('sosDialog').classList.add('hidden');app.testFall()};
 sec.append(probar);
 sec.append(el('p','sos-registro',textoRegistroCaidas(c.golpes|0,c.caidas|0)));
 caja.append(sec);
}
window.trabakutikSosActualizado=()=>{if(!$('sosDialog').classList.contains('hidden'))pintaSos()};
if($('closeSos'))$('closeSos').onclick=()=>$('sosDialog').classList.add('hidden');
// Para las pruebas: en la pagina «module» no existe y esto no hace nada. Su
// estado va con accesores: se lee y se escribe la variable de verdad.
if(typeof module==='object'&&module&&module.exports){
 module.exports={textoRegistroCaidas,muestraMas,ajustaCifras,compruebaBateria,pintaDespeja,actualizaDespeje,pintaBotonNavegar,reconciliaBotonera,recordingControls,pausaGrabacion,avisoDeCortes,confirmaParar,pideGasto,apagaGps,teselasDelMapa,urlTesela,cacheDeMapas,mapaGuardadoInfo,borraMapaGuardado,guardaMapaRuta,puntosDelMapa,pintaBotonMapa,pintaDialogoMapa,abreDialogoMapa,abreSos,pintaSos,bloquea,desbloquea,empiezaQuita,cancelaQuita};
 Object.defineProperties(module.exports,{MAPA_Z_MIN:{get:()=>MAPA_Z_MIN,enumerable:true},MAPA_Z_MAX:{get:()=>MAPA_Z_MAX,enumerable:true},MAPA_MARGEN:{get:()=>MAPA_MARGEN,enumerable:true},CAPAS_GUARDABLES:{get:()=>CAPAS_GUARDABLES,enumerable:true},guiandoAntes:{get:()=>guiandoAntes,set:v=>{guiandoAntes=v},enumerable:true},pausado:{get:()=>pausado,set:v=>{pausado=v},enumerable:true},bajadaMapa:{get:()=>bajadaMapa,set:v=>{bajadaMapa=v},enumerable:true},bloqueada:{get:()=>bloqueada,enumerable:true}});
}
