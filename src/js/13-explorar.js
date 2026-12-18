
// Vista de consulta independiente: no cambia el zoom ni la orientación de la guía.
(()=>{
 const dialogo=$('explora'), ficha=$('exDetalle'), foto=$('exFoto'), rango=$('exKm');
 const aviso=t=>$('exAviso').textContent=t;
 const km=m=>(m/1000).toFixed(2).replace('.',',')+' km';
 const metros=h=>Number.isFinite(h)?Math.round(h)+' m':'—';
 let mapa,perfil,actual,seleccion,marcas,imagen,db,observador;
 function almacen(){
  if(!db)db=new Promise((res,rej)=>{
   const r=indexedDB.open('trabakutik-fotos',1);
   r.onupgradeneeded=()=>r.result.createObjectStore('fotos',{keyPath:'id',autoIncrement:true}).createIndex('ruta','ruta');
   r.onsuccess=()=>res(r.result);
   r.onerror=()=>rej(r.error);
  });
  return db;
 }
 async function fotos(operacion){
  const base=await almacen();
  return new Promise((res,rej)=>{
   const tx=base.transaction('fotos','readwrite'),r=operacion(tx.objectStore('fotos'));
   tx.oncomplete=()=>res(r.result);
   tx.onabort=()=>rej(tx.error);
  });
 }
 function datos(pts){
  const d=[0],h=[];
  let sube=0,baja=0,ref=null,min=Infinity,max=-Infinity;
  pts.forEach((p,i)=>{
   if(i){
    const tramo=dist(pts[i-1],p);
    d.push(d[i-1]+tramo);
   }
   const z=Number.isFinite(p[2])?p[2]:null;
   h.push(z);
   if(z===null){ref=null;return}
   min=Math.min(min,z);max=Math.max(max,z);
   if(ref===null)ref=z;
   if(Math.abs(z-ref)>=5){sube+=Math.max(0,z-ref);baja+=Math.max(0,ref-z);ref=z}
  });
  const total=d[d.length-1],completo=!h.includes(null);
  return {pts,d,h,min,max,total,sube,baja,completo};
 }
 function resumen(){
  const {total,sube,baja,min,max,completo}=perfil;
  const minPie=Math.ceil(total/5000*60+sube/10);
  const duracion=Math.floor(minPie/60)+' h '+String(minPie%60).padStart(2,'0')+' min';
  const distancia=profileDistanceText(total,false);
  const distinta=distancia!==km(total);
  $('exDatos').innerHTML=[[distancia,distinta?'Dist. catálogo':'Distancia'],[completo?duracion:'—','A pie · est.'],[completo?metros(sube):'—','Subida est.'],[completo?metros(baja):'—','Bajada est.']].map(([n,t])=>'<div><b>'+n+'</b><small>'+t+'</small></div>').join('');
  const esfuerzo=nivelRuta(datosDeRuta[tracks[chosen]?.href])||esfuerzoAndando(total,sube).replace('Media','Medio');
  $('exResumen').textContent=completo?'Altitud '+metros(min)+' – '+metros(max)+' · Esfuerzo estimado: '+esfuerzo+'.':'Alturas incompletas.';
  if(distinta)$('exResumen').textContent='Distancia medida en el trazado: '+km(total)+'. '+$('exResumen').textContent;
  $('exTipos').textContent='';$('exClasifica').hidden=false;
  $('exPerfil').hidden=!Number.isFinite(min);
  rango.max=perfil.pts.length-1;
 }
 // Muestras equidistantes, sin enviar la posición a ningún servicio.
 $('exClasifica').onclick=async()=>{
  const origen=perfil,el=$('exTipos');
  $('exClasifica').hidden=true;el.textContent='Consultando caminos de la zona…';
  const red=await cargaCaminosOsm();
  if(perfil!==origen)return;
  if(!red){el.textContent='Cartografía de caminos no disponible.';$('exClasifica').hidden=false;return}
  const {pts,d,total}=origen,n=Math.min(500,Math.ceil(total/30));
  const nombres=['Sendero','Pista','Calle','Carretera','Bidegorri','Nacional','Privado','Sin clasificar'];
  const colores=['#548d19','#e4ab0c','#557eba','#854c93','#128e85','#b94341','#69401d','#b6c0c6'];
  const cuenta=nombres.map(()=>0);
  let i=1;
  for(let k=0;k<n;k++){
   const x=(k+.5)*total/n;
   while(d[i]<x)i++;
   const f=(x-d[i-1])/(d[i]-d[i-1]),q=[0,1].map(j=>pts[i-1][j]+f*(pts[i][j]-pts[i-1][j]));
   const a=enganchaOsm(red,q[0],q[1]);
   const clase=a&&dist(q,a.p)<=15?red.clase[a.tr]:7;
   cuenta[clase<7?clase:7]++;
   if(k%30===29){await new Promise(r=>setTimeout(r,0));if(perfil!==origen)return}
  }
  el.textContent='Tipo de camino · estimación OSM';
  const barra=document.createElement('div');
  barra.style.cssText='display:flex;height:10px;border-radius:6px;overflow:hidden;margin:5px 0';
  el.append(barra);
  cuenta.forEach((v,j)=>{
   if(!v)return;
   const tramo=document.createElement('span');
   tramo.style.flex=v;tramo.style.background=colores[j];barra.append(tramo);
   const etiqueta=document.createElement('span');
   etiqueta.style.cssText='display:inline-block;margin:0 10px 6px 0;padding-left:4px;border-left:5px solid '+colores[j];
   etiqueta.textContent=nombres[j]+' '+Math.round(v*100/n)+' %';el.append(etiqueta);
  });
 };
 function grafica(){
  const {total,d,h,min,max}=perfil,c=$('exPerfil').getContext('2d');
  const x=i=>12+696*d[i]/total,y=z=>182-151*(z-min)/Math.max(1,max-min);
  c.clearRect(0,0,720,230);
  c.fillStyle='#455865';c.font='22px system-ui';c.fillText('0 km',10,222);c.fillText(km(total),580,222);
  if(!Number.isFinite(min))return;
  const grad=c.createLinearGradient(0,24,0,184);grad.addColorStop(0,'#8b81ff');grad.addColorStop(1,'#edeaff');
  c.fillStyle=grad;c.lineWidth=4;c.strokeStyle='#4839d0';
  let inicio=null;
  h.forEach((z,i)=>{
   if(z===null)return;
   if(inicio===null){inicio=i;c.beginPath();c.moveTo(x(i),y(z))}
   else c.lineTo(x(i),y(z));
   if(h[i+1]==null){c.stroke();c.lineTo(x(i),185);c.lineTo(x(inicio),185);c.closePath();c.fill();inicio=null}
  });
  c.strokeStyle='#102330';c.beginPath();c.moveTo(x(actual),10);c.lineTo(x(actual),185);c.stroke();
 }
 function enfoca(i,mover=true){
  actual=i;rango.value=i;
  const {pts,d,h}=perfil;
  $('exLectura').textContent=km(d[i])+' · '+metros(h[i]);
  seleccion.setLatLng(pts[i]);
  if(mover)mapa.panInside(pts[i],{padding:[50,50],animate:false});
  grafica();
 }
 function cercano(p){
  let mejor=Infinity,j=0;
  perfil.pts.forEach((q,i)=>{const m=dist(p,q);if(m<mejor){mejor=m;j=i}});
  return j;
 }
 const album=$('exAlbum'),publica=$('exPublica');
 let listaFotos=[],indice=0;
 function actualizarLista(locales){
  listaFotos=locales.concat(perfil.web);
 }
 function mostrarPagina(n){
  indice=n;
  const f=listaFotos[n];
  $('exAnterior').disabled=n===0;
  $('exSiguiente').disabled=n>=listaFotos.length-1;
  $('exQuitar').hidden=!f?.id;
  publica.hidden=!f;
  $('exNumero').textContent=f?(n+1)+' de '+listaFotos.length+(f.id?' · Mi foto':' · '+f.origen):'Sin fotos';
  $('exError').textContent=f?'Cargando foto…':'Esta ruta aún no tiene fotos. Vuelve al mapa y pulsa + Añadir foto.';
  if(!f)return;
  publica.onload=()=>{$('exError').textContent=f.p?'Mi foto · '+km(perfil.d[cercano(f.p)]):''};
  publica.onerror=()=>{publica.hidden=true;$('exError').textContent='No se pudo cargar la foto. Comprueba la conexión o prueba otra.'};
  publica.removeAttribute('src');
  publica.src=f.src;
  if(f.p)mapa.panTo(f.p);
 }
 $('exGaleria').onclick=()=>{
  ampliar(false);album.hidden=false;mostrarPagina(0);
 };
 $('exAnterior').onclick=()=>mostrarPagina(indice-1);
 $('exSiguiente').onclick=()=>mostrarPagina(indice+1);
 $('exCerrarAlbum').onclick=()=>ampliar(false);
 $('exQuitar').onclick=()=>{imagen=listaFotos[indice];$('exBorrar').click()};
 function ampliar(si,grande=false){
  dialogo.querySelector('.hoja').classList.toggle('amplia',si&&grande);
  album.hidden=true;publica.onload=publica.onerror=null;publica.removeAttribute('src');
  foto.hidden=true;ficha.hidden=!si;
  $('exTira').setAttribute('aria-expanded',String(si));
  $('exTira').textContent='Detalles de la ruta '+(si?'⌄':'⌃');
  dialogo.querySelector('.hoja').scrollTop=0;
  aviso(si?'Toca el recorrido o desliza el dedo por el perfil.':'');
 }
 function verFoto(f){
  imagen=f;
  const i=cercano(f.p);
  ampliar(false);foto.hidden=false;
  foto.querySelector('img').src=f.src;
  foto.querySelector('p').textContent=km(perfil.d[i])+' · '+metros(perfil.h[i]);
  enfoca(i);mapa.panTo(f.p);
 }
 async function dibujaFotos(){
  const origen=perfil;
  try{
   const lista=await fotos(s=>s.index('ruta').getAll(origen.id));
   if(perfil!==origen)return;
   actualizarLista(lista);
   if(!album.hidden&&lista.length)mostrarPagina(0);
   marcas.clearLayers();
   for(const f of lista){
    const img=document.createElement('img');img.src=f.src;img.alt='Foto de la ruta';
    const icon=L.divIcon({className:'fotoRuta',iconSize:[44,44],html:img});
    L.marker(f.p,{icon,title:'Ver foto'}).addTo(marcas).on('click',()=>verFoto(f));
   }
  }catch{aviso('No se pudieron leer las fotos locales.')}
 }
 $('exAdd').onclick=()=>{
  if(ficha.hidden){ampliar(true);enfoca(actual)}
  aviso('La foto se guardará en el punto naranja ('+km(perfil.d[actual])+'). Para cambiarlo, toca la ruta.');
  $('exFile').click();
 };
 $('exFile').onchange=async e=>{
  const file=e.target.files[0],origen=perfil,p=perfil.pts[actual].slice(0,2);
  e.target.value='';if(!file)return;
  try{
   const img=new Image(),url=URL.createObjectURL(file);
   try{img.src=url;await img.decode()}finally{URL.revokeObjectURL(url)}
   const c=document.createElement('canvas'),escala=Math.min(1,1280/Math.max(img.width,img.height));
   c.width=Math.max(1,Math.round(img.width*escala));c.height=Math.max(1,Math.round(img.height*escala));
   c.getContext('2d').drawImage(img,0,0,c.width,c.height);
   const f={ruta:origen.id,p,src:c.toDataURL('image/jpeg',.83)};
   f.id=await fotos(s=>s.add(f));
   if(origen!==perfil)return;
   await dibujaFotos();verFoto(f);
  }catch{aviso('No se pudo guardar la foto. Comprueba el formato y el espacio disponible.')}
 };
 $('exBorrar').onclick=async()=>{
  if(!imagen?.id||!confirm('¿Eliminar esta foto de la ruta?'))return;
  try{await fotos(s=>s.delete(imagen.id));ampliar(false);dibujaFotos()}catch{aviso('No se pudo eliminar la foto.')}
 };
 $('exCerrarFoto').onclick=()=>ampliar(false);

 rango.oninput=()=>enfoca(+rango.value);
 function desliza(e){
  const r=e.target.getBoundingClientRect(),m=(e.clientX-r.left)/r.width*perfil.total;
  let i=perfil.d.findIndex(x=>x>=m);
  enfoca(i<0?perfil.d.length-1:i);
 }
 $('exPerfil').onpointerdown=e=>{e.target.setPointerCapture(e.pointerId);desliza(e)};
 $('exPerfil').onpointermove=e=>{if(e.target.hasPointerCapture(e.pointerId))desliza(e)};
 let y0,arrastre=false;
 $('exTira').onpointerdown=e=>{y0=e.clientY;arrastre=false;e.target.setPointerCapture(e.pointerId)};
 $('exTira').onpointerup=e=>{if(Math.abs(e.clientY-y0)>15){arrastre=true;const subir=e.clientY<y0;
  ampliar(subir||dialogo.querySelector('.hoja').classList.contains('amplia'),subir&&!ficha.hidden)}};
 $('exTira').onclick=e=>{if(!arrastre||!e.detail)ampliar(ficha.hidden)};
 function cerrar(){
  if(!dialogo.open)return;
  ampliar(false);listaFotos=[];dialogo.close();observador.disconnect();mapa.remove();mapa=null;perfil=null;imagen=null;
  foto.querySelector('img').removeAttribute('src');
 }
 $('exVolver').onclick=cerrar;
 window.volverExplorar=()=>{
  if(window.cierraMenuTrabakutik?.())return true;
  if(!$('girosDialogo').classList.contains('hidden')){$('girosCerrar').click();return true}
  if(!$('avisosDialogo').classList.contains('hidden')){$('avisosCerrar').click();return true}
  if(visorActivo()){$('visorLista').click();return true}
  if(dialogo.open){
   if(!album.hidden||!foto.hidden||!ficha.hidden)ampliar(false);else cerrar();
   return true;
  }
  if(mode==='create'&&!document.querySelector('dialog[open]')){$('modeNav').click();return true}
  return false;
 };
 dialogo.oncancel=e=>{e.preventDefault();cerrar()};
 $('exEdit').onclick=()=>{cerrar();$('crearDesdeRuta').click()};
 $('exStart').onclick=()=>{cerrar();if(!recording&&!guiaIniciada()&&!$('recordStart').disabled)$('recordStart').click()};
 $('fotosRuta').onclick=()=>{
  $('explorarRuta').click();
  if(dialogo.open)$('exGaleria').click();
 };
 $('explorarRuta').onclick=()=>{
  const pts=navigationProfilePoints().filter(puntoValido);
  if(pts.length<2)return;
  perfil=datos(pts);
  if(!Number.isFinite(perfil.total)||perfil.total<=0){notice('No hay distancia suficiente para explorar esta ruta.');return}
  const nombre=$('mapTitle').textContent;
  perfil.id=tracks[chosen]?.href||activeSavedId||nombre+'|'+pts[0].slice(0,2).join(',');
  const oficial=tracks[chosen]?.href||$('mapTitle').dataset.href;
  const enlaceFotos=oficial||galeriaPorTrazado(pts,tracks,galeriasTrabakutik,dist)||galeriaAstarloko(nombre);
  perfil.web=(galeriasTrabakutik[enlaceFotos]||[]).map(path=>({src:fuenteGaleria(path),origen:enlaceFotos==='astarlokoatxa.html'?'Astarloko Atxa':'Trabakutik'}));
  actualizarLista([]);
  $('exNombre').textContent=nombre;
  $('exEdit').hidden=recording||guiaIniciada()||anclasGps.length>0;
  $('exStart').hidden=recording||guiaIniciada()||!$('recordStart').getClientRects().length;
  ampliar(false);resumen();dialogo.showModal();
  mapa=L.map('exMapa',{zoomControl:false,attributionControl:true});
  const capas={};
  for(const [id,titulo] of [['ign','Topográfico IGN'],['topo','Outdoor'],['pnoa','Satélite'],['osm','Calles']]){
   const base=baseMaps[id];
   const capa=L.tileLayer(base._url,{...base.options});
   // Mantener la lectura de teselas guardadas por Aprendizaje.
   capa.createTile=base.createTile;
   capas[titulo]=capa;
  }
  capas['Outdoor'].addTo(mapa);
  const capasUI=L.control.layers(capas,{}, {position:'topleft'}).addTo(mapa);
  const control=capasUI.getContainer().querySelector('.leaflet-control-layers-toggle');
  control.textContent='Capas';control.title='Cambiar mapa';control.setAttribute('aria-label',control.title);
  const norte=L.control({position:'topright'});
  norte.onAdd=()=>{
   const rosa=L.DomUtil.create('div');
   rosa.title='Norte arriba';
   rosa.innerHTML=document.querySelector('#orient svg')?.outerHTML||'N';
   rosa.querySelector('g')?.removeAttribute('transform');
   rosa.querySelector('[id]')?.removeAttribute('id');
   rosa.style.cssText='background:#0b1c2b;color:white;border-radius:50%;padding:4px;width:42px;height:42px;box-sizing:border-box';
   return rosa;
  };
  norte.addTo(mapa);
  L.control.scale({imperial:false}).addTo(mapa);
  L.control.zoom({position:'topright'}).addTo(mapa);
  const linea=L.polyline(pts,{weight:9,color:'white',interactive:false}).addTo(mapa);
  L.polyline(pts,{weight:5,color:'#0062db',interactive:false}).addTo(mapa);
  for(const [i,t] of [[0,'A'],[pts.length-1,'B']]){
   const icon=L.divIcon({className:'exPin '+(i?'fin':''),html:t,iconSize:[26,26],iconAnchor:[i?0:26,13]});
   L.marker(pts[i],{icon,interactive:false}).addTo(mapa);
  }
  for(let k=1;k<7;k++){
   const i=perfil.d.findIndex(x=>x>=perfil.total*k/7);
   const p=mapa.project(pts[i-1],16),q=mapa.project(pts[i],16);
   const a=Math.atan2(q.y-p.y,q.x-p.x);
   const icon=L.divIcon({className:'',iconSize:[16,16],html:'<div style="transform:rotate('+a+'rad);font:bold 20px/14px system-ui;color:white;text-shadow:0 0 3px #0051bd">❯</div>'});
   const f=(perfil.total*k/7-perfil.d[i-1])/(perfil.d[i]-perfil.d[i-1]);
   L.marker(mapa.unproject(p.add(q.subtract(p).multiplyBy(f)),16),{icon,interactive:false}).addTo(mapa);
  }
  marcas=L.layerGroup().addTo(mapa);
  seleccion=L.circleMarker(pts[0],{radius:6,color:'#282539',fillColor:'#ff9058',fillOpacity:1,interactive:false}).addTo(mapa);
  const centrar=()=>mapa.fitBounds(linea.getBounds(),{padding:[48,45],maxZoom:17,animate:false});
  const mando=L.control({position:'topright'});
  mando.onAdd=()=>{
   const b=L.DomUtil.create('button');b.textContent='⌖';b.title='Centrar ruta';b.onclick=centrar;
   L.DomEvent.disableClickPropagation(b);return b;
  };
  mando.addTo(mapa);
  mapa.on('click',e=>{ampliar(true);enfoca(cercano([e.latlng.lat,e.latlng.lng]))});
  observador=new ResizeObserver(()=>{if(mapa){mapa.invalidateSize({pan:false});if(ficha.hidden&&foto.hidden)centrar();else mapa.panInside(perfil.pts[actual],{padding:[35,35],animate:false})}});
  observador.observe($('exMapa'));
  centrar();enfoca(0,false);dibujaFotos();
 };
})();
