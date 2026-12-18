// MONTA nuevo.html A PARTIR DE src/
//
// POR QUE. El navegador era un solo fichero de 3.700 lineas de JavaScript en
// un unico ambito. Tocar una parte podia romper otra sin que se notara, y las
// pruebas cogian el codigo recortandolo por marcadores de texto: mover una
// linea rompia una prueba que no tenia nada que ver. Ahora cada parte es un
// fichero de src/js y esto las junta.
//
// EL ORDEN ES EL QUE DICE EL NOMBRE, y eso importa: las 73 variables que se
// comparten se declaran en un sitio y se usan en otro, asi que juntar los
// ficheros en otro orden cambiaria cuando existe cada cosa. Por eso van
// numerados: 01, 02, 03...
//
// REGLA: nuevo.html NO SE TOCA A MANO. Se edita src/ y se vuelve a montar.
// La comprobacion de integracion falla si los dos no cuadran.
const fs=require('node:fs'),path=require('node:path');
const raiz=path.resolve(__dirname,'..');
// DOS PAGINAS (18 dic 2026): nuevo.html, la de siempre, sale de src/; y
// nuevo-pro.html, el aspecto de la Pro para quien lo encienda en la app
// publica, sale de src-pro/ (copia de la rama trabakutik-pro).
function monta(carpeta,fichero){
 const dir=path.join(raiz,carpeta,'js');
 const piezas=fs.readdirSync(dir).filter(f=>f.endsWith('.js')).sort();
 if(!piezas.length){console.error('No hay piezas en '+carpeta+'/js');process.exit(1)}
 const js=piezas.map(f=>fs.readFileSync(path.join(dir,f),'utf8')).join('').replace(/\n$/,'');
 const plantilla=fs.readFileSync(path.join(raiz,carpeta,'nuevo.plantilla.html'),'utf8');
 if(!plantilla.includes('\n@@JS@@\n')){console.error('La plantilla de '+carpeta+' no tiene la marca @@JS@@');process.exit(1)}
 // Con una funcion: como cadena, replace() interpretaria «$&», «$$» y compania
 // que lleve el JavaScript (tests/construye.test.cjs).
 const salida=plantilla.replace('\n@@JS@@\n',()=>js);
 const destino=path.join(raiz,fichero);
 const antes=fs.existsSync(destino)?fs.readFileSync(destino,'utf8'):'';
 if(process.argv.includes('--comprueba')){
  if(antes!==salida){
   console.error(fichero+' NO cuadra con '+carpeta+'/. Pasa «node scripts/construye.cjs» y sube el resultado.');
   process.exit(1);
  }
  console.log('%s cuadra con %s/ (%d piezas)',fichero,carpeta,piezas.length);
  return;
 }
 fs.writeFileSync(destino,salida);
 console.log('%s montado con %d piezas%s',fichero,piezas.length,antes===salida?' · sin cambios':'');
}
monta('src','nuevo.html');
if(fs.existsSync(path.join(raiz,'src-pro')))monta('src-pro','nuevo-pro.html');
