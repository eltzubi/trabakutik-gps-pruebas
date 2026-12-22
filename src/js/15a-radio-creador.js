// Referencias del editor. Proyección local en metros, como en closestMeters.
// Conserva también un segmento que cruce el círculo con ambos extremos fuera.
// La red del planificador, el borrador y los ficheros originales no se recortan.
const radioCreadorMetros=5000;
function recortaFondoCreador(puntos,centro){
 const salida=[],r=radioCreadorMetros,sy=111195,sx=sy*Math.cos(centro.lat*Math.PI/180);
 let tramo=null;
 for(let i=1;i<puntos.length;i++){
  const a=puntos[i-1],b=puntos[i];
  if(!a||!b){tramo=null;continue}
  const x=(a[1]-centro.lng)*sx,y=(a[0]-centro.lat)*sy;
  const dx=(b[1]-a[1])*sx,dy=(b[0]-a[0])*sy,longitud2=dx*dx+dy*dy;
  if(!Number.isFinite(x+y+longitud2)){tramo=null;continue}
  if(!longitud2)continue;
  const fueraA=x*x+y*y>r*r,fueraB=(x+dx)**2+(y+dy)**2>r*r;
  let desde=0,hasta=1;
  if(fueraA||fueraB){
   // Intersección de la recta a + t(b-a) con el círculo.
   const proyeccion=-(x*dx+y*dy);
   const discriminante=r*r*longitud2-(x*dy-y*dx)**2;
   if(discriminante<=0){tramo=null;continue}
   const margen=Math.sqrt(discriminante);
   desde=Math.max(0,(proyeccion-margen)/longitud2);
   hasta=Math.min(1,(proyeccion+margen)/longitud2);
   if(desde>=hasta){tramo=null;continue}
  }
  const interpolar=t=>[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])];
  if(!tramo){tramo=[desde?interpolar(desde):a];salida.push(tramo)}
  tramo.push(hasta===1?b:interpolar(hasta));
  if(fueraB)tramo=null;
 }
 return salida;
}
if(typeof module==='object'&&module.exports)module.exports={recortaFondoCreador};

// En el editor se agrupan las líneas por actividad y se redibujan al soltar
// el mapa. No se piden posiciones GPS ni se modifica el estado de Navegar.
if(typeof map!=='undefined'){
 const referenciasCreador=L.layerGroup();
 let editando=false;
 function pintaCatalogoCreador(){
  referenciasCreador.clearLayers();
  if(!editando||!fondoCreadorVisible){referenciasCreador.remove();return}
  const centro=map.getCenter(),grupos=new Map();
  for(const ruta of tracks){
   const partes=recortaFondoCreador(ruta.points,centro);
   if(!partes.length)continue;
   const tipo=actividadVisible(ruta);
   if(!grupos.has(tipo))grupos.set(tipo,{ruta,lineas:[]});
   for(const parte of partes)grupos.get(tipo).lineas.push(parte);
  }
  for(const {ruta,lineas} of grupos.values()){
   // Un 30 % mas transparente que en Navegar, para que destaque el trazado que se crea.
   const trazo=trazoRutaDeFondo(ruta,lineas);
   trazo.eachLayer(l=>l.setStyle({opacity:.7}));
   trazo.addTo(referenciasCreador);
  }
  referenciasCreador.addTo(map);
 }
 map.on('moveend fondoCambiado rutasDeFondoCambiadas',pintaCatalogoCreador);
 map.on('modoCreadorCambiado',()=>{
  if(editando===esEditorConRadio())return;
  editando=esEditorConRadio();
  fondoCreadorVisible=false;
  pintaBotonFondo();
  refreshRouteLayers();
 });
}
