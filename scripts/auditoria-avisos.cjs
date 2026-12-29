// AUDITORIA DE LOS AVISOS EN TODAS LAS RUTAS (3 dic 2026, pedida por el autor: «revisa todo el
// codigo de navegacion, con datos, no de memoria»). Mide, con el codigo de produccion y los datos
// reales, cuatro indicadores: lado que contradice el giro, giro grande sin aviso, aviso en plena
// recta y avisos pegados. SON INDICADORES, NO VEREDICTOS: en zigzags y revueltas con ruido de GPS la
// geometria sola no decide, cada caso lo juzga el autor.   node scripts/auditoria-avisos.cjs [--lista]
'use strict';
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const crypto=require('node:crypto');
const {pieza}=require('../tests/pieza.cjs');

const RAIZ=path.join(__dirname,'..');
const DATOS=process.env.RUTAS_MALLABIA||path.join(RAIZ,'..','Rutas-Mallabia');
const FOTO=path.join(RAIZ,'tests/referencia/avisos.json');
const REVISADOS=path.join(RAIZ,'tests/referencia/cruces-revisados.json');
const CERCA_M=30;          // un aviso a esto del cruce revisado es «suyo»
const RUMBO_TOLERA=45;     // llegada y salida: mas que esto, la ruta cambio ahi
const RUMBO_M=25;          // donde se mide la llegada y la salida
const SIN_PUNTO_M=1500;    // tan cerca de Trabakua no se apunta el punto

// --- el codigo de produccion -------------------------------------------------
const mapa=fs.readFileSync(path.join(RAIZ,'src/js/02-mapa.js'),'utf8');
const geo={R:Math.PI/180};
vm.runInNewContext([
 mapa.match(/^const dist=.*$/m)[0],
 mapa.match(/^function bearingBetween\(a,b\).*$/m)[0],
 'Object.assign(this,{dist,bearingBetween})'
].join('\n'),geo);
const servicio=fs.readFileSync(path.join(RAIZ,'src/js/07-servicio.js'),'utf8');
vm.runInNewContext(servicio.match(/^function versionMayor\(a,b\)\{[\s\S]*?^\}/m)[0],geo);
const {dist,bearingBetween}=geo;
const nodo={classList:{add(){},remove(){},toggle(){}},style:{setProperty(){},removeProperty(){}}};

function cruces(){
 return pieza('08-cruces.js',{
  versionMayor:geo.versionMayor,R:geo.R,dist,bearingBetween,routePoints:[],
  junctions:[],junctionsReves:null,junctionWarned:new Set(),junctionZoomOnce:new Set(),
  routeCumulative:[],crucesOsm:[],turnMarker:null,junctionActive:-1,junctionBlocked:-1,
  junctionZoom:null,autoZooming:false,$:()=>nodo,notice(){},syncNativeRoute(){},
  tracks:[],chosen:-1,
  window:{TrabakutikAndroid:{getAppVersion:()=>'9.9.99',setJunctions(){},setJunctionsReves(){}}}
 });
}

// --- los datos ---------------------------------------------------------------
const huella=b=>crypto.createHash('sha256').update(b).digest('hex').slice(0,12);
function leeJson(f){const b=fs.readFileSync(f);return {j:JSON.parse(b),h:huella(b)}}
function hayDatos(){return fs.existsSync(path.join(DATOS,'data/cruces-zona.json'))}

