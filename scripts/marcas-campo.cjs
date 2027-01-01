// LAS MARCAS ✋ DEL AUTOR, COMPROBADAS CON LOS DATOS DE HOY.
//
//   node scripts/marcas-campo.cjs            lo que pasa hoy en cada marca
//   node scripts/marcas-campo.cjs --estricto sale con 1 si alguna sigue mal
//
// Cada marca dice que paso: «sobraba» (no tenia que haber aviso ahi),
// «falto» (tenia que haber uno y no hubo) o «amontonado» (hubo demasiados;
// «deja» dice cuantos bastaban, uno por defecto).
//
// Por que existe. CLAUDE.md pide que un aviso que falla se apunte ANTES de
// tocar la regla, con su fuente fechada. Las marcas que el autor hace en el
// monte son esa fuente, pero vivian en la pantalla del movil y se perdian; y
// sus rutas no siempre son de las 75 publicadas, asi que avisos-referencia.cjs
// no puede anclarlas. Aqui se guardan tal cual (tests/referencia/marcas-campo.json)
// y se miran todas de una vez: cuales ha resuelto ya un dato nuevo y cuales
// siguen vivas. Las que sigan vivas, y solo esas, pasan a cruces-revisados.json
// con lo que DEBIA hacer, que lo dice el autor.
//
// «mal-indicado» conserva el aviso. La marca solo se resuelve si hay exactamente una frase correcta.
// DOS CAMPOS OPCIONALES (27 dic 2026). «mirada»: la marca ya se estudio y se queda como esta (fecha y por que); sigue
// saliendo y contando como viva, pero aparte de las que esperan trabajo. «margen»: metros a los que un aviso es el de
// esta marca, si con los 40 de siempre se cuela otro que esta bien.
//
// El trazado no se guarda en el repositorio: los GPX de sus salidas van en
// tests/referencia/trazados/, que no se sube. Sin el GPX la marca sale como
// «sin trazado» y no se cuenta como fallo.
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {pieza}=require('../tests/pieza.cjs');
const RAIZ=path.join(__dirname,'..');
const DATOS=process.env.RUTAS_MALLABIA||path.join(RAIZ,'..','Rutas-Mallabia');
const MARCAS=path.join(RAIZ,'tests/referencia/marcas-campo.json');
const TRAZADOS=path.join(RAIZ,'tests/referencia/trazados');
// UNA MARCA NO SE APRIETA EN EL NODO. El autor la hace cuando se da cuenta,
// unos metros antes o despues: en la marca del km 2,59 de Otzarreta el aviso
// esta justo en el cruce y la marca 26 m antes. Con 25 m salia «sigue viva»
// una que esta bien. 40 m es lo que se anda en medio minuto.
const CERCA_M=40;     // un aviso a esto de la marca es el de la marca
const MIRA_M=70;      // y hasta aqui se enseña lo que hay alrededor

const mapa=fs.readFileSync(path.join(RAIZ,'src/js/02-mapa.js'),'utf8');
const geo={R:Math.PI/180};
vm.runInNewContext([mapa.match(/^const dist=.*$/m)[0],mapa.match(/^function bearingBetween\(a,b\).*$/m)[0],
 'Object.assign(this,{dist,bearingBetween})'].join('\n'),geo);
const servicio=fs.readFileSync(path.join(RAIZ,'src/js/07-servicio.js'),'utf8');
vm.runInNewContext(servicio.match(/^function versionMayor\(a,b\)\{[\s\S]*?^\}/m)[0],geo);
const {dist,bearingBetween}=geo;
const nodo={classList:{add(){},remove(){},toggle(){}},style:{setProperty(){},removeProperty(){}}};
const c=pieza('08-cruces.js',{versionMayor:geo.versionMayor,R:geo.R,dist,bearingBetween,routePoints:[],
 junctions:[],junctionsReves:null,junctionWarned:new Set(),junctionZoomOnce:new Set(),routeCumulative:[],
 crucesOsm:[],turnMarker:null,junctionActive:-1,junctionBlocked:-1,junctionZoom:null,autoZooming:false,
 $:()=>nodo,notice(){},syncNativeRoute(){},tracks:[],chosen:-1,
 window:{TrabakutikAndroid:{getAppVersion:()=>'9.9.99',setJunctions(){},setJunctionsReves(){}}}});

