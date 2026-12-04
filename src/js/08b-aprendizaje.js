'use strict';
// Observación local optativa. No devuelve instrucciones ni altera el GPX.
const APRENDIZAJE_CLAVE='trabakutik.aprendizaje.v2';
function creaMemoriaCruces(storage){
 const LIMITE=500,PAUSA=120000;
 const punto=p=>Array.isArray(p)&&p.length>=2&&Number.isFinite(p[0])&&Number.isFinite(p[1])&&Math.abs(p[0])<=90&&Math.abs(p[1])<=180;
 const clave=p=>p.slice(0,2).map(x=>x.toFixed(5)).join(',');
 const carga=()=>{
  try{const x=JSON.parse(storage.getItem(APRENDIZAJE_CLAVE)||'null');
   if(x&&x.v===2&&Array.isArray(x.cruces))return {v:2,activo:x.activo===true,cruces:x.cruces.filter(c=>c&&typeof c.id==='string'&&Number.isFinite(c.ultimo)&&Number.isSafeInteger(c.pasos)&&Number.isSafeInteger(c.alternativos)).slice(0,LIMITE)};
  }catch(e){}
  return {v:2,activo:false,cruces:[]};
 };
 const guarda=x=>{try{storage.setItem(APRENDIZAJE_CLAVE,JSON.stringify(x));return true}catch(e){return false}};
 let memoria=carga();
 function activar(si){const x={...memoria,activo:si===true};if(!guarda(x))return false;memoria=x;return true}
 function borrar(){const x={v:2,activo:memoria.activo,cruces:[]};if(!guarda(x))return false;memoria=x;return true}
 function observa(e){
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
  const c={id,ultimo:e.t,pasos:(previo?.pasos||0)+(n===1?1:0),alternativos:(previo?.alternativos||0)+(n<0?1:0),ultimoRamal:observado};
  const x={...memoria,cruces:[c,...memoria.cruces.filter(v=>v.id!==id)].slice(0,LIMITE)};
  if(!guarda(x))return false;memoria=x;return true;
 }
 function resumen(){return {activo:memoria.activo,cruces:memoria.cruces.map(c=>({...c}))}}
 return {activar,borrar,observa,resumen};
}
let memoriaCrucesLocal=null;
function aprendizajeLocal(){
 if(!memoriaCrucesLocal){try{memoriaCrucesLocal=creaMemoriaCruces(localStorage)}catch(e){return null}}
 return memoriaCrucesLocal;
}
function observaRamalLocal(cruce,confirmado,sentido,precision,t,real,simulado){
 try{if(cruce&&confirmado)aprendizajeLocal()?.observa({ramales:cruce.ramales,entrada:cruce.ramales?.entrada,confirmado,sentido,precision,t,real,simulado})}catch(e){}
}
if(typeof module==='object'&&module.exports)module.exports={creaMemoriaCruces};