// --pro: sin las curvas solas, que la Pro solo dice si hay que frenar (27 dic 2026). Con --cruces --candado comprueba
// que callarlas no deja mudo ningun cruce.
const seOye=j=>!process.argv.includes('--pro')||!c.esCurvaSola(j);
let c=null,zona=null,indice=null;const teselas=new Map(),huellas={};
function prepara(){
 if(c)return;
 c=cruces();
 try{c.avisosManuales=JSON.parse(fs.readFileSync(path.join(RAIZ,'data/avisos-manuales.json'),'utf8'))}catch(e){}   // correcciones por ruta, como la pagina y avisos-referencia.cjs: sin ellas un aviso puesto a mano no cerraba ningun hueco
 const z=leeJson(path.join(DATOS,'data/cruces-zona.json'));
 zona=c.descifraZona(z.j);huellas['cruces-zona.json']=z.h;
 const f=path.join(DATOS,'data/cruces/indice.json');
 if(fs.existsSync(f)){const i=leeJson(f);indice=i.j;huellas['cruces/indice.json']=i.h}
}
function zonaDe(pts){
 if(!c.fueraDeZona(pts,zona.bbox)||!indice)return zona;
 const existe=new Set(indice.teselas.map(t=>t[0]+'_'+t[1])),lista=[zona];
 for(const k of c.teselasDeRuta(pts)){
  if(!existe.has(k))continue;
  if(!teselas.has(k)){
   const f=path.join(DATOS,'data/cruces/t_'+k+'.json');
   if(!fs.existsSync(f)){teselas.set(k,null);continue}
   const t=leeJson(f);huellas['cruces/t_'+k+'.json']=t.h;teselas.set(k,c.descifraZona(t.j));
  }
  if(teselas.get(k))lista.push(teselas.get(k));
 }
 return c.juntaZonas(lista);
}
// Las rutas, en el orden del navegador, y su trazado como lo carga el movil:
// el fino (1 m) si tiene 12.000 puntos o menos; si no, el del mapa general.
function rutas(){
 const t=JSON.parse(fs.readFileSync(path.join(RAIZ,'data/trailhead.json'),'utf8'));
 return (t.tracks||t).map(x=>x.href.replace(/\.html$/,''));
}
// BICI O ANDANDO, SEPARADO (23 nov 2026). Lo pidio el autor: «las normas
// tendrian que ser diferentes en algunas; para no ir rompiendo una cosa
// arreglando otra, porque la misma situacion no va para todos». Antes de
// separar ninguna regla hay que poder VER cual de las dos mitades mueve un
// cambio: hasta hoy la foto daba un numero solo y no se sabia. La actividad
// sale del color de la ficha, que es de donde la saca la pagina: teal es
// bici, violet es senderismo. Las que figuran en las dos cuentan en las dos.
function actividadDe(){
 const t=JSON.parse(fs.readFileSync(path.join(RAIZ,'data/trailhead.json'),'utf8'));
 const m={};
 for(const x of (t.tracks||t)){
  const slug=x.href.replace(/\.html$/,'');
  m[slug]=x.color==='teal'?'bici':x.color==='violet'?'andando':'(sin actividad)';
 }
 return m;
}
function trazado(slug){
 const t=JSON.parse(fs.readFileSync(path.join(RAIZ,'data/trailhead.json'),'utf8'));
 const gruesa=c.trazadoRevisado(slug,(t.tracks||t).find(x=>x.href===slug+'.html')?.points||[]);
 const f=path.join(DATOS,'data/'+slug+'.json');
 if(!fs.existsSync(f))return {pts:gruesa.map(p=>[p[0],p[1]]),h:'sin-fino'};
 const {j,h}=leeJson(f),fina=j.tracks?.[0]?.points;
 const pts=Array.isArray(fina)&&fina.length>=2&&fina.length<=12000?c.trazadoRevisado(slug,fina):gruesa;
 return {pts:pts.map(p=>[p[0],p[1],Number.isFinite(p[2])?p[2]:null]),h};
}

// --- la decision de un aviso, sin la frase -----------------------------------
// Lo que el visitante tiene que HACER. La vuelta usa su propia lista, que ya
// trae el lado de quien va al reves.
function decision(j){
 if(j.rotonda)return {accion:'rotonda',lado:j.recto?'recto':j.direction==='vuelta'?'vuelta':j.hacia,...(j.salida?{salida:j.salida}:{})};
 if(j.deFrente)return {accion:'de-frente'};
 if(j.direction==='vuelta')return j.retorno?{accion:'da-la-vuelta'}:{accion:'herradura',lado:j.hacia};
 if(j.mantente)return {accion:j.noRecto?'sigue':'sigue-recto',lado:j.direction};
 if(j.sigue)return {accion:'sigue-curva',lado:j.direction};
 if(j.curvaNueva)return {accion:'curva',lado:j.direction};
 if(j.cruce===false)return {accion:'curva-cerrada',lado:j.direction};
 return {accion:'gira',lado:j.direction};
}
const texto=d=>d==='callar'?'callar':d.accion+(d.lado?' '+d.lado:'')+(d.salida?' salida '+d.salida:'');
const km=m=>(m/1000).toFixed(2).replace('.',',');

