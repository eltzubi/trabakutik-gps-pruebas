'use strict';
// Observación local optativa. No devuelve instrucciones ni altera el GPX.
const APRENDIZAJE_CLAVE='trabakutik.aprendizaje.v2';
// Segunda opinión geométrica, exclusivamente diagnóstica. No modifica avisos.
// Los rumbos se comparan respecto a la entrada física, no al norte.
function opinionRamalLocal(entrada,ramales){
 const valida=p=>Array.isArray(p)&&p.length>=2&&Number.isFinite(p[0])&&Number.isFinite(p[1])&&Math.abs(p[0])<=90&&Math.abs(p[1])<=180;
 if(!valida(entrada)||!Array.isArray(ramales)||ramales.length<3||!ramales.every(valida))return 'indeterminado';
 const o=ramales[0],escala=Math.cos(o[0]*Math.PI/180);
 const vector=p=>[(p[1]-o[1])*111195*escala,(p[0]-o[0])*111195];
 const e=vector(entrada),v=ramales.slice(1).map(vector);
 if([e,...v].some(p=>Math.hypot(...p)<8))return 'indeterminado';
 const rumbo=p=>Math.atan2(p[0],p[1])*180/Math.PI;
 const norma=x=>((x+180)%360+360)%360-180;
 const llegada=rumbo([-e[0],-e[1]]),a=norma(rumbo(v[0])-llegada);
 const otras=v.slice(1).map(p=>norma(rumbo(p)-llegada));
 // Si dos salidas son casi paralelas, la geometría no basta.
 if(otras.some(b=>Math.abs(norma(b-a))<8))return 'indeterminado';
 if(Math.abs(a)>=150)return 'indeterminado'; // retorno o herradura: requiere topología
 if(Math.abs(a)>=45)return a<0?'gira_izquierda':'gira_derecha';
 const compiten=otras.filter(b=>Math.abs(b)<=70&&Math.abs(norma(b-a))<=65);
 if(!compiten.length)return 'indeterminado';
 if(Math.abs(a)<=8&&compiten.every(b=>Math.abs(b)>=35))return 'indeterminado';
 if(compiten.every(b=>b>a))return 'mantente_izquierda';
 if(compiten.every(b=>b<a))return 'mantente_derecha';
 return 'indeterminado';
}
// Compara la maniobra prevista, no una locución realmente oída.
// Las curvas y rotondas quedan fuera de esta opinión puramente geométrica.
function comparaRamalLocal(turn,opinion){
 if(!turn||turn.rotonda||turn.retorno||turn.deFrente||turn.cruce===false||opinion==='indeterminado')return 'no_comparable';
 const lado=turn.direction;
 if(lado!=='izquierda'&&lado!=='derecha')return 'no_comparable';
 const previsto=(turn.mantente?'mantente_':'gira_')+lado;
 if(opinion===previsto)return 'coincide';
 if(!/^(gira|mantente)_(izquierda|derecha)$/.test(opinion))return 'no_comparable';
 return opinion.endsWith('_'+lado)?'diferencia_tipo':'diferencia_lado';
}
function creaMemoriaCruces(storage,activarInicial=false){
 const LIMITE=500,PAUSA=120000;
 const punto=p=>Array.isArray(p)&&p.length>=2&&Number.isFinite(p[0])&&Number.isFinite(p[1])&&Math.abs(p[0])<=90&&Math.abs(p[1])<=180;
 const clave=p=>p.slice(0,2).map(x=>x.toFixed(5)).join(',');
 const carga=()=>{
  try{const bruto=storage.getItem(APRENDIZAJE_CLAVE);
   if(bruto==null&&activarInicial){
    const inicial={v:2,activo:true,cruces:[]};
    storage.setItem(APRENDIZAJE_CLAVE,JSON.stringify(inicial));
    return inicial;
   }
   const x=JSON.parse(bruto||'null');
   if(x&&x.v===2&&Array.isArray(x.cruces))return {v:2,activo:x.activo===true,cruces:x.cruces.filter(c=>c&&typeof c.id==='string'&&Number.isFinite(c.ultimo)&&Number.isSafeInteger(c.pasos)&&Number.isSafeInteger(c.alternativos)).slice(0,LIMITE)};
  }catch(e){}
  return {v:2,activo:false,cruces:[]};
 };
 const guarda=x=>{try{storage.setItem(APRENDIZAJE_CLAVE,JSON.stringify(x));return true}catch(e){return false}};
 let memoria=carga();
 function activar(si){const x={...memoria,activo:si===true};if(!guarda(x))return false;memoria=x;return true}
 function borrar(){const x={v:2,activo:memoria.activo,cruces:[]};if(!guarda(x))return false;memoria=x;return true}
 function observa(e,exigeEscritura=false){
  if(!memoria.activo||!e||e.real!==true||e.simulado!==false||!Number.isFinite(e.precision)||e.precision<=0||e.precision>12||!Number.isFinite(e.t)||e.t<=0||![1,-1].includes(e.sentido))return false;
  const r=e.ramales,n=e.confirmado;
  if(!Array.isArray(r)||r.length<3||!Number.isInteger(n)||!(n===1||n<=-2)||Math.abs(n)>=r.length||!r.every(punto))return false;
  // El ramal previsto forma parte de la identidad; el mismo nodo puede
  // representar maniobras distintas. No se guarda el recorrido del usuario.
  if(!punto(e.entrada)||clave(e.entrada)===clave(r[0])||clave(e.entrada)===clave(r[1]))return false;
  const id=clave(r[0])+'|'+clave(e.entrada)+'|'+clave(r[1]);
  const previo=memoria.cruces.find(c=>c.id===id);
  if(previo&&e.t-previo.ultimo<PAUSA)return false;
  const observado=clave(r[Math.abs(n)]);
  const opinion=opinionRamalLocal(e.entrada,r);
  const comparacion=comparaRamalLocal(e.maniobra,opinion);
  const c={id,ultimo:e.t,opinion,comparacion,pasos:(previo?.pasos||0)+(n===1?1:0),alternativos:(previo?.alternativos||0)+(n<0?1:0),ultimoRamal:observado};
  const x={...memoria,cruces:[c,...memoria.cruces.filter(v=>v.id!==id)].slice(0,LIMITE)};
  if(!guarda(x)){
   if(exigeEscritura)throw Error('No se pudo guardar la observación');
   return false;
  }
  memoria=x;return true;
 }
 function resumen(){return {activo:memoria.activo,cruces:memoria.cruces.map(c=>({...c}))}}
 // Informe explícito: sin fechas de paso, sin GPX, sin identidad del usuario.
 function informe(){
  const cruces=memoria.cruces.map(c=>({id:c.id,pasos:c.pasos,alternativos:c.alternativos,opinion:c.opinion||'indeterminado',comparacion:c.comparacion||'no_comparable'}));
  const discrepancias=cruces.filter(c=>c.comparacion==='diferencia_lado'||c.comparacion==='diferencia_tipo');
  return {version:2,total:cruces.length,pasos:cruces.reduce((n,c)=>n+c.pasos+c.alternativos,0),discrepancias};
 }
 return {activar,borrar,observa,resumen,informe};
}
let memoriaCrucesLocal=null;
function puenteObservacionCruces(){
 const app=typeof window==='undefined'?null:window.TrabakutikAndroid;
 return app?.esAprendizajePrueba?.()===true
  &&typeof app.activaObservacionCruces==='function'
  &&typeof app.borraObservacionCruces==='function'
  &&typeof app.observacionesCrucesPendientes==='function'
  &&typeof app.confirmaObservacionesCruces==='function'?app:null;
}
// Los desvios con vuelta del servicio (DesvioConVuelta.java) van a la lista de marcas ✋ como
// «falto un aviso» automatica; si la pagina aun no sabe apuntarlos, se dejan en la cola.
function importaObservacionesCruces(memoria,puente,apunta){
 const pendientes=JSON.parse(puente.observacionesCrucesPendientes());
 const alApuntar=apunta||(typeof apuntaDesvio==='function'?apuntaDesvio:null);
 let hasta=0;
 for(const evento of pendientes){
  if(evento&&evento.tipo==='desvio'){
   if(!alApuntar)break;
   alApuntar(evento);
  }else memoria.observa(evento,true);
  hasta=evento.seq;
 }
 if(hasta>0)puente.confirmaObservacionesCruces(hasta);
}
function aprendizajeLocal(){
 // La web y la APK publica no tienen memoria de cruces: es solo de la APK de
 // aprendizaje (separado el 5 dic 2026).
 if(!puenteObservacionCruces())return null;
 try{
  if(!memoriaCrucesLocal){
   const puente=puenteObservacionCruces();
   memoriaCrucesLocal=creaMemoriaCruces(localStorage,!!puente);
   if(puente&&!puente.activaObservacionCruces(memoriaCrucesLocal.resumen().activo))memoriaCrucesLocal.activar(false);
  }
  const puente=puenteObservacionCruces();
  if(puente&&memoriaCrucesLocal.resumen().activo)importaObservacionesCruces(memoriaCrucesLocal,puente);
 }catch(e){}
 return memoriaCrucesLocal;
}
function activaAprendizajeLocal(activo){
 const m=aprendizajeLocal();
 if(!m)return false;
 const puente=puenteObservacionCruces();
 if(!activo&&puente&&!puente.activaObservacionCruces(false))return false;
 if(!m.activar(activo))return false;
 if(activo&&puente&&!puente.activaObservacionCruces(true)){m.activar(false);return false}
 return true;
}
function borraAprendizajeLocal(){
 const m=aprendizajeLocal(),puente=puenteObservacionCruces();
 return !!m&&(!puente||puente.borraObservacionCruces())&&m.borrar();
}
function observaRamalLocal(cruce,confirmado,sentido,precision,t,real,simulado){
 try{if(cruce&&confirmado&&!puenteObservacionCruces())aprendizajeLocal()?.observa({maniobra:cruce,ramales:cruce.ramales,entrada:cruce.ramales?.entrada,confirmado,sentido,precision,t,real,simulado})}catch(e){}
}
if(typeof module==='object'&&module.exports)module.exports={creaMemoriaCruces,opinionRamalLocal,comparaRamalLocal,importaObservacionesCruces};
