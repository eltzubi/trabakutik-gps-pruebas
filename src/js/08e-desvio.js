// T07. La voz y el cálculo pertenecen al servicio. La pantalla solo muestra las propuestas temporales.
const capasDinamicas=[];
let ultimaDinamica='',venceDinamica=0;
function perfilDinamico(){
 try{return window.TrabakutikMapa?.perfilDesvio?.()||0}catch(e){return 0}
}
function borraDinamica(){
 clearTimeout(venceDinamica);
 while(capasDinamicas.length)map.removeLayer(capasDinamicas.pop());
 ultimaDinamica='';
}
function muestraDinamica(fuera){
 if(!fuera||!perfilDinamico()){if(ultimaDinamica)borraDinamica();return ''}
 try{
  const crudo=window.TrabakutikMapa.desvio(),r=JSON.parse(crudo);
  if(!r.caminos?.length){borraDinamica();return 'Fuera de ruta · sin enlace confirmado'}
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
 if(!window.TrabakutikMapa?.ponPerfilDesvio)return;
  const bloque=document.createElement('div'),titulo=document.createElement('strong'),fila=document.createElement('div'),nota=document.createElement('p');
  titulo.id='tituloDinamica';titulo.textContent='Navegación fuera de ruta · en pruebas';
  fila.setAttribute('role','group');fila.setAttribute('aria-labelledby',titulo.id);
  bloque.id='dinamicaPro';nota.style.cssText='font-size:13px;line-height:1.35;margin:9px 0 0;color:var(--muted,#445868)';nota.setAttribute('role','status');
  bloque.style.cssText='border:1px solid var(--line,#e0e6ea);padding:12px;margin:8px 0;border-radius:16px;background:var(--card,#fff);color:var(--ink,#102031);font-size:15px';
  fila.style.cssText='display:flex;gap:6px;margin-top:8px';
  let refresco=0;
  const pinta=()=>{
   clearTimeout(refresco);
   if(!bloque.isConnected)return;
   const perfil=perfilDinamico();
   Array.from(fila.children).forEach((boton,k)=>{
    boton.setAttribute('aria-pressed',String(k===perfil));boton.style.background=k===perfil?'#493bc8':'#e9edf4';boton.style.color=k===perfil?'#fff':'#203247';
   });
   const e=perfil?estadoMapa():{};
   const estado=e.descargando?e.mensaje:e.cuadros?'Mapas guardados · '+e.mb+' MB':e.mensaje==='Mapa al día'?'Sin mapa para esta zona':e.mensaje||'Esperando el mapa';
   nota.textContent=perfil?'Regreso por caminos de Euskadi. Las líneas discontinuas muestran opciones. Si hay dudas, no se indica lado. '+estado:
     'Elige A pie o BTT para buscar caminos de regreso en Euskadi sin modificar el GPX.';
   if(perfil&&e.descargando&&bloque.isConnected)refresco=setTimeout(pinta,2000);
  };
  ['Apagada','A pie','BTT'].forEach((texto,k)=>{
   const boton=document.createElement('button');boton.type='button';boton.textContent=texto;
   boton.style.cssText='flex:1;min-width:0;text-align:center;padding:10px 4px;min-height:44px';
   boton.addEventListener('click',()=>{
    if(perfilDinamico()===k)return;
    window.TrabakutikMapa.ponPerfilDesvio(k);
    borraDinamica();
    if(k)preparaMapa(routePoints,routeCumulative);
    pinta();
   });
   fila.appendChild(boton);
  });
  bloque.append(titulo,fila,nota);cont.appendChild(bloque);
  pinta();
}
