
// RUTAS DE FONDO A LA VISTA (pieza 15c, solo en la Pro; 26 dic 2026). Venian
// apagadas en cada arranque y el autor las quiere ver al mover el mapa. Lo que
// elija con «Rutas» se recuerda.
(()=>{
 if(typeof window==='undefined'||window.TrabakutikAndroid?.esAprendizajePrueba?.()!==true)return;
 const clave='trabakutik-rutas-fondo';
 let quiere=true;try{quiere=localStorage.getItem(clave)!=='0'}catch(e){}
 if(quiere&&!otherTracksVisible){otherTracksVisible=true;pintaBotonFondo();refreshRouteLayers()}
 $('eye').addEventListener('click',()=>{
  if(mode==='create')return; // en Crear el boton manda sobre otro fondo
  try{localStorage.setItem(clave,otherTracksVisible?'1':'0')}catch(e){}
 });
})();
