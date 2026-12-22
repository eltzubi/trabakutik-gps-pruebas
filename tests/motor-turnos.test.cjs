// Las peticiones a Valhalla de «De A a B» van en fila: el servidor gratuito rechaza las que llegan a la vez.
const test=require('node:test'),assert=require('node:assert'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
test('a Valhalla se le pide de una en una y se repite la rechazada',async()=>{
 const horas=[];let rechaza=true;
 const M={setTimeout,clearTimeout,AbortController,URLSearchParams,console,fetch:async url=>{
  if(!url.includes('valhalla'))return {ok:false,status:500};
  horas.push(Date.now());
  if(rechaza){rechaza=false;return {ok:false,status:429}}
  return {ok:false,status:400};
 }};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../src/js/11-motor-senderismo.js'),'utf8')+';this.m=MotorSenderismo',M);
 await M.m.fetchAlternatives([43.1,-2.5],[43.11,-2.49]).catch(()=>{});
 assert(horas.length>=3,'camino a pie, carretera y el reintento');
 for(let i=1;i<horas.length;i++)assert(horas[i]-horas[i-1]>=1000,'separadas al menos un segundo');
});