function hayDatos(){return fs.existsSync(path.join(DATOS,'data/cruces-zona.json'))}
let zona=null,indice=null;
function datos(){
 if(zona)return;
 zona=c.descifraZona(JSON.parse(fs.readFileSync(path.join(DATOS,'data/cruces-zona.json'),'utf8')));
 const f=path.join(DATOS,'data/cruces/indice.json');
 if(fs.existsSync(f))indice=JSON.parse(fs.readFileSync(f,'utf8'));
}
function zonaDe(pts){
 datos();
 if(!c.fueraDeZona(pts,zona.bbox)||!indice)return zona;
 const existe=new Set(indice.teselas.map(t=>t[0]+'_'+t[1])),lista=[zona];
 for(const k of c.teselasDeRuta(pts)){
  if(!existe.has(k))continue;
  const f=path.join(DATOS,'data/cruces/t_'+k+'.json');
  if(fs.existsSync(f))lista.push(c.descifraZona(JSON.parse(fs.readFileSync(f,'utf8'))));
 }
 return c.juntaZonas(lista);
}
// LA MARCA GUARDA EL TITULO DE LA RUTA, NO EL NOMBRE DEL FICHERO (29 de
// noviembre de 2026). El movil apunta «Trabakua, Goierri, Aixola y Eitzaga» y
// el fichero publicado se llama «aixola.json»: la marca salia «SIN TRAZADO» y
// no se podia comprobar, teniendo la ruta aqui al lado. El autor lo dijo asi:
// «no tengo los GPX en Mis rutas, solo en la web». Ahora, cuando no hay
// fichero con ese nombre, se busca el titulo en data/rutas.json. Va DESPUES de
// los dos caminos de siempre, para no cambiar ni una marca de las que ya se
// comprobaban: solo añade las que no se comprobaban.
let porTitulo=null;
// Las marcas llevan el titulo que tenia la ruta ese dia. Si luego cambia en la web, sin esto salen «sin trazado» y el
// candado deja de vigilarlas: a las 14 de barinagazuzen les paso del 10 al 27 de diciembre de 2026.
const TITULOS_ANTERIORES={'trabakua bajada directa a barinaga iturreta carretera vieja':'barinagazuzen'};
function slugDelTitulo(titulo){
 if(!porTitulo){
  porTitulo=new Map();
  try{
   const j=JSON.parse(fs.readFileSync(path.join(DATOS,'data/rutas.json'),'utf8'));
   for(const v of Object.values(j.es||{}))if(v&&v.n&&v.h)porTitulo.set(normaliza(v.n),String(v.h).replace('.html',''));
  }catch(e){}
 }
 return porTitulo.get(normaliza(titulo))||TITULOS_ANTERIORES[normaliza(titulo)]||null;
}
// Sin tildes, sin mayusculas y sin comas: «Galdaramiño» y «Galdaramino» son
// la misma ruta, y el movil no siempre escribe la eñe.
function normaliza(s){
 return String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
}
// El trazado: el de la ruta publicada si lo es, y si no el GPX que se haya
// dejado en tests/referencia/trazados/.
function trazado(m){
 // LA GRABACION DE LA SALIDA SIRVE AUNQUE NO ESTE LA RUTA. Es lo que el
 // autor puede mandar enseguida -la aplicacion ya la guarda- y pasa por el
 // mismo sitio. Entonces manda el PUNTO y no el kilometro, porque una
 // grabacion empieza donde le dio a grabar.
 if(m.grabacion){
  const gr=path.join(TRAZADOS,m.grabacion);
  if(!fs.existsSync(gr))return null;
  const t=fs.readFileSync(gr,'utf8');
  return [...t.matchAll(/lat="([\d.-]+)"\s+lon="([\d.-]+)"/g)].map(x=>[+x[1],+x[2]]);
 }
 const slug=String(m.ruta||'').toLowerCase();
 const fino=path.join(DATOS,'data/'+slug+'.json');
 if(fs.existsSync(fino)){
  const j=JSON.parse(fs.readFileSync(fino,'utf8')),p=j.tracks?.[0]?.points;
  if(Array.isArray(p)&&p.length>=2)return p.map(q=>[q[0],q[1]]);
 }
 const g=path.join(TRAZADOS,m.trazado||(slug+'.gpx'));
 if(!fs.existsSync(g)){
  // Ultimo recurso: la ruta esta publicada pero la marca trae su titulo.
  const otro=slugDelTitulo(m.ruta);
  if(otro){
   const f=path.join(DATOS,'data/'+otro+'.json');
   if(fs.existsSync(f)){
    const j=JSON.parse(fs.readFileSync(f,'utf8')),p2=j.tracks?.[0]?.points;
    if(Array.isArray(p2)&&p2.length>=2)return p2.map(q=>[q[0],q[1]]);
   }
  }
  return null;
 }
 const t=fs.readFileSync(g,'utf8');
 return [...t.matchAll(/lat="([\d.-]+)"\s+lon="([\d.-]+)"/g)].map(x=>[+x[1],+x[2]]);
}
const decision=j=>j.rotonda?'rotonda':j.deFrente?'de-frente'
 :j.direction==='vuelta'?(j.retorno?'da-la-vuelta':'herradura '+j.hacia)
 :j.mantente?(j.noRecto?'sigue ':'sigue-recto ')+j.direction
 :j.sigue?'sigue-curva '+j.direction:j.curvaNueva?'curva '+j.direction
 :j.cruce===false?'curva-cerrada '+j.direction:'gira '+j.direction;

