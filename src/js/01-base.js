
// Los titulos de verdad de cada ruta. Sin esto la lista enseñaba el nombre
// del archivo —«zengotitagarai», «askakosantakataline»— y no se sabia de que
// ruta se trataba. Salen de data/rutas.json, que escribe el build de la web
// y pesa 15 kB. Va aparte de trailhead.json a proposito: ese ya son 500 kB y
// lo baja todo el que abre el mapa.
// toName es el unico sitio que hay que tocar: de el beben la lista, el
// titulo de arriba y el buscador, que asi busca por palabras de verdad
// («Garai», «dolmenes») y no por trozos del nombre del archivo.
let nombresDeRuta={},datosDeRuta={};
// Buscar sin tildes, como el buscador de la web (src/js/filters.js). Hasta
// ahora daba igual porque se buscaba sobre el nombre del archivo, que no
// lleva ninguna; con los titulos de verdad «dolmen» no encontraba
// «los dolmenes» y «Arandono» no encontraba «Arandono».
const sinTildes=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();

const titulosRuta=new Map();
function claveRuta(texto){
 return sinTildes(texto).replace(/[-‐‑–—]+/g,' ').replace(/\s+/g,' ').trim()
  .replace(/\b(?:ur ?j?auzi(?:ak?|tik)?|cascadas?)\b/g,'urjauzi');
}
function indexaRutas({es={},eu={}}){
 titulosRuta.clear();
 for(const [id,ruta] of Object.entries(es)){
  if(!ruta?.h)continue;
  const nombres=[ruta.n,eu[id]?.n].filter(Boolean).map(claveRuta);
  titulosRuta.set(ruta.h,nombres);
  if(eu[id]?.h)titulosRuta.set(eu[id].h,nombres);
 }
}
function coincideRuta(t,consulta){
 const nombres=titulosRuta.get(t.href);
 const textos=nombres?.length?nombres:[claveRuta(toName(t))];
 return claveRuta(consulta).split(' ').every(p=>textos.some(nombre=>nombre.includes(p)));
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
 module.exports={indexaRutas,coincideRuta,enlaceApp,sinTildes,toName,fmt,enLaApp,partesCifra};
 Object.defineProperties(module.exports,{
  nombresDeRuta:{get:()=>nombresDeRuta,set:v=>{nombresDeRuta=v},enumerable:true},
  datosDeRuta:{get:()=>datosDeRuta,set:v=>{datosDeRuta=v},enumerable:true}});
}
