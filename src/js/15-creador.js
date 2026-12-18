
// Presentación del creador. La lista de marcas grises solo representa los
// puntos que aún no ha confirmado el planificador.
(()=>{
 const cab=$('creaCab'),dock=$('creadorDock'),estado=$('plannerStatus');
 if(!cab||!dock||!estado)return;
 dock.insertBefore(estado,$('creadorModo'));
 const perfiles=Array.from(cab.querySelectorAll('[data-perfil]'));
 const pendientes=L.layerGroup();
 // MAS MAPA AL CREAR: el tipo (A pie, BTT, E-bike) se queda plegado en un boton; abierto al empezar.
 let tipoAbierto=false;
 const icono=path=>'<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg>';
 $('creaDeshacer').innerHTML=icono('M9 5 3 11l6 6M3 11h11a6 6 0 0 1 6 6v2');
 $('creaRehacer').innerHTML=icono('m15 5 6 6-6 6m6-6H10a6 6 0 0 0-6 6v2');
 $('modoManual').innerHTML=icono('M7 6H5a2 2 0 1 1 2-2v2h9a3 3 0 0 1 0 6H8a3 3 0 0 0 0 6h9m0 0a2 2 0 1 1 4 0 2 2 0 1 1-4 0')+'Puntos';
 $('creaGuardar').innerHTML=icono('M5 4h14v17l-7-5-7 5z')+'Guardar';
 function pinta(){
  pendientes.clearLayers();
  if(mode!=='create'){pendientes.remove();return}
  const n=anclasGps.length,otros=puntoEnCurso?[puntoEnCurso,...colaCreador]:[];
  if(otros.length){
   pendientes.addTo(map);
   otros.forEach((p,i)=>L.marker(p,{interactive:false,keyboard:false,icon:L.divIcon({
    className:'puntoEspera',html:letraPunto(n+i),iconSize:[26,26],iconAnchor:[13,13]
   })}).addTo(pendientes));
  }
  const bici=enBici();
  const sinAlturas=estado.textContent==='Faltan alturas en este tramo.';
  $('pasoCrea').classList.toggle('enCola',otros.length>0||sinAlturas);
  cab.dataset.bici=String(bici);
  cab.classList.toggle('tipo-abierto',n===0||tipoAbierto);
  dock.dataset.listo=String(n>=2&&!otros.length&&!sinAlturas);
  dock.dataset.bici=String(bici);
  for(const b of perfiles)b.setAttribute('aria-pressed',String(b.dataset.perfil===actividadCreador));
  $('letraCrea').textContent=n>=2&&!otros.length?'＋':letraPunto(n);
  $('guiaCrea').textContent=otros.length?'Calculando hasta '+letraPunto(n):n===0?'Marca el inicio':n===1?'Marca el siguiente punto':'Añade puntos o guarda la ruta';
  $('detalleCrea').textContent=otros.length?'Puedes seguir marcando puntos':n>0?'Arrastra una letra para moverla':bici?'Toca una pista · Requiere conexión':'Toca un camino en el mapa';
  $('cuentaCrea').textContent=otros.length?otros.length+' en cola':n?n+(n===1?' punto':' puntos'):'';
  $('cuentaCrea').disabled=n<2||!!otros.length;
  $('creaAnadirRuta').disabled=calculandoMapaGps;
  $('modoDosPuntos').disabled=calculandoMapaGps;
  $('creaMas').disabled=n===0||calculandoMapaGps;
  if($('creaMas').disabled)cierraMenuCrea();
 }
 window.pintaCreador=pinta;
 for(const b of perfiles)b.onclick=()=>{
  const tipo=b.dataset.perfil;
  if(tipo===actividadCreador){tipoAbierto=!tipoAbierto;pinta();return}
  if(calculandoMapaGps||altControl){notice('Termina o cancela el cálculo para cambiar de actividad.');return}
  if(anclasGps.length>1){
   if(!confirm('¿Empezar otra ruta con esta actividad? Se quitará el trazado del borrador. Las rutas guardadas se conservan.'))return;
   clearDraft();
  }
  cancelaAlternativas();cierraMenuCrea();
  rehacerPila=[];firmaTrasDeshacer=null;tramoSinCamino=null;unirPendiente=null;
  sincronizaCrea();
  actividadCreador=tipo;tipoAbierto=false;estadoMapaGps('');pinta();
 };
 $('cuentaCrea').onclick=()=>{
  if(!drawLayer)return;
  dimensionaMapa();
  const tam=map.getSize(),m=$('map'),x=Math.max(0,(tam.x-m.clientWidth)/2),y=Math.max(0,(tam.y-m.clientHeight)/2);
  const techo=cab.offsetTop+cab.offsetHeight,suelo=m.clientHeight-dock.offsetTop;
  map.fitBounds(drawLayer.getBounds(),{maxZoom:18,animate:false,paddingTopLeft:[x+23,y+techo+24],
   paddingBottomRight:[x+70,y+Math.min(suelo+24,Math.max(20,m.clientHeight-techo-92))]});
 };
 if($('creaVerTodo'))$('creaVerTodo').addEventListener('click',()=>{cierraMenuCrea();$('cuentaCrea').click()});
 map.on('modoCreadorCambiado',()=>{cierraMenuCrea();pinta()});
 new MutationObserver(pinta).observe(estado,{childList:true});
 new MutationObserver(pinta).observe($('saveCreated'),{attributes:true,attributeFilter:['disabled']});
 new MutationObserver(pinta).observe($('undo'),{attributes:true,attributeFilter:['disabled']});
 document.addEventListener('pointerdown',e=>{if(!e.target.closest('.crea-mandos'))cierraMenuCrea()});
})();