if(!hayDatos()){
 console.log('AVISO: no estan los datos de Rutas-Mallabia en '+DATOS+' (o RUTAS_MALLABIA=<ruta>). No se ha comprobado nada.');
 process.exit(2);
}
const {marcas}=JSON.parse(fs.readFileSync(MARCAS,'utf8'));
marcas.push(...JSON.parse(fs.readFileSync(path.join(RAIZ,'tests/referencia/ramales-garai.json'),'utf8')).marcas);
const cache=new Map();
let vivas=0,miradas=0,resueltas=0,sinTrazado=0;
const estado={};
for(const m of marcas){
 const id=marcas.indexOf(m)+':'+m.ruta+'|'+m.fecha;estado[id]='sin';
 const clave=m.grabacion||m.trazado||m.ruta;
 if(!cache.has(clave)){
  const pts=trazado(m);
  if(!pts)cache.set(clave,null);
  else{
   // las correcciones por ruta (data/avisos-manuales.json) valen igual que en la pagina
   if(process.argv.includes('--oficial'))c.ramalesOficiales=JSON.parse(fs.readFileSync(path.join(RAIZ,'data/ramales-ign.json'),'utf8')).ramales,c.apartesDePrueba=globalThis.apartesDePrueba=true;   // como la Pro
 try{c.avisosManuales=JSON.parse(fs.readFileSync(path.join(RAIZ,'data/avisos-manuales.json'),'utf8'))}catch(e){}
   const slugM=m.grabacion?null:(slugDelTitulo(m.ruta)||String(m.ruta||'').toLowerCase());
   c.tracks=slugM?[{href:slugM+'.html'}]:[];c.chosen=slugM?0:-1;
   c.routePoints=pts;c.junctions=[];c.junctionsReves=null;c.crucesOsm=[];c.rotondasOsm=[];
   c.aplicaZona(zonaDe(pts),0,false);
   const cum=[0];for(let k=1;k<pts.length;k++)cum[k]=cum[k-1]+dist(pts[k-1],pts[k]);
   // AL REVES SE USAN LOS AVISOS CALCULADOS AL REVES, como hace la
   // aplicacion: en un cruce no vale darle la vuelta al lado, porque al
   // reves llegas por otra rama. Sin esto, las marcas que el autor hizo
   // haciendo la ruta al reves -tres de las del 24 de noviembre de 2026- se
   // comprobaban contra los avisos de la ida y no valian para nada. Los dos
   // listados llevan el «along» medido en la ida, asi que el kilometro de la
   // marca sirve igual para los dos.
   const suelta=l=>l.map(j=>({m:j.along,t:decision(j),frase:j.frase,g:j.angle,nodo:!!j.nodo}));
   cache.set(clave,{pts,cum,avisos:suelta(c.junctions),avisosReves:c.junctionsReves?suelta(c.junctionsReves):null});
  }
 }
 const r=cache.get(clave);
 // EL CANDADO NO SE FIA DE LO QUE SALE SIN EL GPX DEL AUTOR (9 dic 2026). Una marca que nombra su propio GPX
 // («trazado» o «grabacion»), que no se sube, y que aqui no esta, se mira con la ruta PUBLICADA por el titulo. Eso sirve
 // para ver que pasa, pero no es lo mismo que con su recorrido: la de Aixola del 24 de noviembre salia «resuelta» en la
 // maquina que tiene el GPX y «viva» en las que no. Esas marcas se ensenan, y no cuentan para el candado.
 const gpxQueFalta=(m.grabacion&&!fs.existsSync(path.join(TRAZADOS,m.grabacion)))
  ||(!m.grabacion&&m.trazado&&!fs.existsSync(path.join(TRAZADOS,m.trazado))&&!fs.existsSync(path.join(DATOS,'data/'+String(m.ruta||'').toLowerCase()+'.json')));
 // TRES CLASES DE MARCA, no dos. «sobraba» quiere cero avisos ahi, «falto»
 // quiere uno, y «amontonado» quiere UNO en vez de los cuatro o cinco que
 // soltó: el aviso era bueno, la repeticion no. Sin esta tercera clase, el
 // enlace de Osma del 23 de noviembre de 2026 salia «SIGUE» con el aviso ya
 // arreglado, porque seguia habiendo uno, que es justo lo que se queria.
 // Una marca contada de viva voz no trae kilometro: se apunta igual, que es
 // la fuente fechada, y se dice que falta el dato en vez de escribir «null».
 const cabeza=m.ruta+((m.grabacion||m.porPunto)?' (por el punto, en tu grabacion)':Number.isFinite(m.km)?' km '+String(m.km).replace('.',','):' (sin kilometro)')+' · '+(
  m.que==='mal-indicado'?'mal indicado «'+m.aviso+'»':
  m.que==='sobraba'?'sobraba «'+m.aviso+'»':
  m.que==='amontonado'?'se amontonaron '+(m.veces||'varios')+' avisos «'+m.aviso+'» (bastaba '+(m.deja||1)+')':
  'faltó un aviso')+' · '+m.fecha;
 if(!r){sinTrazado++;console.log('\n'+cabeza+'\n   SIN TRAZADO · deja el GPX en tests/referencia/trazados/'+(m.trazado||''));continue}
 // EL KILOMETRO MANDA, NO EL PUNTO. En una ruta circular -la de Otzarreta
 // vuelve al parking- el punto mas cercano de una marca del km 7,45 cae en el
 // km 0,09, que es el mismo sitio del suelo pero la otra punta del recorrido,
 // y ahi los avisos son otros. El kilometro lo da la aplicacion y es el bueno;
 // el punto sirve para comprobar que la ruta es esa y no otra.
 // CON UNA GRABACION MANDA EL PUNTO, NO EL KILOMETRO. El kilometro de la
 // marca es el avance sobre la RUTA, y una grabacion empieza donde el autor
 // le dio a grabar: los dos numeros no son el mismo. Con «porPunto» se busca
 // el sitio por las coordenadas, que en una grabacion de su salida son
 // exactas (se comprobo el 24 de noviembre de 2026: sus dos marcas de Aixola
 // caian a 0 y 1 m del trazado). En una ruta sigue mandando el kilometro,
 // que en un circuito es lo unico que distingue la ida de la vuelta.
 // Una marca contada de viva voz no trae punto: se dice y se sigue, que
 // reventar por eso se lleva por delante el informe de todas las demas.
 // EL PUNTO DE UNA MARCA NO SE SUBE (29 de noviembre de 2026). Las
 // coordenadas del autor no van en nada que se publique -es su regla de
 // siempre- y este fichero SI se sube: el 25 de noviembre se bloqueo un
 // commit por eso y al mirarlo habia ya 14 marcas con las suyas dentro.
 // Ahora cada marca guarda «iPunto»: el INDICE de su punto dentro de SU
 // trazado. Sin el GPX -que no se sube- un numero de punto no dice donde esta
 // nadie, y con el situa exactamente igual que las coordenadas. Se comprobo
 // marca por marca: las 21 dicen lo mismo que decian.
 const punto=Array.isArray(m.lugar)&&m.lugar.length>=2?m.lugar
   :(Number.isInteger(m.iPunto)&&m.iPunto>=0&&r.pts[m.iPunto]?r.pts[m.iPunto]:null);
 if(!punto&&!Number.isFinite(m.km)){
  sinTrazado++;
  console.log('\n'+cabeza+'\n   SIN PUNTO NI KILOMETRO · no se puede situar; hace falta que la marque con ✋');
  continue;
 }
 let mejor=null,aqui;
 if(!punto){
  aqui=Math.max(0,Math.min(r.cum[r.cum.length-1],m.km*1000));
  let k=0;while(k<r.cum.length-1&&r.cum[k]<aqui)k++;
  mejor={d:0,k};
 }else if(m.grabacion||m.porPunto){
  for(let k=0;k<r.pts.length;k++){const d=dist(punto,r.pts[k]);if(!mejor||d<mejor.d)mejor={d,k}}
  aqui=mejor?r.cum[mejor.k]:0;
 }else{
  aqui=Math.max(0,Math.min(r.cum[r.cum.length-1],m.km*1000));
  for(let k=0;k<r.pts.length;k++){
   if(Math.abs(r.cum[k]-aqui)>MIRA_M)continue;
   const d=dist(punto,r.pts[k]);if(!mejor||d<mejor.d)mejor={d,k};
  }
 }
 if(!mejor){
  sinTrazado++;
  console.log('\n'+cabeza+'\n   ESE KILOMETRO NO EXISTE EN ESTE TRAZADO · ¿es otra ruta?');
  continue;
 }
 // Una marca hecha estando FUERA de la ruta queda lejos del trazado, y no por
 // eso vale menos: el kilometro que da la aplicacion es el avance sobre la
 // ruta, que es con lo que se calculan los avisos. Se dice y se sigue.
 // EL KILOMETRO DICE POR QUE PASADA VAS; EL SITIO EXACTO LO MANDA EL PUNTO.
 // El kilometro lo mide la aplicacion sobre la ruta tal y como la cargo, y
 // aqui se vuelve a medir: salen ochenta metros de diferencia en una ruta de
 // 19 km, y con eso la marca de Aixola del 24 de noviembre de 2026 salia
 // «sin aviso a 40 m» cuando tenia uno a CUATRO. Asi que el kilometro se usa
 // para elegir la pasada -que en un circuito es lo unico que la distingue- y
 // desde ahi se mira donde cae de verdad el punto.
 if(punto&&mejor.d<=CERCA_M)aqui=r.cum[mejor.k];
 // «desvioM» es lo que distaba la marca del trazado, guardado aparte porque
 // el indice de «iPunto» cae SOBRE el trazado y esa distancia se perderia.
 const lejos=Number.isFinite(m.desvioM)?m.desvioM:(punto?mejor.d:0);
 const fuera=lejos>CERCA_M?' · la marca se hizo a '+lejos.toFixed(0)+' m del trazado (ibas fuera de la ruta)':'';
 const lista=(m.sentido<0&&r.avisosReves)?r.avisosReves:r.avisos;
 const cerca=lista.filter(a=>Math.abs(a.m-aqui)<=MIRA_M);
 // «lado» en una marca de FALTO (16 dic 2026, Elorrio): faltó la DERECHA y a 25 m había dos
 // izquierdas; sin el lado, cualquier aviso cercano la daba por resuelta.
 const radio=Number.isFinite(m.margen)?m.margen:CERCA_M;
 const suyo=cerca.filter(a=>Math.abs(a.m-aqui)<=radio&&!(m.que==='falto'&&m.lado&&!String(a.t).includes(m.lado)));
 const bien=m.que==='mal-indicado'?!!m.esperada&&suyo.length===1&&suyo[0].frase===m.esperada
  :m.que==='sobraba'?!suyo.length
  :m.que==='amontonado'?(suyo.length>0&&suyo.length<=(m.deja||1))
  :!!suyo.length;
 if(bien)resueltas++;else{vivas++;if(m.mirada)miradas++}
 estado[id]=gpxQueFalta?'sin':bien?'resuelta':'viva';
 console.log('\n'+cabeza+fuera);
 console.log('   hoy: '+(bien?'RESUELTA':'SIGUE')+(suyo.length?' · '+suyo.length+' aviso'+(suyo.length>1?'s':'')+': '+suyo.map(a=>'«'+(m.que==='mal-indicado'&&a.frase?a.frase:a.t)+' '+Math.round(a.g)+'°»').join(', '):' · sin aviso a '+radio+' m'));
 if(!bien&&m.mirada)console.log('   YA MIRADA, se queda asi · '+m.mirada);
 if(gpxQueFalta)console.log('   (falta su GPX en tests/referencia/trazados/: esto es con la ruta publicada y no cuenta para el candado)');
 for(const a of cerca)if(!suyo.includes(a))
  console.log('      (cerca, a '+(a.m-aqui>0?'+':'')+Math.round(a.m-aqui)+' m: '+a.t+' '+Math.round(a.g)+'°'+(a.nodo?', nodo de OSM':', forma del track')+')');
}
console.log('\nMarcas: '+resueltas+' resueltas, '+vivas+' siguen vivas ('+miradas+' ya miradas, se quedan asi; '+(vivas-miradas)+' pendientes), '+sinTrazado+' sin trazado (de '+marcas.length+')');
if(vivas&&process.argv.includes('--estricto'))process.exit(1);
// EL CANDADO: LO RESUELTO NO SE PUEDE ESTROPEAR (3 dic 2026, el autor: «arreglamos y rompemos por
// otro lado durante semanas»). Una marca que hoy esta RESUELTA queda apuntada en
// tests/referencia/marcas-estado.json; si un cambio la deja viva otra vez, esto sale con 1 y no se
// sube. Las vivas pueden seguir vivas (eso es trabajo pendiente), lo resuelto no puede volver atras.
//   --candado        comprueba contra el fichero
//   --escribe-estado apunta el estado de hoy (solo cuando se ha MEJORADO a proposito)
const ESTADO=path.join(RAIZ,'tests/referencia/marcas-estado.json');
if(process.argv.includes('--escribe-estado')){
 // Escribir el estado donde falta el GPX del autor no borra lo que ya se sabia de esa marca, resuelta o viva.
 if(fs.existsSync(ESTADO)){const previo=JSON.parse(fs.readFileSync(ESTADO,'utf8')).estado||{};for(const id of Object.keys(estado))if(estado[id]==='sin'&&previo[id])estado[id]=previo[id];}
 fs.writeFileSync(ESTADO,JSON.stringify({nota:'Lo escribe scripts/marcas-campo.cjs --escribe-estado. No se edita a mano.',estado},null,1)+'\n');
 console.log('Estado escrito: '+Object.values(estado).filter(x=>x==='resuelta').length+' resueltas.');
}
if(process.argv.includes('--candado')){
 if(!fs.existsSync(ESTADO)){console.log('CANDADO: falta '+ESTADO+' (escribelo con --escribe-estado).');process.exit(1)}
 const antes=JSON.parse(fs.readFileSync(ESTADO,'utf8')).estado;
 let rotas=0,noComprobables=0;
 for(const [id,e] of Object.entries(antes))if(e==='resuelta'&&estado[id]==='sin')noComprobables++;
 for(const [id,e] of Object.entries(antes))if(e==='resuelta'&&estado[id]!=='resuelta'&&estado[id]!=='sin'){rotas++;console.log('CANDADO ROTO: la marca «'+id+'» estaba resuelta y hoy '+(estado[id]||'no existe'))}
 if(noComprobables)console.log('Candado de marcas: '+noComprobables+' marcas resueltas no se pueden comprobar aqui (falta su GPX o su ruta); no cuentan.');
 console.log('Candado de marcas: '+(rotas?rotas+' resueltas que han vuelto atras':'ninguna resuelta ha vuelto atras'));
 if(rotas)process.exit(1);
}
