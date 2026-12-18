'use strict';

// ADAPTADOR HACIA EL MOTOR YA PROBADO EN trabakutik-navegacion (vendorizado
// en vendor/trabakutik-navegacion-nucleo/, ver ORIGEN.md). clasificaCruce
// llega como global: en la página real porque geometria.js y cruces.js se
// cargan antes con su propio <script src> (ver nuevo.plantilla.html); en
// las pruebas de esta pieza porque el arnés se lo deja en globalThis, igual
// que ya se hace con dist/bearingBetween para el resto de 08-cruces.js.
//
// Solo se usa para REFINAR una decisión de «gira» que decideCruce() YA ha
// tomado por su cuenta -nunca para crear un aviso donde hoy hay silencio,
// ni para callar uno donde hoy se habla-. Medido (3 dic 2026, sobre las 77
// rutas publicadas): nucleo y el código actual tienen una diferencia de
// fondo - nucleo solo avisa si hay una alternativa real entre la que
// elegir; el código actual avisa también cuando el propio camino gira,
// aunque no haya ninguna otra rama (la lección de Berriz, 24 nov 2026, y
// sus respaldos: girosEnNodo, detectaCurvasDelTrack, el «sinRamas» por
// ángulo del track). Forzar la filosofía de nucleo ahí habría apagado
// avisos reales en el 7,9% de los nodos medidos. Por eso: nucleo solo
// entra a CONFIRMAR y AFINAR el lado y el ángulo de un giro que
// decideCruce() ya decidió decir por sí solo -su caso bien probado-, nunca
// a decidir si se habla o se calla.
//
// Ramas del mismo grupo (camino físico) que la de llegada no son una
// alternativa real para nucleo -no tiene el concepto de «grupo»-, así que
// se quitan antes de preguntarle, salvo la propia rama de llegada (si no,
// nucleo no tendría con qué encajar el rumbo de llegada).
function refinaConNucleo(cruce,ramas,atras,entra,sale){
 try{
  const paraNucleo=ramas.filter(x=>x===atras||x.g!==atras.g);
  if(paraNucleo.length<2)return null;
  const cruceN={
   punto:{lat:cruce[0],lon:cruce[1]},
   rotonda:!!cruce.esRotonda,
   ramas:paraNucleo.map(x=>{
    const i=ramas.indexOf(x);
    const clase=Array.isArray(cruce.clases)?cruce.clases[i]:null;
    return {
     rumbo:x.r,
     tipo:clase===1?'carretera':clase===2?'calle':'pista',
     sentido:Array.isArray(cruce.prohibidas)&&cruce.prohibidas[i]?'prohibida':'ambos',
    };
   }),
  };
  const resultado=clasificaCruce(cruceN,entra,sale);
  if(resultado.accion!=='gira')return null;
  return {lado:resultado.lado,grados:Math.round(Math.abs(resultado.angulo))};
 }catch(e){
  return null; // ninguna rama encaja dentro de la tolerancia de nucleo: se queda la decision de hoy, tal cual.
 }
}

if(typeof module==='object')module.exports={refinaConNucleo};
