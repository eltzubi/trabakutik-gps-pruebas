// T07. La voz y el cálculo pertenecen al servicio. La pantalla solo muestra las propuestas temporales.
const capasDinamicas=[];
let ultimaDinamica='',venceDinamica=0;
function regresoAutomatico(){return typeof window.TrabakutikMapa?.desvio==='function'}
function borraDinamica(){
 clearTimeout(venceDinamica);
 while(capasDinamicas.length)map.removeLayer(capasDinamicas.pop());
 ultimaDinamica='';
}
function muestraDinamica(fuera){
 if(!fuera||!regresoAutomatico()){if(ultimaDinamica)borraDinamica();return ''}
 try{
  const crudo=window.TrabakutikMapa.desvio(),r=JSON.parse(crudo);
  if(!r.caminos?.length){borraDinamica();return 'Fuera de ruta · '+(r.texto||'Sin enlace confirmado')}
  if(crudo!==ultimaDinamica){
   borraDinamica();
   r.caminos.forEach((pts,i)=>{
    const linea=L.polyline(pts,{color:i?'#7546ad':'#e66706',weight:5,dashArray:'10 8',opacity:.93,interactive:false}).addTo(map);
    capasDinamicas.push(linea);
   });
   ultimaDinamica=crudo;
   venceDinamica=setTimeout(borraDinamica,8500);
  }
  return 'Fuera de ruta · '+r.texto;
 }catch(e){borraDinamica();return ''}
}
function ajustesDinamica(cont){
 if(!regresoAutomatico())return;
 const bloque=document.createElement('div'),titulo=document.createElement('strong'),nota=document.createElement('p');
 bloque.id='dinamicaPro';
 titulo.textContent='Navegación automática';
 bloque.style.cssText='border:1px solid var(--line,#e0e6ea);padding:12px;margin:8px 0;border-radius:16px;background:var(--card,#fff);color:var(--ink,#102031);font-size:15px';
 nota.style.cssText='font-size:14px;line-height:1.4;margin:6px 0 0';
 nota.textContent='Sin ruta, el GPS muestra dónde vas. Si te desvías de una ruta, las líneas discontinuas indican posibles regresos. Con dudas sobre la salida, se omite el giro. Mapa local de Euskadi.';
 bloque.append(titulo,nota);cont.appendChild(bloque);
}

// Sin GPX, un solo proveedor de posición. El servicio toma el relevo al grabar.
// Solo se presenta un nombre confirmado. Nunca se mueve el GPS a la línea del camino.
function caminoActual(pos){
 const motor=window.TrabakutikMapa;
 if(!motor?.viaLibre||simulandoNativo)return '';
 try{
  if(!fuenteNativa){
   const c=pos.coords;
   motor.posicionLibre(c.latitude,c.longitude,c.accuracy,Number.isFinite(c.speed)?c.speed:velocidadSuave,
    Number.isFinite(pos.timestamp)?Date.now()-pos.timestamp:0);
  }
  return motor.viaLibre()||'Posición GPS';
 }catch(e){return ''}
}
function ubicacionAutomatica(){
 const motor=window.TrabakutikMapa;
 if(!motor?.permisoLibre||gpsApagadoPorTi||recording||navegaNativo||fuenteNativa||simulandoNativo)return;
 if(document.hidden){
  if(vigilanciaLibre&&watch!==null){navigator.geolocation.clearWatch(watch);watch=null;motor.finLibre?.()}
  vigilanciaLibre=false;
  return;
 }
 if(mode!=='nav'||routePoints.length>1||watch!==null||Date.now()<apagadoHasta||!motor.permisoLibre())return;
 // Si ya graba el teléfono, dejar que llegue su posición sin crear un segundo reloj.
 try{if(JSON.parse(window.TrabakutikAndroid?.getPosition?.()||'{}').active)return}catch(e){return}
 startGPS();
 vigilanciaLibre=watch!==null;
}
let vigilanciaLibre=false;
if(typeof window!=='undefined'&&window.TrabakutikMapa?.permisoLibre){
 document.addEventListener('visibilitychange',ubicacionAutomatica);
 setTimeout(ubicacionAutomatica,500);
 setInterval(ubicacionAutomatica,5000);
}
