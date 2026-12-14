
// El APK de Aprendizaje conserva los controles originales durante la marcha.
(()=>{
 if(!window.TrabakutikAndroid?.esAprendizajePrueba?.())return;
 const app=$('app'),body=document.body;
 const dibujos={
  mapa:'M2 5l7-3 6 3 7-3v17l-7 3-6-3-7 3z M9 2v17 M15 5v17',
  buscar:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0 M15 15l6 6',
  crear:'M12 3v18 M3 12h18',
  rutas:'M7 18h10a3 3 0 0 0 0-6H7a3 3 0 0 1 0-6h10 M7 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0 M22 6a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0',
  ajustes:'M3 6h4m4 0h10M3 18h10m4 0h4M11 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0M17 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  guarda:'M5 3h14v18l-7-5-7 5z',graba:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  importa:'M12 2v13m-5-5 5 5 5-5 M3 16v5h18v-5',capas:'M2 7l10-5 10 5-10 5z M2 12l10 5 10-5 M2 17l10 5 10-5'
 };
 const icono=k=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+dibujos[k]+'"/></svg>';
 const crear=(tag,padre,clase='',texto='')=>{
  const e=document.createElement(tag);e.className=clase;e.textContent=texto;padre.append(e);return e;
 };
 function boton(padre,k,nombre,accion,cuantas){
  const b=crear('button',padre);b.type='button';b.innerHTML=icono(k);b.append(nombre);b.onclick=accion;
  if(Number.isFinite(cuantas))crear('small',b,'tbCuenta',String(cuantas)).setAttribute('aria-hidden','true');
  return b;
 }
 const nav=crear('nav',app);nav.id='tbNav';nav.setAttribute('aria-label','Principal');
 const panel=crear('section',app);panel.id='tbPanel';panel.hidden=true;
 panel.innerHTML=`<button id="tbTira" type="button">︽ Desliza para ver más</button>
 <div class="tbFila"><h2 id="tbTitulo"></h2><button id="tbCerrar" aria-label="Volver al mapa">×</button></div>
 <p id="tbSub"></p>
 <form id="tbCampo" class="tbFila">${icono('buscar')}<input type="search" id="tbConsulta" autocomplete="off" aria-label="Buscar" enterkeyhint="search"></form>
 <div class="tbFila" id="tbFiltros"><button>Cerca de mí</button><button>A pie</button><button>BTT</button></div>
 <div id="tbLista"></div>`;
 const consulta=$('tbConsulta'),lista=$('tbLista'),filtros=$('tbFiltros'),tira=$('tbTira');
 const buscar=boton($('map'),'buscar','Buscar rutas o lugares',()=>{abrir(1);consulta.focus()});
 buscar.id='tbBuscar';L.DomEvent.disableClickPropagation(buscar);
 const titulos=['Mapa','Explorar','Crear','Mis rutas','Ajustes'];
 let vista=0,filtro=-1,origen=null,peticion=null,pin=null;
 const tabs=titulos.map((t,i)=>boton(nav,['mapa','buscar','crear','rutas','ajustes'][i],t,()=>abrir(i)));
 function activo(i){tabs.forEach((b,j)=>b.setAttribute('aria-current',i===j?'page':'false'))}
 function cerrar(){
  peticion?.abort();peticion=null;panel.hidden=true;body.classList.remove('tbAbierto');vista=0;
  activo(mode==='create'?2:0);map.invalidateSize();
 }
 function volver(){cerrar();if(mode==='create')changeMode('nav')}
 function alto(grande){
  panel.classList.toggle('grande',grande);
  tira.textContent=grande?'⌄  Reducir panel':'Desliza para ver más';
  tira.setAttribute('aria-expanded',String(grande));
 }
 let y,arrastre;
 tira.onpointerdown=e=>{y=e.clientY;arrastre=false;tira.setPointerCapture(e.pointerId)};
 tira.onpointerup=e=>{if(Math.abs(e.clientY-y)>16){arrastre=true;alto(e.clientY<y)}};
 tira.onclick=e=>{if(!arrastre||!e.detail)alto(!panel.classList.contains('grande'))};
 $('tbCerrar').onclick=volver;
 function abrir(i){
  if(i===0){volver();return}
  if(i===2){cerrar();if(mode!=='create')$('crearDesdeRuta').click();return}
  if(i===vista){volver();return}
  volver();cierraVistaRuta();abreMapas(false);vista=i;activo(i);panel.hidden=false;body.classList.add('tbAbierto');
  panel.classList.toggle('catalogo',i===1);alto(false);
  $('tbTitulo').textContent=titulos[i];tira.hidden=filtros.hidden=i!==1;subtitulo();
  $('tbCampo').hidden=i===4;consulta.value='';consulta.placeholder=i===1?'Buscar rutas o lugares':'Buscar en mis rutas';
  filtro=-1;lista.scrollTop=0;render();map.invalidateSize();
 }
 // EXPLORAR Y MIS RUTAS, DICHO EN UNA LINEA (13 dic 2026). El autor no veia
 // para que era cada una. Explorar es el catalogo de la web; Mis rutas, lo que
 // el usuario guarda, graba o importa en el movil. Pensado para cuando la app
 // sea publica: para quien la instale, las rutas de la web no son «suyas».
 function subtitulo(){
  const t=$('tbSub');
  t.textContent=vista===1?(rutasListas&&tracks.length?'Las '+tracks.length+' rutas de Trabakutik':'Las rutas de Trabakutik')
   :vista===3?'Lo que guardas, grabas o importas':'';
  t.hidden=!t.textContent;
 }
 window.cierraMenuTrabakutik=()=>{if(panel.hidden)return false;volver();return true};
 const accion=id=>()=>{volver();$(id).click()};
 let fichasLista;
 function esfuerzoEnFila(span,href){
  const nivel=fichasLista?.[href]?.esfuerzo;
  if(!nivel)return;
  const etiqueta=crear('b',span,'tbNivel',nivel==='Media'?'Medio':nivel);
  etiqueta.dataset.nivel=nivel;etiqueta.setAttribute('aria-label','Esfuerzo '+etiqueta.textContent);
 }
 fichasWeb.then(datos=>{
  fichasLista=datos;
  for(const span of lista.querySelectorAll('[data-ficha]'))esfuerzoEnFila(span,span.dataset.ficha);
 });
 function fila(nombre,detalle,fn,href){
  const b=crear('button',lista,'tbRuta');b.onclick=fn;
  const img=galeriasTrabakutik[href]?.[0];
  if(img){
   const f=crear('img',b);f.alt='';f.loading='lazy';f.referrerPolicy='no-referrer';f.onerror=()=>f.remove();f.src='https://trabakutik.com/'+img;
  }
  const span=crear('span',b,'',nombre);
  if(detalle){
   const meta=crear('small',span,'',detalle);
   if(href){meta.dataset.ficha=href;esfuerzoEnFila(meta,href)}
  }
  return b;
 }
 const clave='tb-recientes-v1';
 function recientes(){try{return JSON.parse(localStorage.getItem(clave)||'[]')}catch{return []}}
 // El mapa de Leaflet es un cuadrado que gira detrás del rectángulo visible.
 window.encuadraRutaTb=bounds=>{
  dimensionaMapa();
  const tam=map.getSize(),m=$('map');
  const x=Math.max(0,(tam.x-m.clientWidth)/2),y=Math.max(0,(tam.y-m.clientHeight)/2);
  map.fitBounds(bounds,{animate:false,reset:true,maxZoom:17,
   paddingTopLeft:[x+18,y+Math.min(68,m.clientHeight/4)],
   paddingBottomRight:[x+75,y+30]});
 };
 function recordar(){
  const id=tracks[chosen]?.href||activeSavedId;
  resumen.textContent=$('mapTitle').textContent;
  if(id)try{localStorage.setItem(clave,JSON.stringify([id,...recientes().filter(x=>x!==id)].slice(0,12)))}catch{}
 }
 const resumen=crear('button',$('elevationPanel'),'',$('mapTitle').textContent);
 resumen.id='tbRutaActiva';resumen.onclick=()=>$('mapTitle').disabled?$('explorarRuta').click():$('mapTitle').click();
 $('elevationPanel').prepend(resumen);
 // El perfil de la guía usa la distancia recorrida y el sentido de marcha.
 const viaje=$('tripBox'),grafico=$('tripPerfil');
 const controles=document.createElement('div');
 controles.id='tripControles';
 controles.innerHTML='<span>Perfil</span><button type="button" id="tripAmpliar" aria-controls="tripPerfil">Ampliar</button><button type="button" id="tripOcultar" aria-controls="tripPerfil">Ocultar</button>';
 grafico.parentElement.before(controles);
 function tamanoPerfil(grande,oculto){
  viaje.classList.toggle('perfil-grande',grande);
  viaje.classList.toggle('perfil-oculto',oculto);
  $('tripAmpliar').textContent=grande?'Reducir':'Ampliar';
  $('tripOcultar').textContent=oculto?'Mostrar':'Ocultar';
  $('tripOcultar').setAttribute('aria-expanded',String(!oculto));
  requestAnimationFrame(()=>{map.invalidateSize({pan:false});colocaGiro()});
 }
 $('tripAmpliar').onclick=()=>tamanoPerfil(!viaje.classList.contains('perfil-grande'),false);
 $('tripOcultar').onclick=()=>tamanoPerfil(false,!viaje.classList.contains('perfil-oculto'));
 // La ficha se cierra antes de la primera posición GPS. Pintar ya el relieve.
 let perfilActivo=false;
 function iniciaPerfil(){
  const visible=!viaje.classList.contains('hidden');
  if(visible&&!perfilActivo){
   tamanoPerfil(false,false);
  }
  if(visible&&!mismaClave(perfilTrip.clave,clavePerfil()))pintaAlturas(null,'dudosa');
  perfilActivo=visible;
  controles.firstChild.textContent=viaje.classList.contains('sin-alturas')?'Sin datos de elevación':'Perfil';
 }
 new MutationObserver(iniciaPerfil).observe(viaje,{attributes:true,attributeFilter:['class']});
 new MutationObserver(iniciaPerfil).observe($('elevationPath'),{attributes:true,attributeFilter:['d']});
 iniciaPerfil();
 new MutationObserver(recordar).observe($('mapTitle'),{childList:true});
 function catalogo(i){
  const t=tracks[i];
  fila(toName(t),datosDeRuta[t.href]||fmt(routeLength(i)),()=>{volver();selectRoute(i)},t.href);
 }
 function propia(item){
  fila(item.name,fmt(largoDeRuta(item.points))+(item.imported?' · Importada':''),()=>{volver();loadSaved(item)});
 }
 function misRutas(q){
  const guardadas=savedList();
  if(q){
   guardadas.filter(r=>sinTildes(r.name).includes(q)).forEach(propia);
   if(!lista.childElementCount)crear('p',lista,'','No hay rutas guardadas con ese nombre.');
   return;
  }
  const grid=crear('div',lista,'tbGrid');
  boton(grid,'guarda','Guardadas',accion('savedRoutes'),guardadas.length);
  boton(grid,'graba','Grabaciones',()=>{
   accion('savedRoutes')();
   const caja=$('savedItems').querySelector('.grabaciones');
   if(caja)caja.scrollIntoView({block:'start'});
  },numeroGrabaciones());
  boton(grid,'importa','Importar GPX',accion('importGpxBtn'));
  boton(grid,'capas','Mapas sin conexión',()=>{volver();abreDialogoMapa()});
  if(guardadas.length){
   crear('h3',lista,'','Últimas guardadas');
   guardadas.slice(0,6).forEach(propia);
  }else if(!(numeroGrabaciones()>0))crear('p',lista,'tbVacio','Aún no has guardado, grabado ni importado ninguna ruta. Las de Trabakutik están en Explorar.');
 }
 function numeroGrabaciones(){
  const a=window.TrabakutikAndroid;
  if(typeof a?.listRecordings!=='function')return NaN;
  try{return JSON.parse(a.listRecordings()||'[]').length}catch{return NaN}
 }
 // Las de la web que se han abierto hace poco, ahora arriba en Explorar.
 function abiertasHacePoco(){
  const is=recientes().map(id=>tracks.findIndex(t=>t.href===id)).filter(i=>i>=0).slice(0,4);
  if(!is.length)return;
  crear('h3',lista,'','Abiertas hace poco');
  is.forEach(catalogo);
  crear('h3',lista,'','Todas las rutas');
 }
 function ajustes(){
  fila('Mapa base',$('basemap').selectedOptions[0]?.textContent,accion('mapasToggle'));
  fila('Orientación',cursoArriba?'Rumbo arriba':'Norte arriba',()=>{$('orient').click();render()});
  fila('Sonido',audioModo+' · Toca para cambiar',()=>{$('audioMode').click();render()});
  fila('Rutas de fondo',otherTracksVisible?'Visibles':'Ocultas',()=>{$('eye').click();render()});
  // MODO PRUEBAS DESDE AJUSTES (14 dic 2026). Con este menu la version de abajo
  // (#appVersion) no se ve, asi que sus 5 toques no se podian dar: si el modo se
  // apagaba, no habia forma de volver a encenderlo y esta fila no hacia nada.
  // Ahora la fila dice como esta, y la version de aqui reenvia los toques.
  const pruebas=botonAvisosActivo();
  fila('Avisos y aprendizaje',pruebas?'Revisar avisos y simular giros':'Desactivado · 5 toques en la versión, abajo',
   pruebas?accion('avisosMarcados'):()=>{try{notice('Para activarlo, toca 5 veces la versión, al final de Ajustes')}catch(e){}});
  fila('Mapas sin conexión','Descargar o gestionar mapas',()=>{volver();abreDialogoMapa()});
  const version=crear('p',lista,'',$('appVersion').textContent);
  version.onclick=()=>{
   const antes=botonAvisosActivo();$('appVersion').click();
   // Al encenderse se abre el panel de avisos, que queda debajo de este menu.
   if(botonAvisosActivo()!==antes){if(!antes)volver();else render()}
  };
 }
 function render(){
  peticion?.abort();peticion=null;lista.replaceChildren();
  const q=sinTildes(consulta.value.trim());
  if(vista===4)return ajustes();
  if(vista===3)return misRutas(q);
  if(vista!==1)return;
  [...filtros.children].forEach((b,i)=>b.setAttribute('aria-pressed',String(i===filtro)));
  if(filtro===0&&!origen){crear('p',lista,'','Buscando tu posición…');return}
  const indices=[];
  tracks.forEach((t,i)=>{
   if(!coincideRuta(t,q)||!coincideActividad(t,filtro===1?'pie':filtro===2?'bici':'all'))return;
   const cerca=filtro===0?closestMeters(origen,t.points):0;
   if(filtro!==0||cerca<=1500||dist(origen,t.points[0])<=4000)indices.push({i,cerca});
  });
  subtitulo();
  if(!q&&filtro===-1&&indices.length)abiertasHacePoco();
  indices.sort((a,b)=>a.cerca-b.cerca).slice(0,filtro===0?20:undefined).forEach(({i})=>catalogo(i));
  if(q.length>=2)fila('Buscar lugar en el mapa',consulta.value,localizar);
  if(!indices.length)crear('p',lista,'',rutasListas?'Sin rutas para esta búsqueda. Prueba otro filtro.':'Cargando rutas…');
  return indices.length;
 }
 [...filtros.children].forEach((b,i)=>b.onclick=()=>{
  filtro=filtro===i?-1:i;
  if(filtro===0){
   origen=quickNativePosition()||(fixVisualGps&&Date.now()-fixVisualGps.time<120000?position:null);
   if(!origen){
    const fallo=()=>{if(vista===1&&filtro===0){filtro=-1;render();lista.prepend('Activa la ubicación para buscar cerca de ti.')}};
    if(!navigator.geolocation){fallo();return}
    navigator.geolocation.getCurrentPosition(p=>{
     if(vista!==1||filtro!==0)return;
     if(p.coords.accuracy>150){fallo();return}
     origen=[p.coords.latitude,p.coords.longitude];render();
    },fallo,{timeout:10000,enableHighAccuracy:true});
   }
  }
  render();
 });
 function sinLugares(mensaje){
  render();
  crear('p',lista,'',mensaje);
 }
 async function localizar(lugar){
  const q=consulta.value.trim();if(q.length<2)return;
  consulta.blur();peticion?.abort();
  const ctl=new AbortController();peticion=ctl;
  const timeout=setTimeout(()=>ctl.abort(),9000);
  lista.textContent='Buscando lugares…';
  try{
   if(lugar?.address){
    const p=puntoCartoCiudad(lugar)||puntoCartoCiudad(await consultaCartoCiudad('find',{id:lugar.id,q:lugar.address,type:lugar.type},ctl.signal));
    if(!p)throw Error();
    if(ctl!==peticion||ctl.signal.aborted)return;
    volver();pin?.remove();map.setView(p,15);
    const texto=document.createElement('span');texto.textContent=lugar.address;
    pin=L.marker(p).addTo(map).bindPopup(texto).openPopup();pin.on('popupclose',()=>pin.remove());return;
   }
   const locales=destinosTrabakutik(q);
   const lugares=locales.length?locales:await consultaCartoCiudad('candidates',{q,limit:'7'},ctl.signal);
   if(ctl!==peticion||ctl.signal.aborted)return;
   lista.replaceChildren();
   for(const l of lugares)if(l.address)fila(l.address,l.province,()=>localizar(l));
   if(!lista.childElementCount)sinLugares('No se encontraron lugares.');
  }catch{if(ctl===peticion&&vista===1)sinLugares('No se pudo localizar el lugar. Comprueba la conexión.')}
  finally{clearTimeout(timeout)}
 }
 consulta.oninput=render;consulta.onfocus=()=>{if(vista===1)alto(true)};
 $('tbCampo').onsubmit=e=>{e.preventDefault();consulta.blur();if(vista===1&&consulta.value.trim().length>=2&&render()===0&&rutasListas)localizar()};
 body.classList.add('tbApp');activo(0);
 if(!routePoints.length)$('distance').textContent='';
 map.on('modoCreadorCambiado',()=>activo(mode==='create'?2:0));
 new ResizeObserver(()=>{app.style.setProperty('--tbFoot',nav.offsetHeight+'px');map.invalidateSize()}).observe(nav);
 new MutationObserver(()=>{if(!panel.hidden&&(recording||guiaIniciada()))cerrar()}).observe(body,{attributes:true,attributeFilter:['class']});
 window.refrescaCatalogo=()=>{if(vista===1)render()};
})();