// Los avisos de una ruta, ida y vuelta, con el metro de la ruta tal como esta
// grabada (tambien los de la vuelta).
const calculadas=new Map();
function avisosDe(slug){
 if(calculadas.has(slug))return calculadas.get(slug);
 prepara();
 const {pts,h}=trazado(slug);
 c.tracks=[{href:slug+'.html'}];c.chosen=0;   // la correccion de Asuntza mira esto
 c.routePoints=pts;c.junctions=[];c.junctionsReves=null;c.crucesOsm=[];c.rotondasOsm=[];
 c.aplicaZona(zonaDe(pts),0,false);
 const cum=[0];for(let k=1;k<pts.length;k++)cum[k]=cum[k-1]+dist(pts[k-1],pts[k]);
 const r={pts,cum,h,ida:c.junctions.filter(seOye).map(j=>({m:j.along,d:decision(j)})),
  vuelta:(c.junctionsReves||[]).filter(seOye).map(j=>({m:j.along,d:decision(j)}))};
 calculadas.set(slug,r);
 return r;
}

// --- la auditoria ---------------------------------------------------------------
const LISTA=process.argv.includes('--lista');
const dif=(a,b)=>{let d=(a-b)%360;if(d>=180)d-=360;if(d<-180)d+=360;return d};
function enM(r,m){
 const cum=r.cum;m=Math.max(0,Math.min(cum[cum.length-1],m));
 let k=1;while(k<cum.length-1&&cum[k]<m)k++;
 const l=cum[k]-cum[k-1],t=l>0?(m-cum[k-1])/l:0;
 return [r.pts[k-1][0]+t*(r.pts[k][0]-r.pts[k-1][0]),r.pts[k-1][1]+t*(r.pts[k][1]-r.pts[k-1][1])];
}
// giro con signo en el metro m, con ventana w: + derecha, - izquierda.
function giroEn(r,m,w){
 const L=r.cum[r.cum.length-1];if(m-w<0||m+w>L)return 0;
 const e=bearingBetween(enM(r,m-w),enM(r,m)),s=bearingBetween(enM(r,m),enM(r,m+w));
 return dif(s,e);
}
const VENT=[12,30,60,100];
// el giro dominante cerca de m: el de mayor valor absoluto en cualquier ventana y a +-15 m.
function dominante(r,m){
 let mejor=0;
 for(const w of VENT)for(let dm=-15;dm<=15;dm+=5){const g=giroEn(r,m+dm,w);if(Math.abs(g)>Math.abs(mejor))mejor=g}
 return mejor;
}
const ACC_LADO=new Set(['gira','curva','curva-cerrada','herradura','sigue-curva','curva-nueva']);
function invierte(r){
 const L=r.cum[r.cum.length-1],pts=r.pts.slice().reverse(),cum=[0];
 for(let k=1;k<pts.length;k++)cum[k]=cum[k-1]+dist(pts[k-1],pts[k]);
 return {pts,cum};
}
const tot={rutas:0,km:0,avisos:0,lado:0,recta:0,pegados:0,sinAviso:0};
const lineas=[];
if(!hayDatos()){console.log('AVISO: faltan los datos de Rutas-Mallabia (RUTAS_MALLABIA=<ruta>).');process.exit(2)}
// Exporta mientras se calcula CADA ruta. Tras llenar la caché, la pieza 08
// conserva la última ruta seleccionada y aplicaría sus correcciones a todas.
if(process.argv.includes('--saca-giros')){sacaGiros();process.exit(0)}
for(const slug of rutas()){
 let r;try{r=avisosDe(slug)}catch(e){console.log('ERROR en',slug,e.message);continue}
 if(!r.pts||r.pts.length<5)continue;
 const L=r.cum[r.cum.length-1];tot.rutas++;tot.km+=L/1000;
 for(const sentido of ['ida','vuelta']){
  const rr=sentido==='ida'?r:invierte(r);
  const lista=(sentido==='ida'?r.ida:r.vuelta).map(a=>({m:sentido==='ida'?a.m:L-a.m,d:a.d})).sort((a,b)=>a.m-b.m);
  tot.avisos+=lista.length;
  for(let i=0;i<lista.length;i++){
   const a=lista[i],d=a.d;if(d==='callar'||!d)continue;
   const km=(a.m/1000).toFixed(2).replace('.',',');
   if(ACC_LADO.has(d.accion)&&(d.lado==='izquierda'||d.lado==='derecha')){
    const g=dominante(rr,a.m);
    // contradiccion en serio: en el propio punto (y a +-8 m) las ventanas de 12 y de 30 m dicen LO
    // MISMO y es el lado contrario; un zigzag (signos que se alternan) no cuenta.
    const sg=x=>x>=0?1:-1,quiere=d.lado==='derecha'?1:-1;
    let contra=false;
    for(const dm of [-8,0,8]){const g12=giroEn(rr,a.m+dm,12),g30=giroEn(rr,a.m+dm,30);
     if(Math.abs(g12)>=30&&Math.abs(g30)>=45&&sg(g12)===sg(g30)&&sg(g30)!==quiere)contra=contra;
     if(Math.abs(g12)>=30&&Math.abs(g30)>=45&&sg(g12)===sg(g30)&&sg(g30)!==quiere)contra=true}
    // y ningun giro hacia el lado dicho de al menos 45 grados en esas mismas ventanas
    for(const dm of [-8,0,8])for(const w of [12,30,60]){const x=giroEn(rr,a.m+dm,w);if(Math.abs(x)>=45&&sg(x)===quiere)contra=false}
    if(contra){tot.lado++;lineas.push(`LADO     ${slug} ${sentido} km ${km}: dice «${d.accion} ${d.lado}» y la ruta gira al otro lado (${Math.round(giroEn(rr,a.m,30))}° a 30 m)`)}
    if(Math.abs(g)<20&&d.accion!=='sigue-curva'){tot.recta++;lineas.push(`RECTA    ${slug} ${sentido} km ${km}: «${d.accion} ${d.lado}» y la ruta casi no gira (${Math.round(Math.abs(g))}°)`)}
   }
   if(i>0&&a.m-lista[i-1].m<40&&lista[i-1].d!=='callar'){tot.pegados++;lineas.push(`PEGADOS  ${slug} ${sentido} km ${km}: a ${Math.round(a.m-lista[i-1].m)} m del anterior`)}
  }
  // giros grandes sin ningun aviso a menos de 80 m
  let ult=-1e9;
  for(let m=110;m<L-110;m+=5){
   let pico=0;for(const w of [30,60,100]){const g=giroEn(rr,m,w);const lim=w===30?60:w===60?75:90;if(Math.abs(g)>=lim&&Math.abs(g)>Math.abs(pico))pico=g}
   if(!pico||m-ult<120)continue;
   // maximo local en 40 m
   let m2=m,g2=pico;for(let dm=0;dm<=40;dm+=5){for(const w of [30,60,100]){const g=giroEn(rr,m+dm,w);if(Math.abs(g)>Math.abs(g2)){g2=g;m2=m+dm}}}
   ult=m+40;
   if(!lista.some(a=>a.d!=='callar'&&Math.abs(a.m-m2)<=80)){tot.sinAviso++;lineas.push(`SINAVISO ${slug} ${sentido} km ${(m2/1000).toFixed(2).replace('.',',')}: la ruta gira ${g2>0?'derecha':'izquierda'} ${Math.round(Math.abs(g2))}° y no hay aviso a 80 m`)}
  }
 }
}

