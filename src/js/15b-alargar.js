
// ALARGAR LA RUTA ABIERTA (pieza 15b, solo en la Pro; 25 dic 2026).
//
// Lo pidio el autor: «una ruta cerca de mi y alargar la mia con otra, sabiendo
// que quiero volver a donde he salido». No se pega otra ruta entera: se cambia
// un TRAMO de la abierta por un rodeo de otra del catalogo que sale de ella y
// vuelve a ella. El principio y el final no se tocan.
//
// Es geometria sobre las lineas de las rutas: no sabe como esta el terreno.
const ALARGA={toque:25,paso:15,aleja:120,minExtra:500,maxExtra:9000};
function alargaDist(a,b){return Math.hypot((a[0]-b[0])*111195,(a[1]-b[1])*81000)}
function alargaDenso(P,paso=ALARGA.paso){
 const o=[P[0]];
 for(let k=1;k<P.length;k++){
  const a=P[k-1],b=P[k],n=Math.max(1,Math.floor(alargaDist(a,b)/paso));
  for(let j=1;j<=n;j++){
   const f=j/n,h=Number.isFinite(a[2])&&Number.isFinite(b[2])?a[2]+(b[2]-a[2])*f:null;
   o.push([a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f,h]);
  }
 }
 return o;
}
function alargaLargo(P){const A=[0];for(let k=1;k<P.length;k++)A.push(A[k-1]+alargaDist(P[k-1],P[k]));return A}
// Indice del punto de `base` mas cercano a cada consulta, o -1 si ninguno esta
// a menos de ALARGA.toque. Rejilla de ~55 m para no comparar todo con todo.
function alargaBuscador(base){
 const G=new Map(),clave=(x,y)=>x+':'+y,cx=p=>Math.floor(p[0]*2000),cy=p=>Math.floor(p[1]*1500);
 base.forEach((p,i)=>{const k=clave(cx(p),cy(p));if(!G.has(k))G.set(k,[]);G.get(k).push(i)});
 return p=>{
  let mejor=-1,d=ALARGA.toque;
  for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++)for(const i of G.get(clave(cx(p)+dx,cy(p)+dy))||[]){
   const m=alargaDist(p,base[i]);if(m<=d){d=m;mejor=i}
  }
  return mejor;
 };
}
// Todos los rodeos que `otra` ofrece sobre `base` (las dos ya densas).
function alargaRodeos(base,otra,A=alargaLargo(base),busca=alargaBuscador(base)){
 const m=otra.map(busca),B=alargaLargo(otra),total=A[A.length-1],salida=[];
 // No se cambia media ruta por otra: eso ya no es alargarla.
 const maxQuita=Math.max(1500,total*0.4);
 const lejosDeBase=p=>{for(let i=0;i<base.length;i+=4)if(alargaDist(p,base[i])<=ALARGA.aleja)return false;return true};
 for(let k=0;k<otra.length-1;k++){
  if(m[k]<0||m[k+1]>=0)continue;
  let j=k+1;while(j<otra.length&&m[j]<0)j++;
  if(j>=otra.length)break;
  const desde=Math.min(m[k],m[j]),hasta=Math.max(m[k],m[j]),quita=A[hasta]-A[desde],largo=B[j]-B[k],extra=largo-quita;
  if(extra>=ALARGA.minExtra&&extra<=ALARGA.maxExtra&&quita<=maxQuita){
   let lejos=false;for(let x=k+1;x<j&&!lejos;x+=4)lejos=lejosDeBase(otra[x]);
   if(lejos){
    const reves=m[k]>m[j],trozo=otra.slice(k,j+1);if(reves)trozo.reverse();
    salida.push({extra,quita,desde,hasta,salidaM:A[desde],vueltaM:A[hasta],reves,trozo});
   }
  }
  k=j-1;
 }
 return salida;
}
function alargaRuta(base,rodeo){return base.slice(0,rodeo.desde).concat(rodeo.trozo,base.slice(rodeo.hasta+1))}
// «Alargar en el punto que pido»: los rodeos que salen cerca del metro `enM`
// de la ruta. Si ninguno sale a menos de `margen`, los mas cercanos, y se dice.
function alargaCerca(rodeos,enM,margen=800){
 const lejos=r=>Math.abs(r.salidaM-enM);
 const cerca=rodeos.filter(r=>lejos(r)<=margen);
 if(cerca.length)return {rodeos:cerca,aM:0};
 if(!rodeos.length)return {rodeos:[],aM:0};
 const minimo=Math.min(...rodeos.map(lejos));
 return {rodeos:rodeos.filter(r=>lejos(r)<=minimo+300),aM:minimo};
}
// Navegando solo valen los que aun tienes delante: la salida (o la vuelta, si
// vas al reves) a mas de `margen` metros por delante de donde estas.
function alargaDelante(rodeos,enM,alReves,margen=100){
 return rodeos.filter(r=>alReves?r.vueltaM<=enM-margen:r.salidaM>=enM+margen);
}
// Tres tamaños: corta, media y larga. En cada uno, el que menos ruta te quita.
function alargaElige(rodeos){
 return [['Corta',0,2500],['Media',2500,5000],['Larga',5000,ALARGA.maxExtra+1]].map(([tipo,a,b])=>{
  const r=rodeos.filter(x=>x.extra>=a&&x.extra<b).sort((x,y)=>x.quita-y.quita||x.extra-y.extra)[0];
  return r&&{tipo,...r};
 }).filter(Boolean);
}
(()=>{
 if(typeof window==='undefined'||window.TrabakutikAndroid?.esAprendizajePrueba?.()!==true)return;
 const boton=document.createElement('button');boton.type='button';boton.id='alargaRuta';boton.textContent='Alargar';boton.hidden=true;
 $('fotosRuta').after(boton);
 const caja=document.createElement('section');caja.id='alargaCaja';caja.hidden=true;
 caja.setAttribute('aria-label','Alargar la ruta');
 caja.style.cssText='position:fixed;left:8px;right:8px;bottom:calc(84px + env(safe-area-inset-bottom));z-index:6000;max-height:60vh;overflow:auto;background:#fff;color:#1a1b22;border-radius:18px;padding:14px;box-shadow:0 8px 30px #0006';
 document.body.append(caja);
 let vista=null,turno=0;
 const km=m=>(m/1000).toLocaleString('es-ES',{minimumFractionDigits:1,maximumFractionDigits:1})+' km';
 function quitaVista(){if(vista){map.removeLayer(vista);vista=null}}
 let marca=null,dejaDeEsperar=null,antes=null;
 // Navegando, enseñar el rodeo aleja el mapa: al cerrar o aceptar vuelve el
 // zoom que llevabas (26 dic 2026).
 function devuelveZoom(v=antes){antes=null;if(v)map.setView(position||v.centro,v.zoom,{animate:false})}
 function quitaMarca(){dejaDeEsperar?.();if(marca){map.removeLayer(marca);marca=null}}
 function cierra(){turno++;quitaVista();quitaMarca();caja.hidden=true;devuelveZoom()}
 // El toque se coge antes que nadie: si no, tocar encima de una ruta de fondo
 // abriria su ventanita en vez de marcar el punto.
 function esperaPunto(){
  quitaVista();quitaMarca();turno++;
  cabecera('Toca en el mapa dónde quieres alargar');
  const lienzo=map.getContainer();
  const toca=e=>{
   if(e.target.closest?.('button,.leaflet-control'))return;
   e.stopPropagation();e.preventDefault();dejaDeEsperar();
   const q=map.mouseEventToLatLng(e);
   marca=L.circleMarker(q,{radius:9,color:'#fff',weight:3,fillColor:'#7c3aed',fillOpacity:1}).addTo(map);
   calcula([q.lat,q.lng]);
  };
  lienzo.addEventListener('click',toca,true);
  dejaDeEsperar=()=>{lienzo.removeEventListener('click',toca,true);dejaDeEsperar=null};
 }
 function pon(tag,texto,estilo,padre=caja){
  const e=document.createElement(tag);e.textContent=texto;if(estilo)e.style.cssText=estilo;padre.append(e);return e;
 }
 function cabecera(texto){
  caja.replaceChildren();caja.hidden=false;
  pon('strong',texto,'display:block;font-size:17px;margin-right:44px');
  const x=pon('button','×','position:absolute;top:8px;right:8px;width:40px;height:40px;border:0;border-radius:12px;background:#e8e8f0;color:#1a1b22;font-size:22px');
  x.type='button';x.setAttribute('aria-label','Cerrar');x.onclick=cierra;
 }
 async function calcula(punto){
  if(chosen<0)return;
  const i=chosen,este=++turno;
  cabecera('Buscando rodeos…');
  const enMarcha=guiaIniciada();
  if(enMarcha&&ultimoAlong===null){cabecera('Aún no sé por qué kilómetro vas');pon('p','Vuelve a pulsar cuando estés sobre la ruta.');return}
  // Navegando, la base es la linea que estas siguiendo: en ella se mide tu avance.
  const base=alargaDenso(enMarcha?routePoints:await trazadoDeRutaPropia(i));
  if(este!==turno||chosen!==i)return;
  const A=alargaLargo(base),busca=alargaBuscador(base);
  // Primera criba con el trazado general, que ya esta en el movil.
  const candidatos=[];
  tracks.forEach((t,j)=>{
   if(j===i||t.points.length<2)return;
   for(const r of alargaRodeos(base,alargaDenso(t.points),A,busca))candidatos.push({...r,ruta:j});
  });
  // Y las elegidas se rehacen con el trazado fino de su ficha, con alturas.
  let validos=enMarcha?alargaDelante(candidatos,ultimoAlong,sentidoRuta<0):candidatos,aviso='';
  if(enMarcha&&!validos.length){cabecera('Ya no te queda ninguna salida por delante');return}
  if(punto){
   let cual=0,d=Infinity;
   base.forEach((q,k)=>{const m=alargaDist(punto,q);if(m<d){d=m;cual=k}});
   if(d>600){cabecera('Ese punto queda lejos de tu ruta');botonPunto('Tocar otro punto');return}
   const r=alargaCerca(validos,A[cual]);validos=r.rodeos;
   if(r.aM)aviso='Justo ahí no sale ningún rodeo: el más cercano está a '+km(r.aM)+' por tu ruta.';
  }
  const opciones=[];
  for(const c of alargaElige(validos)){
   const fina=alargaDenso(await trazadoDeRutaPropia(c.ruta));
   if(este!==turno||chosen!==i)return;
   const r=alargaRodeos(base,fina,A,busca).sort((x,y)=>Math.abs(x.extra-c.extra)-Math.abs(y.extra-c.extra))[0];
   if(r)opciones.push({...r,tipo:c.tipo,ruta:c.ruta});
  }
  if(!opciones.length){cabecera('No encuentro cómo alargar esta ruta');pon('p','Ninguna otra ruta sale de ella y vuelve más adelante.');botonPunto('Probar en otro punto');return}
  cabecera('Alargar «'+toName(tracks[i])+'»');
  if(aviso)pon('p',aviso,'margin:8px 0 0');
  botonPunto(punto?'Cambiar el punto':'Elegir dónde en el mapa');
  for(const o of opciones){
   const b=pon('button','','display:block;width:100%;text-align:left;margin-top:10px;padding:12px;border:2px solid #e8e8f0;border-radius:14px;background:#fff;color:#1a1b22;font-size:15px');
   b.type='button';b.className='alargaOpcion';
   const nueva=alargaRuta(base,o);
   pon('strong',o.tipo+' · +'+km(o.extra),'display:block;font-size:17px',b);
   pon('span','por «'+toName(tracks[o.ruta])+'»'+(o.reves?', en sentido contrario':''),'display:block',b);
   pon('small','Sales en el km '+km(o.salidaM).replace(' km','')+' y vuelves en el '+km(o.vueltaM).replace(' km','')+' · dejas sin hacer '+km(o.quita),'display:block;color:#555',b);
   b.onclick=()=>muestra(i,o,nueva);
  }
 }
 function botonPunto(texto){
  const b=pon('button',texto,'width:100%;margin-top:10px;padding:12px;border:2px solid #4b3fe0;border-radius:14px;background:#fff;color:#4b3fe0;font-size:15px;font-weight:700');
  b.type='button';b.id='alargaPunto';b.onclick=esperaPunto;
 }
 function muestra(i,o,nueva){
  quitaVista();
  if(guiaIniciada()&&!antes)antes={centro:map.getCenter(),zoom:map.getZoom()};
  vista=L.polyline(o.trozo.map(p=>[p[0],p[1]]),{color:'#7c3aed',weight:7,opacity:.95}).addTo(map).bringToFront();
  window.encuadraRutaTb?.(vista.getBounds());
  cabecera('+'+km(o.extra)+' · en morado, el rodeo');
  pon('p','Ruta completa: '+km(alargaLargo(nueva).at(-1))+elevationText(nueva));
  pon('p','Calculado sobre el mapa: no sabe si el camino está limpio.','font-size:13px;color:#555');
  const usar=pon('button','Usar esta ruta','width:100%;padding:14px;border:0;border-radius:14px;background:#4b3fe0;color:#fff;font-size:17px;font-weight:700');
  usar.type='button';usar.id='alargaUsar';
  const nombre=toName(tracks[i])+' · alargada';
  usar.onclick=()=>{
   // Entre que se calcula y se acepta se sigue andando: la salida puede haber pasado.
   if(guiaIniciada()&&(ultimoAlong===null||!alargaDelante([o],ultimoAlong,sentidoRuta<0,0).length)){
    cabecera('Ya has pasado esa salida');botonPunto('Elegir otra en el mapa');return;
   }
   const v=antes;antes=null;
   cierra();loadSaved({name:nombre,points:nueva});devuelveZoom(v);
  };
  const atras=pon('button','Ver otras opciones','width:100%;margin-top:8px;padding:12px;border:0;border-radius:14px;background:#e8e8f0;color:#1a1b22;font-size:15px');
  atras.type='button';atras.onclick=()=>{quitaVista();const q=marca?.getLatLng();calcula(q&&[q.lat,q.lng])};
 }
 boton.onclick=()=>{quitaVista();quitaMarca();calcula()};
 // Con la navegacion en marcha el panel de abajo se esconde: el boton flota
 // sobre el mapa.
 let abierta=-1,guiando=false;
 setInterval(()=>{
  const va=guiaIniciada();
  boton.hidden=chosen<0||routePoints.length<2;
  if(chosen!==abierta||va!==guiando){
   if(!caja.hidden||marca)cierra();
   if(va!==guiando){
    if(va){$('map').append(boton);boton.style.cssText='position:absolute;left:10px;bottom:calc(var(--turn-alto,0px) + 16px);z-index:700;min-height:48px;padding:10px 16px;border:0;border-radius:14px;background:#fff;color:#1a1b22;font:700 16px system-ui;box-shadow:0 3px 12px #0006'}
    else{$('fotosRuta').after(boton);boton.style.cssText=''}
   }
   abierta=chosen;guiando=va;
  }
 },500);
})();
