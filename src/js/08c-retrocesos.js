// Revisión previa del track, independiente de la posición del usuario y de los
// avisos de voz. Se comparan los dos lados de cada punta a la misma distancia
// recorrida, aunque el GPX tenga muchos más puntos en un sentido que en otro.
function detectaRetrocesos(pts,cum){
 const n=pts.length,resultado=[];
 if(n<4||cum.length!==n||!Number.isFinite(cum[n-1]))return resultado;
 const total=cum[n-1],minimo=14,maximo=60;
 function punto(m){
  let a=0,b=n-1;
  while(b-a>1){
   const k=(a+b)>>1;
   if(cum[k]<=m)a=k;else b=k;
  }
  const t=(m-cum[a])/(cum[b]-cum[a]||1);
  return [pts[a][0]+t*(pts[b][0]-pts[a][0]),pts[a][1]+t*(pts[b][1]-pts[a][1])];
 }
 for(let i=1;i<n-1;i++){
  const m=cum[i],margen=Math.min(m,total-m);
  if(margen<minimo+12||m===cum[i-1])continue;
  const escala=111195*Math.cos(pts[i][0]*Math.PI/180);
  const distancia=(a,b)=>Math.hypot((a[0]-b[0])*111195,(a[1]-b[1])*escala);
  const separacion=d=>distancia(punto(m-d),punto(m+d));
  // Una curva cerrada conserva dos brazos separados. Exigimos que el
  // trazado se vuelva a pisar y avance de verdad, sin quedarse oscilando.
  if(separacion(6)>3||separacion(minimo)>3.5)continue;
  let d=minimo;
  while(d<=maximo&&d<=margen-12&&separacion(d)<=3.5)d++;
  const metros=d-1;
  if(metros>=maximo||distancia(pts[i],punto(m+metros))<metros*.85)continue;
  // El recorrido tiene que continuar por otro camino. Excluye la vuelta
  // completa de una ruta y los tramos que acaban en la propia punta.
  if(!(separacion(metros+12)>=10))continue;
  // Si el GPS oscila en la punta, conservar el solapamiento más largo.
  // Unir los intervalos pintaría también metros que no se repiten.
  const anterior=resultado[resultado.length-1];
  if(anterior&&m-metros<=anterior.fin){
   if(anterior.metros>=metros)continue;
   resultado.pop();
  }
  resultado.push({i,m,metros,inicio:m-metros,fin:m+metros,centro:punto(m+metros/2)});
 }
 return resultado;
}
if(typeof module==='object'&&module.exports)module.exports={detectaRetrocesos};