// --- PRUEBA DE UNA REGLA: GIRO SOSTENIDO TRAS UN RECTO LARGO (--regla-recta) ---------------------
// Un giro de al menos GIRO grados medidos a 40 m, despues de RECTA m rectos (rumbo que varia menos de
// TOL grados), SIN ningun aviso a 60 m. Cuenta cuantos avisos NUEVOS metiera en las 77 rutas (ida).
if(process.argv.includes('--regla-recta')){
 const argv=k=>{const i=process.argv.indexOf(k);return i>0?+process.argv[i+1]:null};
 const GIRO=argv('--giro')||40,RECTA=argv('--recta')||150,TOL=argv('--tol')||12,W=40;
 let n=0,km=0;const por=[];
 for(const slug of rutas()){
  let r;try{r=avisosDe(slug)}catch(e){continue}
  if(!r.pts||r.pts.length<5)continue;
  const Lr=r.cum[r.cum.length-1];km+=Lr/1000;
  const av=r.ida.filter(a=>a.d!=='callar').map(a=>a.m);
  let ult=-1e9,c=0;
  for(let m=RECTA+20;m<Lr-W-5;m+=5){
   const rumbos=[];for(let q=RECTA;q>=20;q-=15)rumbos.push(bearingBetween(enM(r,m-q),enM(r,m-q+15)));
   const spread=Math.max(...rumbos.map(x=>Math.abs(dif(x,rumbos[0]))));
   if(spread>TOL)continue;
   let mejor=0,mm=m;for(let dm=0;dm<=30;dm+=5){const g=giroEn(r,m+dm,W);if(Math.abs(g)>Math.abs(mejor)){mejor=g;mm=m+dm}}
   if(Math.abs(mejor)<GIRO||mm-ult<150)continue;
   ult=mm+W;
   if(av.some(x=>Math.abs(x-mm)<=60))continue;
   c++;n++;if(slug==='axmakurandikoa'||LISTA)por.push(`${slug} km ${(mm/1000).toFixed(2).replace('.',',')}: giro ${Math.round(Math.abs(mejor))}° ${mejor>0?'derecha':'izquierda'}`);
  }
 }
 console.log(`Regla: giro >= ${GIRO}° a ${W} m tras ${RECTA} m rectos (tol ${TOL}°), sin aviso a 60 m -> ${n} avisos nuevos en ${km.toFixed(0)} km (uno cada ${(km/Math.max(n,1)).toFixed(1)} km)`);
 for(const l of por.slice(0,LISTA?1e9:12))console.log('  '+l);
 process.exit(0);
}
// --- PRUEBA DE UNA REGLA: CURVA LARGA (--regla-larga) -----------------------------------------------
// Un recto de RECTA m seguido de una curva que, en LARGO m, cambia el rumbo GIRO grados o mas hacia el
// mismo lado, sin aviso a 80 m del principio de la curva. Cuenta los avisos nuevos en las 77 rutas (ida).
if(process.argv.includes('--regla-larga')){
 const argv=k=>{const i=process.argv.indexOf(k);return i>0?+process.argv[i+1]:null};
 const GIRO=argv('--giro')||100,RECTA=argv('--recta')||150,TOL=argv('--tol')||12,LARGO=argv('--largo')||300;
 let n=0,km=0;const por=[];
 for(const slug of rutas()){
  let r;try{r=avisosDe(slug)}catch(e){continue}
  if(!r.pts||r.pts.length<5)continue;
  const Lr=r.cum[r.cum.length-1];km+=Lr/1000;
  const av=r.ida.filter(a=>a.d!=='callar').map(a=>a.m);
  let ult=-1e9;
  for(let m=RECTA+10;m<Lr-LARGO-10;m+=5){
   const rumbos=[];for(let q=RECTA;q>=10;q-=15)rumbos.push(bearingBetween(enM(r,m-q),enM(r,m-q+15)));
   const spread=Math.max(...rumbos.map(x=>Math.abs(dif(x,rumbos[0]))));
   if(spread>TOL)continue;
   const entra=bearingBetween(enM(r,m-60),enM(r,m));
   const sale=bearingBetween(enM(r,m+LARGO-40),enM(r,m+LARGO));
   const g=dif(sale,entra);
   // la curva empieza donde el rumbo ya se ha ido 15 grados
   if(Math.abs(g)<GIRO||m-ult<LARGO)continue;
   let ini=m;for(let dm=0;dm<=LARGO;dm+=5){if(Math.abs(dif(bearingBetween(enM(r,m+dm),enM(r,m+dm+20)),entra))>=15){ini=m+dm;break}}
   ult=m+LARGO;
   if(av.some(x=>Math.abs(x-ini)<=80))continue;
   n++;if(slug==='axmakurandikoa'||LISTA)por.push(`${slug} km ${(ini/1000).toFixed(2).replace('.',',')}: curva larga ${Math.round(Math.abs(g))}° ${g>0?'derecha':'izquierda'} en ${LARGO} m`);
  }
 }
 console.log(`Regla: curva larga >= ${GIRO}° en ${LARGO} m tras ${RECTA} m rectos (tol ${TOL}°), sin aviso a 80 m -> ${n} avisos nuevos en ${km.toFixed(0)} km (uno cada ${(km/Math.max(n,1)).toFixed(1)} km)`);
 for(const l of por.slice(0,LISTA?1e9:12))console.log('  '+l);
 process.exit(0);
}
// --- LA AUDITORIA DE CRUCES Y ROTONDAS, SIN MARCAS DEL AUTOR (--cruces) --------------------------
// Para cada nodo de OpenStreetMap con tres ramas o mas por el que pasa una ruta, mira si la ruta CAMBIA
// DE CAMINO (la rama por la que sale es de otra via que la de llegada) con un giro de 45 grados o mas,
// y si en ese caso hay un aviso a menos de 40 m. Y cuenta las rotondas recorridas y las que tienen
// aviso de rotonda. Lo que sale son «faltaria aqui» candidatos, sacados de los datos del mapa y no de
// que el autor pase por ahi.
// --saca-giros <carpeta>: cada ruta con los giros tal como los recibe el servicio, para scripts/simula-campo.py.
function sacaGiros(){
 const dir=process.argv[process.argv.indexOf('--saca-giros')+1],pro=process.argv.includes('--oficial');
 prepara();
 if(pro)c.ramalesOficiales=JSON.parse(fs.readFileSync(path.join(RAIZ,'data/ramales-ign.json'),'utf8')).ramales,c.apartesDePrueba=globalThis.apartesDePrueba=true;
 const tipo=o=>{   // el mismo reparto que leeGiros en TrackingService.java; 90 y 93, curvas solas de la Pro
  let t=o.t,x=0;
  if(o.h)t=t===0?3:4;
  if(o.ro){t=5;x=o.rs||0}else if((t===1||t===2)&&o.sg){t=6;x=o.sg}else if(t===2)x=o.mr?o.mr+1:o.nr?1:0;
  if(t===1&&!o.dir&&o.df)t=7;
  if(pro&&o.cs&&o.dir&&(t===0||t===3))t+=90;
  // Tras los cinco números, el hito opcional que lee TrackingService. Una línea por aviso.
  const limpia=t=>String(t||'').replace(/[\r\n\t\u0085\u2028\u2029]/g,' ');
  return [o.i,o.dir,t,x,o.rr||0].join(' ')+(o.ht?' '+limpia(o.ht):'')+(o.fr?'\t'+limpia(o.fr):'');
 };
 for(const slug of rutas()){
  const listas=[];
  window.TrabakutikAndroid.setJunctions=s=>{listas[0]=JSON.parse(s)};
  window.TrabakutikAndroid.setJunctionsReves=s=>{listas[1]=JSON.parse(s)};
  const r=avisosDe(slug);
  if(!listas[0]||!listas[1])throw Error('Faltan giros del puente para '+slug);
  const l=v=>{const g=v.filter(o=>o.i>=1).sort((a,b)=>a.i-b.i);return [g.length,...g.map(tipo)].join('\n')};
  fs.writeFileSync(path.join(dir,slug+'.txt'),[r.pts.length,...r.pts.map(p=>p[0]+' '+p[1]),l(listas[0]),l(listas[1])].join('\n')+'\n');
 }
}
if(process.argv.includes('--cruces')){
 const RAMA=45,dif2=(a,b)=>Math.abs(dif(a,b));
 const T={pasos:0,cambia:0,sinAviso:0,rotondas:0,rotondaConAviso:0};const L2=[];
 for(const slug of rutas()){
  let r;try{r=avisosDe(slug)}catch(e){continue}
  if(!r.pts||r.pts.length<5)continue;
  // las rutas ya estan en cache: se vuelven a cargar los cruces de ESTA ruta (si no, salian los de la ultima)
  c.routePoints=r.pts;c.junctions=[];c.junctionsReves=null;c.crucesOsm=[];c.rotondasOsm=[];
  c.aplicaZona(zonaDe(r.pts),0,false);
  const nodos=c.crucesOsm||[],Lr=r.cum[r.cum.length-1];
  const avisos=r.ida.map(a=>({m:a.m,d:a.d})).filter(a=>a.d!=='callar');
  for(const n of nodos){
   const grupos=n[2];if(!Array.isArray(grupos))continue;
   const ramas=[];grupos.forEach((g,gi)=>g.forEach(b=>ramas.push({b,g:gi})));
   if(ramas.length<3)continue;
   // pasadas de la ruta por el nodo
   let pasada=null;const pasadas=[];
   for(let k=0;k<r.pts.length;k++){const d=dist(r.pts[k],n);if(d>12)continue;
    if(!pasada||r.cum[k]-pasada.fin>60)pasadas.push(pasada={m:r.cum[k],d,fin:r.cum[k]});else{pasada.fin=r.cum[k];if(d<pasada.d){pasada.d=d;pasada.m=r.cum[k]}}}
   for(const ps of pasadas){
    if(ps.m<30||ps.m>Lr-30)continue;
    const rr={pts:r.pts,cum:r.cum};
    const entra=bearingBetween(enM(rr,ps.m-25),enM(rr,ps.m)),sale=bearingBetween(enM(rr,ps.m),enM(rr,ps.m+25));
    const detras=(entra+180)%360;
    let atras=ramas[0];for(const x of ramas)if(dif2(x.b,detras)<dif2(atras.b,detras))atras=x;
    const resto=ramas.filter(x=>x!==atras);
    let mia=resto[0];for(const x of resto)if(dif2(x.b,sale)<dif2(mia.b,sale))mia=x;
    if(dif2(mia.b,sale)>RAMA||dif2(atras.b,detras)>RAMA)continue;   // las ramas no explican este paso
    T.pasos++;
    const giro=dif(sale,entra);
    if(mia.g!==atras.g&&Math.abs(giro)>=45){
     T.cambia++;
     if(!avisos.some(a=>Math.abs(a.m-ps.m)<=70)){T.sinAviso++;L2.push(`FALTARIA ${slug} ida km ${(ps.m/1000).toFixed(2).replace('.',',')}: cambia de camino girando ${giro>0?'derecha':'izquierda'} ${Math.round(Math.abs(giro))}° y no hay aviso a 70 m`)}
    }
   }
  }
  const rot=c.rotondasOsm||[];
  for(const q of rot){
   const ctr=[q[0],q[1]],rad=Math.max(q[2]||0,6);
   // MISMO CRITERIO QUE EL CODIGO (resuelveRotondas): la ruta se mete en el anillo (radio + 8 m) y barre
   // 45 grados o mas alrededor del centro; pasar por una calle de al lado no es cruzarla.
   let mIn=null,mOut=null,cerca=1e9,barrido=0,rumboAnt=null;
   for(let m=0;m<=Lr;m+=1){
    const pq=enM({pts:r.pts,cum:r.cum},m),d=dist(pq,ctr);
    if(d>rad+60)continue;
    if(d<cerca)cerca=d;
    if(d<=rad+10){if(mIn==null)mIn=m;mOut=m}
    if(d>rad+14){rumboAnt=null;continue}
    const rb=bearingBetween(ctr,pq);
    if(rumboAnt!==null){let dr=rb-rumboAnt;if(dr>180)dr-=360;if(dr<-180)dr+=360;barrido+=Math.abs(dr)}
    rumboAnt=rb;
   }
   if(mIn==null||cerca>rad+8||barrido<45)continue;
   T.rotondas++;
   const neto=Math.abs(giroEn({pts:r.pts,cum:r.cum},(mIn+mOut)/2,Math.max(30,(mOut-mIn)/2+30)));
   if(r.ida.some(a=>a.d!=='callar'&&a.d.accion==='rotonda'&&Math.abs(a.m-mIn)<=150)){T.rotondaConAviso++;continue}
   if(neto<25){T.rotondaRecta=(T.rotondaRecta||0)+1;continue}   // recta y sin salida conocida: se calla por diseno
   const cercaA=r.ida.filter(a=>a.d!=='callar'&&Math.abs(a.m-mIn)<=150).map(a=>a.d.accion+' '+(a.d.lado||'')).join(' + ')||'nada';
   L2.push(`ROTONDA  ${slug} ida km ${(mIn/1000).toFixed(2).replace('.',',')}: cruzada (giro ${Math.round(neto)}°, barrido ${Math.round(barrido)}°) y sin aviso de rotonda; a 150 m hay: ${cercaA}`);
  }
 }
 console.log(`\nCRUCES de OSM por los que pasan las rutas (ida) y que las ramas explican: ${T.pasos}`);
 console.log(`   de ellos, la ruta cambia de camino con giro >=45°: ${T.cambia}`);
 console.log(`   y sin aviso a 40 m (FALTARIAN): ${T.sinAviso}`);
 console.log(`ROTONDAS cruzadas (criterio del codigo): ${T.rotondas}; con aviso de rotonda: ${T.rotondaConAviso}; rectas que se callan por diseno: ${T.rotondaRecta||0}; SIN AVISO: ${T.rotondas-T.rotondaConAviso-(T.rotondaRecta||0)}`);
 for(const l of L2.slice(0,LISTA?1e9:15))console.log(l);
 // EL CANDADO DE COBERTURA: los huecos de hoy quedan apuntados; uno NUEVO impide subir.
 const BASE=path.join(RAIZ,'tests/referencia/auditoria-cruces.json');
 const ids=[...new Set(L2.filter(l=>/^(FALTARIA|ROTONDA)/.test(l)).map(l=>{const m=l.match(/^(\w+)\s+(\S+) ida km ([\d,]+)/);return m[1][0]+':'+m[2]+':'+m[3]}))].sort();
 if(process.argv.includes('--escribe-base')){
  fs.writeFileSync(BASE,JSON.stringify({nota:'Huecos conocidos de la auditoria de cruces (F: cruce sin aviso, R: rotonda sin aviso de rotonda). Los escribe scripts/auditoria-avisos.cjs --cruces --escribe-base. Solo pueden BAJAR.',huecos:ids},null,1)+'\n');
  console.log('Base escrita: '+ids.length+' huecos.');
 }
 if(process.argv.includes('--candado')){
  if(!fs.existsSync(BASE)){console.log('CANDADO: falta '+BASE);process.exit(1)}
  const antes=new Set(JSON.parse(fs.readFileSync(BASE,'utf8')).huecos);
  const nuevos=ids.filter(x=>!antes.has(x));
  for(const x of nuevos)console.log('HUECO NUEVO: '+x);
  const resueltos=[...antes].filter(x=>!ids.includes(x));
  console.log('Candado de cobertura: '+(nuevos.length?nuevos.length+' huecos nuevos':'ningun hueco nuevo')+(resueltos.length?' ('+resueltos.length+' resueltos: actualiza con --escribe-base)':''));
  process.exit(nuevos.length?1:0);
 }
 process.exit(0);
}
console.log(`Rutas ${tot.rutas} · ${tot.km.toFixed(0)} km · ${tot.avisos} avisos (ida y vuelta)`);
console.log(`LADO que contradice el giro (>=45°): ${tot.lado}`);
console.log(`RECTA, aviso con giro menor de 20°: ${tot.recta}`);
console.log(`PEGADOS, dos avisos a menos de 40 m: ${tot.pegados}`);
console.log(`SINAVISO, giro grande sin aviso a 80 m: ${tot.sinAviso}`);
if(LISTA)for(const l of lineas)console.log(l);
else for(const k of ['LADO','RECTA','PEGADOS','SINAVISO'])for(const l of lineas.filter(l=>l.startsWith(k)).slice(0,6))console.log(l);
