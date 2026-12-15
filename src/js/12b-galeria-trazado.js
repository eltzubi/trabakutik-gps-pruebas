
// Buscar la galería pública sin cambiar el identificador de las fotos privadas.
// Comparamos posiciones a lo largo del track, en ambos sentidos, porque
// el catálogo tiene menos puntos que el GPX original.
function muestraGaleria(pts,medir){
 if(!Array.isArray(pts)||pts.length<2)return null;
 const sumas=[0];
 for(let i=1;i<pts.length;i++)sumas.push(sumas[i-1]+medir(pts[i-1],pts[i]));
 const total=sumas[sumas.length-1];
 if(!Number.isFinite(total)||total<300)return null;
 const puntos=[];
 let i=1;
 for(let k=0;k<=64;k++){
  const m=total*k/64;
  while(i<pts.length-1&&sumas[i]<m)i++;
  const f=(m-sumas[i-1])/(sumas[i]-sumas[i-1]||1);
  puntos.push([0,1].map(j=>pts[i-1][j]+f*(pts[i][j]-pts[i-1][j])));
 }
 return {total,puntos};
}
function galeriaPorTrazado(pts,catalogo,galerias,medir){
 const actual=muestraGaleria(pts,medir);
 if(!actual)return null;
 let enlace=null;
 for(const t of catalogo){
  if(!galerias[t.href]?.length||!t.points?.length)continue;
  const inicio=actual.puntos[0],ultimo=t.points[t.points.length-1];
  if(Math.min(medir(inicio,t.points[0]),medir(inicio,ultimo))>100)continue;
  const base=muestraGaleria(t.points,medir);
  if(!base||Math.abs(base.total-actual.total)>actual.total*.05)continue;
  const coincide=[false,true].some(invertido=>{
   const errores=actual.puntos.map((p,k)=>medir(p,base.puntos[invertido?64-k:k]));
   return errores.every(m=>m<=100)&&errores.reduce((a,b)=>a+b,0)/errores.length<=40;
  });
  if(!coincide)continue;
  if(enlace&&enlace!==t.href)return null;
  enlace=t.href;
 }
 return enlace;
}

// Son dos rutas publicadas distintas, cada una con su propia galería.
// Solo identifica la galería pública, nunca el track ni las fotos personales.
function galeriaAstarloko(nombre){
 const clave=String(nombre||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
  .replace(/\.(gpx|kml)$/,'').replace(/[^a-z0-9]+/g,' ').trim();
 const ruta=clave.replace(/ (copia|[0-9]+)$/,'');
 if(ruta==='trabakua astarloko atxa')return 'trabakuaastarlokoatxa.html';
 return ruta==='cascada y astarloko atxa'||ruta==='astarloko atxa'?'astarlokoatxa.html':null;
}
function fuenteGaleria(path){
 return /^img\/(?:trabakua)?astarlokoatxa-\d{2}-800\.jpg$/.test(path)&&window.TrabakutikAndroid?.esAprendizajePrueba?.()
  ?path:'https://trabakutik.com/'+path;
}
if(typeof module==='object'&&module?.exports)module.exports={galeriaAstarloko,galeriaPorTrazado,muestraGaleria};
