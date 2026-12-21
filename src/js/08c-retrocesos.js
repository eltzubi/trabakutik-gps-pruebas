// Revisión previa del track, independiente de la posición del usuario y de los
// avisos de voz. Se comparan los dos lados de cada punta a la misma distancia
// recorrida, aunque el GPX tenga muchos más puntos en un sentido que en otro.
const VISITAS_RUTA={
 arantzazuaizkorri:[{lat:42.934868,lon:-2.33787,visita:'fuente',a:'a la',nota:'No tiene agua todo el año.'}]
};
function detectaRetrocesos(pts,cum,slug=''){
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
  // Un salto del GPS (o un trazo mal dibujado) va, vuelve y vuelve a ir por
  // la misma linea: ida-vuelta-ida, en zeta. En un desvio de verdad, despues
  // de volver se sigue por otro camino y no se pasa otra vez por la punta.
  // Se mira a dos veces el tramo, por delante y por detras, porque la zeta
  // tiene dos puntas (aviso del autor en plena autovia, 21 dic 2026).
  const cerca=Math.max(8,metros*.3);
  if(distancia(pts[i],punto(Math.min(total,m+2*metros)))<cerca||
     distancia(pts[i],punto(Math.max(0,m-2*metros)))<cerca)continue;
  // Si el GPS oscila en la punta, conservar el solapamiento más largo.
  // Unir los intervalos pintaría también metros que no se repiten.
  const anterior=resultado[resultado.length-1];
  if(anterior&&m-metros<=anterior.fin){
   if(anterior.metros>=metros)continue;
   resultado.pop();
  }
  resultado.push({i,m,metros,inicio:m-metros,fin:m+metros,centro:punto(m+metros/2)});
 }
 // SALIDAS A PROPOSITO QUE NO ESTAN EN OSM (21 dic 2026). En Arantzazu-Aizkorri,
 // km 12,8, el ida y vuelta de 50 m es para ir a una fuente; el autor: «es una
 // fuente, pero no tiene agua todo el año». Se reconoce por la punta, a menos
 // de 25 m, y no por coordenadas exactas, para que valga con el trazado fino y
 // el general.
 for(const v of VISITAS_RUTA[slug]||[]){
  const lejos=q=>Math.hypot((q[0]-v.lat)*111195,(q[1]-v.lon)*111195*Math.cos(v.lat*Math.PI/180));
  const t=resultado.find(r=>!r.visita&&lejos(pts[r.i])<25);
  if(t)Object.assign(t,{visita:v.visita,a:v.a,nota:v.nota});
 }
 // El autor hizo esta salida para visitar el búnker. También se conserva
 // en la línea general, donde la simplificación oculta el solapamiento.
 if(slug==='mallukitoko'){
  const i=pts.findIndex(p=>p[0]===43.270484&&p[1]===-2.513718);
  const punto=(k,lat,lon)=>pts[k]?.[0]===lat&&pts[k][1]===lon;
  const a=punto(i-3,43.270488,-2.513888)?i-3:i-1;
  const b=punto(i+1,43.270491,-2.513909)?i+1:i+2;
  if(i>0&&(a===i-3||punto(a,43.270392,-2.513979))&&punto(b,43.270491,-2.513909)){
   const m=cum[i],inicio=cum[a],fin=cum[b];
   const visita={visita:'búnker',a:'al',i,m,inicio,fin,centro:pts[i].slice(0,2),metros:Math.round((fin-inicio)/2)};
   const previos=resultado.filter(t=>t.m<inicio||t.m>fin);
   return previos.concat(visita).sort((x,y)=>x.m-y.m);
  }
 }
 return resultado;
}
if(typeof module==='object'&&module.exports)module.exports={detectaRetrocesos};
