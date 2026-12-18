
// Los titulos de verdad de cada ruta. Sin esto la lista enseñaba el nombre
// del archivo —«zengotitagarai», «askakosantakataline»— y no se sabia de que
// ruta se trataba. Salen de data/rutas.json, que escribe el build de la web
// y pesa 15 kB. Va aparte de trailhead.json a proposito: ese ya son 500 kB y
// lo baja todo el que abre el mapa.
// toName es el unico sitio que hay que tocar: de el beben la lista, el
// titulo de arriba y el buscador, que asi busca por palabras de verdad
// («Garai», «dolmenes») y no por trozos del nombre del archivo.
// PAGINA PRO EN LA APP PUBLICA (18 dic 2026): nuevo-pro.html es el aspecto de la Pro servido junto a
// nuevo.html. Ahi el menu nuevo se enciende aunque la APK no sea la de pruebas.
function paginaPro(){return typeof location!=='undefined'&&/\/nuevo-pro\.html$/.test(location.pathname||'')}
let nombresDeRuta={},datosDeRuta={};
// Buscar sin tildes, como el buscador de la web (src/js/filters.js). Hasta
// ahora daba igual porque se buscaba sobre el nombre del archivo, que no
// lleva ninguna; con los titulos de verdad «dolmen» no encontraba
// «los dolmenes» y «Arandono» no encontraba «Arandono».
const sinTildes=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();

const nombresEU=new Map(),aliasGuardadas=new Map();
function claveBusqueda(s){
 return sinTildes(String(s||'')).replace(/[^a-z0-9]+/g,' ').trim();
}
function indexaIdiomas(es,eu){
 nombresEU.clear();aliasGuardadas.clear();
 for(const [id,r] of Object.entries(es)){
  const nombre=eu?.[id]?.n;
  if(!nombre||!r?.n||!r.h)continue;
  nombresEU.set(r.h,nombre);
  for(const n of [r.n,nombre]){
   const k=claveBusqueda(n);
   aliasGuardadas.set(k,aliasGuardadas.has(k)&&aliasGuardadas.get(k)!==r.h?null:r.h);
  }
 }
}
function coincideNombre(nombre,q){
 const texto=claveBusqueda(nombre),consulta=claveBusqueda(q);
 if(!consulta)return !q.trim();
 return consulta.split(' ').every(p=>texto.includes(p))||
  texto.replace(/ /g,'').includes(consulta.replace(/ /g,''));
}
function resultadoRuta(t,q){
 const es=toName(t),eu=nombresEU.get(t.href);
 if(!q||coincideNombre(es,q))return es;
 if(eu&&coincideNombre(eu,q))return eu;
 return null;
}
function buscaGuardada(nombre,q){
 if(coincideNombre(nombre,q))return true;
 const href=aliasGuardadas.get(claveBusqueda(nombre.replace(/\.(gpx|kml)$/i,'')));
 return !!href&&!!resultadoRuta({href},q);
}

if(window.TrabakutikAndroid)document.documentElement.classList.add('android-app');
const enLaApp=!!window.TrabakutikAndroid;
// Un «intent://» de Android: si la app esta instalada, la abre con la ruta
// puesta; si no, Chrome se va solo al S.browser_fallback_url, que es la
// pagina de descarga. Un toque y, o navegas, o te la bajas.
function enlaceApp(slug){
 const BASE_GPS='https://eltzubi.github.io/trabakutik-gps-pruebas/';   // solo se usa aqui
 return 'intent://navegar?ruta='+encodeURIComponent(slug)
  +'#Intent;scheme=trabakutikgps;package=com.trabakutik.gps;S.browser_fallback_url='
  +encodeURIComponent(BASE_GPS+'instalar.html')+';end';
}
// Si llegas desde «Navegar esta ruta» de la web -o sea, con ?ruta= y fuera
// de la app- en un Android, no tiene sentido ensenar un mapa que no puede
// navegar: salta la aplicacion, o la descarga. Lo pidio el autor. Solo una
// vez por pestaña, para no atrapar a quien vuelva aposta al navegador, y
// solo en Android: en un ordenador el intent:// no existe.
(function(){
 if(enLaApp||!/Android/i.test(navigator.userAgent))return;
 const slug=new URLSearchParams(location.search).get('ruta');
 if(!slug||!/^[a-z0-9_-]+$/i.test(slug))return;
 try{if(sessionStorage.getItem('trabakutik-salto'))return;
     sessionStorage.setItem('trabakutik-salto','1');}catch(e){}
 location.replace(enlaceApp(slug));
})();
const $=id=>document.getElementById(id),R=Math.PI/180,toName=t=>nombresDeRuta[t.href]||t.href.replace(/\.html$/,'').replace(/[-_]/g,' '),fmt=m=>m>=1000?(m/1000).toFixed(2).replace('.',',')+' km':Math.round(m)+' m';
// Cifra de la ficha en tres partes (signo, numero, unidad) para pintar la unidad
// pequeña. pre+num+uni es siempre el texto original.
const partesCifra=t=>{const m=/^([^\d]*?)(\d[\d.,:]*)(.*)$/.exec(typeof t==='string'?t:'');return m?{pre:m[1],num:m[2],uni:m[3]}:null};
// ---------------------------------------------------------------------

// Para las pruebas: en la pagina «module» no existe y esto no hace nada. El
// estado se exporta con accesores, que leen y escriben la variable de verdad.
if(typeof module==='object'&&module&&module.exports){
 module.exports={indexaIdiomas,resultadoRuta,buscaGuardada,enlaceApp,sinTildes,toName,fmt,enLaApp,partesCifra};
 Object.defineProperties(module.exports,{
  nombresDeRuta:{get:()=>nombresDeRuta,set:v=>{nombresDeRuta=v},enumerable:true},
  datosDeRuta:{get:()=>datosDeRuta,set:v=>{datosDeRuta=v},enumerable:true}});
}
