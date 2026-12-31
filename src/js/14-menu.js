
// El APK de Aprendizaje conserva los controles originales durante la marcha.
(()=>{
 // Solo para las pruebas del navegador: prueban los mandos de debajo del menú
 // (navegar, grabar, avisos) sin él. Ninguna APK tiene este método.
 if(window.TrabakutikAndroid?.pruebasSinMenu?.())return;
 const app=$('app'),body=document.body;
 const dibujos={
  ficha:'M5 19 19 5M6.5 5H19v12.5',
  casa:'M3 10L12 3 21 10V21H15V14H9V21H3Z',
  web:'M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18M3 12h18M12 3c-2.5 2.6-3.8 5.6-3.8 9s1.3 6.4 3.8 9c2.5-2.6 3.8-5.6 3.8-9S14.5 5.6 12 3',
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
 function boton(padre,k,nombre,accion){
  const b=crear('button',padre);b.type='button';b.innerHTML=icono(k);b.append(nombre);b.onclick=accion;return b;
 }
 const nav=crear('nav',app);nav.id='tbNav';nav.setAttribute('aria-label','Principal');
 const panel=crear('section',app);panel.id='tbPanel';panel.hidden=true;
 panel.innerHTML=`<button id="tbTira" type="button">︽ Desliza para ver más</button>
 <div class="tbFila"><h2 id="tbTitulo"></h2><button id="tbCerrar" aria-label="Volver al mapa">×</button></div>
 <form id="tbCampo" class="tbFila">${icono('buscar')}<input type="search" id="tbConsulta" autocomplete="off" aria-label="Buscar" enterkeyhint="search"></form>
 <div class="tbFila" id="tbFiltros"><button>Cerca de mí</button><button>Todas</button><button>Fácil</button><button>Medio</button><button>Difícil</button></div>
 <div id="tbLista"></div>`;
 const consulta=$('tbConsulta'),lista=$('tbLista'),filtros=$('tbFiltros'),tira=$('tbTira');
 const buscar=boton($('map'),'buscar','Buscar rutas o lugares',()=>{abrir(1);consulta.focus()});
 buscar.id='tbBuscar';L.DomEvent.disableClickPropagation(buscar);
 const titulos=['Mapa','Explorar','Crear','Mis rutas','Ajustes','Web'];
 let nivel="";
 let turnoCerca=0,estadoCerca="";
 let vista=0,filtro=-1,origen=null,peticion=null,pin=null,elegirParaAvisos=false;
 const tabs=titulos.map((t,i)=>boton(nav,['mapa','buscar','crear','rutas','ajustes','web'][i],t,()=>i===5?inicioWeb():abrir(i)))
 function inicioWeb(){
  const puente=window.TrabakutikAndroid;
  if(puente?.abrirInicioWeb)puente.abrirInicioWeb();
  // En la app pública anterior a abrirInicioWeb, irse de la página lanzaba el aviso
  // «¿Seguro que quieres salir?» y podía perder lo dibujado: allí la web ya está en
  // el botón «Web» de arriba, así que no se sale.
  else if(puente)return;
  else window.location.assign('https://trabakutik.com/');
 };
 // La app pública esconde su barra «Trabakutik · Web» de arriba: esta pestaña ya
 // lleva a la web (lo pidió el autor el 18 dic 2026).
 try{window.TrabakutikAndroid?.pestanaWebPropia?.(true)}catch(e){}
 function activo(i){tabs.forEach((b,j)=>b.setAttribute('aria-current',i===j?'page':'false'))}
 function cerrar(){
  turnoCerca++;
  elegirParaAvisos=false;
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
 function abrir(i,paraAvisos=false){
  if(i===0){volver();return}
  if(i===2){cerrar();if(mode!=='create')$('crearDesdeRuta').click();return}
  if(i===vista){volver();return}
  volver();cierraVistaRuta();abreMapas(false);vista=i;activo(i);panel.hidden=false;body.classList.add('tbAbierto');
  panel.dataset.vista=String(i);panel.classList.toggle('catalogo',i===1);alto(i===1);
  elegirParaAvisos=paraAvisos;
  $('tbTitulo').textContent=paraAvisos?'Elegir ruta':i===5?'Planifica tu salida':titulos[i];tira.hidden=true;filtros.hidden=i!==1;
  $('tbCampo').hidden=i===4||i===5;consulta.value='';consulta.placeholder=i===1?'Buscar rutas o lugares · ES / EU':'Buscar en mis rutas · ES / EU';
  nivel="";filtro=-1;lista.scrollTop=0;render();map.invalidateSize();
 }
 window.volverAlNavegador=()=>{
  if(vista)cerrar();
  map.invalidateSize();
 };
 window.cierraMenuTrabakutik=()=>{if(panel.hidden)return false;volver();return true};
 const accion=id=>()=>{volver();$(id).click()};
 function fila(nombre,detalle,fn,href){
  const b=crear('button',lista,'tbRuta');b.onclick=fn;
  const img=galeriasTrabakutik[href]?.[0];
  if(img){
   const f=crear('img',b);f.alt='';f.loading='lazy';f.referrerPolicy='no-referrer';f.onerror=()=>f.remove();f.src=fuenteGaleria(img);
  }
  const span=crear('span',b,'',nombre);if(detalle)crear('small',span,'',detalle);
  return b;
 }
 const clave='tb-recientes-v1';
 function recientes(){try{return idsHistorial(JSON.parse(localStorage.getItem(clave)||'[]'))}catch{return []}}
 // El mapa de Leaflet es un cuadrado que gira detrás del rectángulo visible.
 window.encuadraRutaTb=bounds=>{
  dimensionaMapa();
  const tam=map.getSize(),m=$('map');
  const x=Math.max(0,(tam.x-m.clientWidth)/2),y=Math.max(0,(tam.y-m.clientHeight)/2);
  map.fitBounds(bounds,{animate:false,reset:true,maxZoom:17,
   paddingTopLeft:[x+18,y+Math.min(68,m.clientHeight/4)],
   paddingBottomRight:[x+75,y+30]});
 };
 window.proRutaAbierta=id=>{
  if(!id)return;
  try{localStorage.setItem(clave,JSON.stringify(idsHistorial([id,...recientes()])))}
  catch{notice('No se pudo guardar el historial en el teléfono.')}
 };
 // El título y «Ver ficha» forman una única zona táctil.
 const titulo=$('mapTitle'),resumen=crear('button',$('elevationPanel'));
 resumen.id='tbRutaActiva';resumen.type='button';
 resumen.onclick=()=>titulo.disabled?$('explorarRuta').click():titulo.click();
 const nombreActivo=crear('span',resumen,'tbNombreRuta');
 const ficha=crear('span',resumen,'tbVerFicha');
 ficha.innerHTML='Ver ficha '+icono('ficha');
 function actualizaResumen(){
  nombreActivo.textContent=titulo.textContent;
  ficha.hidden=titulo.disabled;
  resumen.setAttribute('aria-label',(titulo.disabled?'Analizar ruta ':'Ver ficha de ')+titulo.textContent);
 }
 $('elevationPanel').prepend(resumen);
 actualizaResumen();
 new MutationObserver(actualizaResumen).observe(titulo,{childList:true,attributeFilter:['disabled']});
 function catalogo(i,nombre){
  const t=tracks[i];
  const tarjeta=fila(nombre||toName(t),datosDeRuta[t.href]?'Catálogo · '+datosDeRuta[t.href]:fmt(routeLength(i)),()=>{
   const revisar=elegirParaAvisos;
   volver();selectRoute(i);
   if(revisar)abreGirosRuta(false);
  },t.href);
  tarjeta.dataset.ruta=t.href;
  const dificultad=nivelRuta(datosDeRuta[t.href]);
  if(dificultad)crear('small',tarjeta.querySelector('span'),'nivelRuta','Esfuerzo · '+dificultad);
  if(nombre&&nombre!==toName(t))crear('small',tarjeta.querySelector('span'),'',toName(t));
 }
 function detallePropio(item){
  const origen=item.grabacion?'Grabación':item.imported?(item.formato||'GPX')+' importado':'Guardada';
  return (largoDeRuta(item.points)/1000).toFixed(2).replace('.',',')+' km · '+origen+({pie:' · A pie',btt:' · BTT',ebike:' · E-bike'}[item.actividad]||'');
 }
 function propia(item){
  fila(item.name,detallePropio(item),()=>{volver();loadSaved(item)});
 }
 function miniTrazado(hero,pts){
  if(!hero.isConnected||!pts?.length)return;
  const paso=Math.max(1,Math.ceil(pts.length/400));
  const xy=pts.filter((p,i)=>(i%paso===0||i===pts.length-1)&&Number.isFinite(p?.[0])&&Number.isFinite(p?.[1]));
  if(xy.length<2)return;
  const lat=xy.map(p=>p[0]),lon=xy.map(p=>p[1]),oeste=Math.min(...lon),norte=Math.max(...lat);
  const c=Math.cos(norte*Math.PI/180),ancho=(Math.max(...lon)-oeste)*c,alto=norte-Math.min(...lat);
  const escala=88/Math.max(ancho,alto,1e-8);
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 100 100');svg.setAttribute('aria-hidden','true');
  const linea=document.createElementNS(svg.namespaceURI,'polyline');
  linea.setAttribute('points',xy.map(([y,x])=>[50+((x-oeste)*c-ancho/2)*escala,50+((norte-y)-alto/2)*escala].join(',')).join(' '));
  linea.setAttribute('fill','none');linea.setAttribute('stroke','#ffb68f');linea.setAttribute('stroke-width','2.3');
  linea.setAttribute('stroke-linejoin','round');svg.append(linea);hero.prepend(svg);
 }
 function portadilla(){
  const buscarInicio=boton(lista,'buscar','Buscar rutas o lugares',()=>{abrir(1);consulta.focus()});
  buscarInicio.id='proConsulta';
  const indices=tracks.map((t,i)=>i).filter(i=>galeriasTrabakutik[tracks[i].href]?.length);
  const guardadas=savedList();
  const ultima=rutasRecientes(recientes(),tracks,guardadas)[0];
  const item=ultima?.item;
  const destacado=item?-1:ultima?.indice??indices[0]??(tracks.length?0:-1);
  if(item||destacado>=0){
   const t=tracks[destacado],foto=t&&galeriasTrabakutik[t.href]?.[0];
   const hero=crear('button',lista,'proHero');
   if(foto){
    const img=crear('img',hero);img.alt='';img.onerror=()=>{img.remove();miniTrazado(hero,t.points)};img.referrerPolicy='no-referrer';img.src=fuenteGaleria(foto);
   }else miniTrazado(hero,item?.points||t?.points);
   crear('small',hero,'',ultima?'ÚLTIMA ABIERTA':'RUTA DESTACADA');
   crear('strong',hero,'',item?item.name:toName(t));
   crear('span',hero,'',item?detallePropio(item):datosDeRuta[t.href]?'Catálogo · '+datosDeRuta[t.href]:fmt(routeLength(destacado)));
   crear('b',hero,'','Abrir ruta　↗');
   hero.onclick=()=>{volver();if(item)loadSaved(item);else selectRoute(destacado)};
  }
  const atajos=crear('div',lista,'proAtajos');
  boton(atajos,'mapa','Ver mapa',volver);
  boton(atajos,'crear','Crear ruta',()=>abrir(2));
  boton(atajos,'importa','Importar GPX',accion('importGpxBtn'));
  const nativo=window.TrabakutikAndroid;
  let ultimaGPS;
  try{ultimaGPS=JSON.parse(nativo.listRecordings?.()||'[]').find(g=>g.nombre&&!g.grabando)}catch{}
  if(ultimaGPS&&nativo.readRecording&&ultimaGPS.nombre!==item?.grabacion){
   const d=describeGrabacion(ultimaGPS);
   fila('Última grabación GPS',d.linea,()=>{volver();abreGrabacion(nativo,ultimaGPS,d)});
  }
  const cab=crear('div',lista,'proCab');
  crear('h3',cab,'','Para explorar');
  crear('button',cab,'','Ver todas →').onclick=()=>abrir(1);
  const tiraFotos=crear('div',lista,'proFotos');
  for(const i of indices.filter(i=>i!==destacado).slice(0,8)){
   catalogo(i);tiraFotos.append(lista.lastElementChild);
  }
  if(!tiraFotos.childElementCount)crear('p',tiraFotos,'',rutasListas?'Consulta todas las rutas en Explorar.':'Cargando recorridos…');
 }
 function ocultarRecientes(){
  try{return localStorage.getItem('tb-ocultar-recientes')==='1'}catch{return false}
 }
 function quitarReciente(id){
  if(id===undefined&&!confirm('¿Borrar todo el historial de rutas abiertas? Se conservarán tus rutas guardadas, grabaciones y archivos GPX.'))return;
  try{
   if(id===undefined)localStorage.removeItem(clave);
   else localStorage.setItem(clave,JSON.stringify(recientes().filter(valor=>valor!==id)));
  }catch{notice('No se pudo actualizar el historial.');return}
  render();
 }
 function misRutas(q){
  const guardadas=savedList();
  if(q){
   guardadas.filter(r=>buscaGuardada(r.name,q)).forEach(propia);
   if(!lista.childElementCount)crear('p',lista,'','No hay rutas guardadas con ese nombre.');
   return;
  }
  const grid=crear('div',lista,'tbGrid');
  boton(grid,'guarda','Guardadas',accion('savedRoutes'));
  boton(grid,'graba','Grabaciones',()=>{
   accion('savedRoutes')();
   const caja=$('savedItems').querySelector('.grabaciones');
   if(caja)caja.scrollIntoView({block:'start'});
  });
  boton(grid,'importa','Importar GPX',accion('importGpxBtn'));
  boton(grid,'capas','Mapas sin conexión',()=>{volver();abreDialogoMapa()});
  const ultimas=ocultarRecientes()?[]:rutasRecientes(recientes(),tracks,guardadas).slice(0,6);
  if(ultimas.length){
   const cab=crear('div',lista,'proCab cabHistorial');
   crear('h3',cab,'','Abiertas recientemente');
   const borrar=crear('button',cab,'','Borrar');
   borrar.setAttribute('aria-label','Borrar historial de rutas abiertas');
   borrar.onclick=()=>quitarReciente();
   for(const r of ultimas){
    const filaRuta=crear('div',lista,'filaHistorial');
    if(r.item)propia(r.item);else catalogo(r.indice);
    const tarjeta=lista.lastElementChild;
    filaRuta.append(tarjeta);
    const quitar=crear('button',filaRuta,'quitarHistorial','×');
    quitar.setAttribute('aria-label','Quitar de recientes · '+(r.item?r.item.name:toName(tracks[r.indice])));
    quitar.onclick=()=>quitarReciente(r.item?r.item.created:tracks[r.indice].href);
   }
  }
  const otras=guardadas.filter(item=>!ultimas.some(r=>r.item===item));
  if(otras.length){
   crear('h3',lista,'',ultimas.length?'Otras guardadas':'Rutas guardadas');
   otras.slice(0,6).forEach(propia);
  }
  if(!guardadas.length&&!ultimas.length)fila('Explorar rutas','Encuentra tu primera ruta',()=>abrir(1));
 }
 const mini=$('proMini');
 function compacto(reducido){
  $('tripBox').classList.toggle('proMini',reducido);
  mini.textContent=reducido?'Ver datos ⌃':'Más mapa ⌄';
  mini.setAttribute('aria-expanded',String(!reducido));
  map.invalidateSize();colocaGiro();
 }
 mini.onclick=()=>compacto(!$('tripBox').classList.contains('proMini'));
 new MutationObserver(()=>{
  if($('tripBox').classList.contains('hidden')&&$('tripBox').classList.contains('proMini'))compacto(false);
 }).observe($('tripBox'),{attributes:true,attributeFilter:['class']});
 const temas=['Automático','Día','Noche'];
 let tema=0;
 try{tema=Math.max(0,temas.indexOf(localStorage.getItem('proTema')))}catch{}
 const oscuro=window.matchMedia('(prefers-color-scheme: dark)');
 function apariencia(){
  body.classList.toggle('proNoche',tema===2||(tema===0&&oscuro.matches));
 }
 oscuro.addEventListener?.('change',apariencia);
 apariencia();
 const nombresMapa={osm:'Calles · OSM',ign:'Montaña · IGN',pnoa:'Satélite',topo:'Outdoor','3d':'Relieve 3D'};
 for(const b of botonesMapa){
  b.textContent=nombresMapa[b.dataset.mapa]||b.textContent;
  if(b.dataset.mapa!=='3d')b.addEventListener('click',()=>abreMapas(false));
 }
 const salirMapa=crear('button',$('mapasPanel'),'','Elegir mapa　 ×');
 salirMapa.id='proCerrarMapa';
 salirMapa.onclick=()=>abreMapas(false);
 $('mapasPanel').prepend(salirMapa);
 function ajustes(){
  fila('Apariencia',temas[tema]+' · Toca para cambiar',()=>{
   tema=(tema+1)%temas.length;
   try{localStorage.setItem('proTema',temas[tema])}catch{}
   apariencia();render();
  });
  fila('Abiertas recientemente',ocultarRecientes()?'Ocultas · Mostrar en Mis rutas':'Visibles · Ocultar en Mis rutas',()=>{
   try{localStorage.setItem('tb-ocultar-recientes',ocultarRecientes()?'0':'1')}
   catch{notice('No se pudo guardar la preferencia.');return}
   render();
  });
  fila('Mapa base',$('basemap').selectedOptions[0]?.textContent,accion('mapasToggle'));
  fila('Orientación',cursoArriba?'Rumbo arriba':'Norte arriba',()=>{$('orient').click();render()});
  fila('Sonido',audioModo+' · Toca para cambiar',()=>{$('audioMode').click();render()});
  if(typeof ajustesDinamica==='function')ajustesDinamica(lista);
  fila('Rutas de fondo',otherTracksVisible?'Visibles':'Ocultas',()=>{$('eye').click();render()});
  // Solo la Pro: revisar los giros es trabajo de pruebas, no para todos (lo pidio el autor el 31 dic 2026).
  if(window.TrabakutikAndroid?.esAprendizajePrueba?.())fila('Avisos del recorrido',routePoints.length>1?'Revisar giros de ida y vuelta':'Elegir ruta para revisar los giros',()=>{
   if(routePoints.length<2){abrir(1,true);return}
   volver();abreGirosRuta(false);
  });
  if(botonAvisosActivo())fila('Avisos y aprendizaje','Marcas, simulación y diagnóstico',accion('avisosMarcados'));
  fila('Mapas sin conexión','Descargar o gestionar mapas',()=>{volver();abreDialogoMapa()});
  // La versión original queda oculta en la app. Conserva aquí los cinco toques del autor.
  const version=crear('p',lista,'',$('appVersion').textContent.replace('Trabakutik GPS','Trabakutik'));
  // Pulsacion larga: el informe de cierres de la app (antes se abria desde la barra de arriba, que ya no esta).
  let relojInforme=0,informeAbierto=false;
  version.onpointerdown=()=>{informeAbierto=false;relojInforme=setTimeout(()=>{informeAbierto=true;window.TrabakutikAndroid?.verInformeCierres?.()},700)};
  version.onpointerup=version.onpointerleave=version.onpointercancel=()=>clearTimeout(relojInforme);
  version.onclick=()=>{
   if(informeAbierto)return;
   const antes=botonAvisosActivo();
   $('appVersion').click();
   if(antes!==botonAvisosActivo())volver();
  };
 }
 function render(){
  peticion?.abort();peticion=null;lista.replaceChildren();
  const q=sinTildes(consulta.value.trim());
  if(vista===5)return portadilla();
  if(vista===4)return ajustes();
  if(vista===3)return misRutas(q);
  if(vista!==1)return;
  [...filtros.children].forEach((b,i)=>b.setAttribute('aria-pressed',String(i===0?filtro===0:i===1?!nivel&&filtro===-1:b.textContent===nivel)));
  if(filtro===0){
   crear('p',lista,'notaNivel',estadoCerca||(origen?'Ordenadas por distancia al recorrido.':'Buscando tu posición…'));
   if(!origen){
    if(estadoCerca)fila('Reintentar','',buscarCerca);
    return;
   }
  }
  const indices=[];
  tracks.forEach((t,i)=>{
   const nombre=resultadoRuta(t,q);
   if(!nombre||(nivel&&nivelRuta(datosDeRuta[t.href])!==nivel))return;
   const cerca=filtro===0?closestMeters(origen,t.points):0;
   indices.push({i,cerca,nombre});
  });
  indices.sort((a,b)=>a.cerca-b.cerca);
  lista.scrollTop=0;
  if(filtro===0&&indices.length){
   const proximas=indices.filter(r=>r.cerca<=nearbyPaso||dist(origen,tracks[r.i].points[0])<=nearbyRadius);
   if(proximas.length)indices.splice(0,indices.length,...proximas);
   else{
    crear('p',lista,'notaNivel','Sin coincidencias próximas. Estas son las más cercanas del catálogo.');
    indices.splice(10);
   }
  }
  for(const [tipo,titulo] of [['pie','Senderismo'],['bici','E-bike']]){
   const grupo=indices.filter(({i})=>coincideActividad(tracks[i],tipo));
   if(!grupo.length)continue;
   const cab=crear('div',lista,'proCab');
   crear('h3',cab,'',titulo+' · '+grupo.length);
   const tira=crear('div',lista,'proFotos');
   tira.setAttribute('aria-label',titulo);tira.setAttribute('role','group');
   grupo.forEach(({i,nombre,cerca})=>{
    catalogo(i,nombre);
    const tarjeta=lista.lastElementChild;
    if(filtro===0)crear('small',tarjeta.querySelector('span'),'nivelRuta',fmt(cerca)+' hasta el trazado');
    tira.append(tarjeta);
   });
  }
  if(indices.length)crear('p',lista,'notaNivel','Esfuerzo estimado por distancia y subida, sin valorar la dificultad técnica ni la asistencia eléctrica.');
  if(!indices.length)crear('p',lista,'sinRutas',rutasListas?'Sin rutas para esta búsqueda. Prueba otro filtro.':'Cargando rutas…');
  if(filtro!==0)pasanPor(consulta.value.trim(),new Set(indices.map(r=>r.i)));
 }
 // RUTAS QUE PASAN POR UN SITIO (17 dic 2026). Buscando «Mallabia» salian calles, poligonos y el consultorio de
 // CartoCiudad, y solo 1 ruta (la que lo lleva en el nombre); por alli pasan 6. El autor: «sale demasiada informacion
 // de Mallabia que no nos influye». El lugar ya no se lista: solo sirve para encontrar las rutas que pasan cerca.
 // Solo pueblos, municipios y toponimos (montes, barrios); calles, carreteras y servicios no cuentan.
 let turnoSitio=0,relojSitio=0;const sitios=new Map();
 const TIPOS_SITIO=/^(municipio|poblacion|toponimo)$/i;
 function pasanPor(texto,yaListadas){
  clearTimeout(relojSitio);const turno=++turnoSitio;
  const clave=sinTildes(texto);
  if(clave.length<3||!rutasListas)return;
  relojSitio=setTimeout(async()=>{
   const ctl=new AbortController(),plazo=setTimeout(()=>ctl.abort(),8000);
   try{
    let sitio=sitios.get(clave);
    if(sitio===undefined){
     const locales=destinosTrabakutik(texto);
     const lugar=(locales.length?locales:(await consultaCartoCiudad('candidates',{q:texto,limit:'7'},ctl.signal)||[])
      .filter(l=>l&&TIPOS_SITIO.test(String(l.type||''))))[0];
     let punto=lugar&&puntoCartoCiudad(lugar);
     if(lugar&&!punto)punto=puntoCartoCiudad(await consultaCartoCiudad('find',{id:lugar.id,q:lugar.address,type:lugar.type},ctl.signal)||{});
     sitio=punto?{nombre:String(lugar.address).split(',')[0].trim(),punto,radio:/toponimo/i.test(String(lugar.type))?300:600}:null;
     sitios.set(clave,sitio);
    }
    if(turno!==turnoSitio||vista!==1||!sitio)return;
    const cerca=tracks.map((t,i)=>({i,m:closestMeters(sitio.punto,t.points)}))
     .filter(r=>r.m<=sitio.radio&&!yaListadas.has(r.i)&&(!nivel||nivelRuta(datosDeRuta[tracks[r.i].href])===nivel))
     .sort((a,b)=>a.m-b.m);
    if(!cerca.length)return;
    lista.querySelector('.sinRutas')?.remove();
    const cab=crear('div',lista,'proCab');
    crear('h3',cab,'','Pasan por '+sitio.nombre+' · '+cerca.length);
    const ver=crear('button',cab,'verSitio','Ver en el mapa');ver.type='button';
    ver.onclick=()=>{volver();pin?.remove();map.setView(sitio.punto,14);
     const t=document.createElement('span');t.textContent=sitio.nombre;
     pin=L.marker(sitio.punto).addTo(map).bindPopup(t).openPopup();pin.on('popupclose',()=>pin.remove())};
    const tira=crear('div',lista,'proFotos');tira.setAttribute('role','group');tira.setAttribute('aria-label','Pasan por '+sitio.nombre);
    for(const {i} of cerca){catalogo(i);tira.append(lista.lastElementChild)}
    const nota=[...lista.querySelectorAll(':scope>p.notaNivel')].find(p=>p.textContent.startsWith('Esfuerzo estimado'));if(nota)lista.append(nota);
   }catch{}
   finally{clearTimeout(plazo)}
  },450);
 }
 [...filtros.children].forEach((b,i)=>b.onclick=()=>{
  if(i===1){
   turnoCerca++;nivel='';filtro=-1;origen=null;estadoCerca='';consulta.value='';render();return;
  }
  if(i){nivel=nivel===b.textContent?'':b.textContent;render();return}
  filtro=filtro===i?-1:i;
  if(filtro===0)return buscarCerca();
  turnoCerca++;render();
 });
 function buscarCerca(){
  const turno=++turnoCerca;
  origen=null;estadoCerca='';render();
  posicionParaRutas((p,mensaje)=>{
   if(turno!==turnoCerca||vista!==1||filtro!==0)return;
   origen=p;estadoCerca=mensaje;render();
  });
 }
 consulta.oninput=render;consulta.onfocus=()=>{if(vista===1)alto(true)};
 $('tbCampo').onsubmit=e=>{e.preventDefault();consulta.blur()};
 body.classList.add('tbApp');activo(0);
 if(!routePoints.length)$('distance').textContent='';
 map.on('modoCreadorCambiado',()=>activo(mode==='create'?2:0));
 new ResizeObserver(()=>{app.style.setProperty('--tbFoot',nav.offsetHeight+'px');map.invalidateSize()}).observe(nav);
 new MutationObserver(()=>{if(!panel.hidden&&(recording||guiaIniciada()))cerrar()}).observe(body,{attributes:true,attributeFilter:['class']});
 window.refrescaCatalogo=()=>{if([1,3,5].includes(vista))render()};
 if((!location.search||location.search.startsWith('?appversion='))&&!location.hash&&!recording&&!guiaIniciada()&&!routePoints.length&&mode!=='create')abrir(5);
 new MutationObserver(()=>{if(vista===5&&routePoints.length)cerrar()}).observe($('clearActiveRoute'),{attributes:true,attributeFilter:['class']});
})();
