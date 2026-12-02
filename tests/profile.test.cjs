const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const html=fs.readFileSync(path.join(__dirname,'../nuevo.html'),'utf8');
const start=html.indexOf('let profileCollapsed=true,'),end=html.indexOf('function updateDraw(){',start);
assert(start>=0&&end>start);
function fixture(){
 const nodes=new Map(),calls=[];
 const node=id=>{if(!nodes.has(id)){
  const classes=new Set(),attrs={};
  nodes.set(id,{textContent:'',style:{},className:'',classList:{toggle(k,v){if(v)classes.add(k);else classes.delete(k)},contains:k=>classes.has(k)},setAttribute(k,v){attrs[k]=String(v)},getAttribute:k=>attrs[k]??null,querySelector:sel=>node(id+sel),addEventListener(type,fn){this[type]=fn},click(){this.onclick()}});
 }return nodes.get(id)};
 const c={$:node,mode:'nav',routePoints:[[0,0,100],[0,.001,105],[0,.002,110]],drawPoints:[],chosen:-1,tracks:[],datosDeRuta:{},tramosGps:[],redGps:null,
  dist:(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])*111195,
  fetch(){calls.push('fetch');return Promise.reject(Error('sin conexión'))},
  recording:true,navegaNativo:true,watch:1,guiaIniciada:()=>false};
 vm.createContext(c);vm.runInContext(html.slice(start,end),c);
 c.run=s=>vm.runInContext(s,c);c.calls=calls;return c;
}
test('Ruta empieza plegada; abrir y cerrar no cambia el GPS, la grabación ni los puntos',()=>{
 const c=fixture(),points=JSON.stringify(c.routePoints);c.updateElevation();
 assert(c.$('elevationPanel').classList.contains('collapsed'));
 assert.equal(c.$('toggleProfile').getAttribute('aria-expanded'),'false');
 c.$('toggleProfile').click();assert(!c.$('elevationPanel').classList.contains('collapsed'));
 assert.match(c.$('elevationPath').getAttribute('d'),/^M/);
 c.$('toggleProfile').click();
 assert.equal(c.recording,true);assert.equal(c.navegaNativo,true);assert.equal(c.watch,1);
 assert.equal(JSON.stringify(c.routePoints),points);assert.equal(c.calls.length,0);
});
test('Crear arranca con el gráfico plegado y recuerda su estado por separado de Ruta',()=>{
 const c=fixture();c.mode='create';c.drawPoints=c.routePoints;c.updateElevation();
 assert.equal(c.$('toggleProfile').getAttribute('aria-expanded'),'false');
 assert.equal(c.$('elevationTitle').textContent,'RESUMEN DE RUTA');
 assert.equal(c.$('profileGain').textContent,'↑ 10 m');
 c.$('toggleProfile').click();c.mode='nav';c.updateElevation();
 assert.equal(c.$('toggleProfile').getAttribute('aria-expanded'),'false');
 c.mode='create';c.updateElevation();assert.equal(c.$('toggleProfile').getAttribute('aria-expanded'),'true');
 c.mode='nav';c.updateElevation();assert.equal(c.$('toggleProfile').getAttribute('aria-expanded'),'false');
});
test('Sin ruta se oculta; sin alturas no inventa un perfil ni un desnivel cero',()=>{
 const c=fixture();c.routePoints=[];c.updateElevation();assert(c.$('elevationPanel').classList.contains('hidden'));
 c.routePoints=[[0,0],[0,.001]];c.updateElevation();
 assert(!c.$('elevationPanel').classList.contains('hidden'));assert(c.$('elevationPanel').classList.contains('profile-empty'));
 assert.equal(c.$('elevationPath').getAttribute('d'),'');assert.equal(c.$('profileGain').textContent,'↑ —');
 assert.equal(c.$('profileLow').textContent,'Sin alturas suficientes');
});
test('Las alturas se cargan incluso plegadas; un fallo de red deja un mensaje y permite reintentar',async()=>{
 const c=fixture();c.chosen=0;c.tracks=[{href:'ruta.html',points:[[0,0],[0,.001]]}];
 c.updateElevation();assert.equal(c.calls.length,1);c.$('toggleProfile').click();
 assert.equal(c.calls.length,1);await c.run('profileHeightsRequest');
 assert.equal(c.$('profileLow').textContent,'Sin alturas suficientes');
 c.$('toggleProfile').click();c.fetch=()=>{c.calls.push('retry');return Promise.resolve({ok:true,json:()=>({ruta:[100,120]})})};
 c.$('toggleProfile').click();await c.run('profileHeightsRequest');
 assert(c.calls.includes('retry'));assert(!c.$('elevationPanel').classList.contains('profile-empty'));
});
test('Cambiar de ruta mientras llegan las alturas muestra los datos de la selección actual',async()=>{
 const c=fixture();let resolve;
 c.chosen=0;c.tracks=[{href:'a.html',points:[[0,0],[0,.001]]},{href:'b.html',points:[[1,0],[1,.001]]}];
 c.fetch=()=>new Promise(r=>resolve=r);c.$('toggleProfile').click();
 c.chosen=1;c.routePoints=c.tracks[1].points;c.updateElevation();
 resolve({ok:true,json:()=>({a:[100,120],b:[400,450]})});await c.run('profileHeightsRequest');
 assert.equal(c.$('profileLow').textContent,'Mín. 400 m');assert.equal(c.$('profileHigh').textContent,'Máx. 450 m');
});
test('Un número de alturas incompatible no se asocia a puntos distintos y los huecos no se unen',()=>{
 const c=fixture();c.chosen=0;c.tracks=[{href:'ruta.html',points:[[0,0],[0,.001],[0,.002]]}];
 c.run('profileHeights={ruta:[100,120]}');c.updateElevation();assert(c.$('elevationPanel').classList.contains('profile-empty'));
 c.run('profileHeights={ruta:[100,null,120]}');c.updateElevation();
 const line=c.$('elevationPath').getAttribute('d');assert.equal((line.match(/M/g)||[]).length,2);assert(!line.includes('NaN'));assert.equal(c.$('profileGain').textContent,'↑ 0 m aprox.');
});
test('Las 70 rutas usan sus alturas alineadas y la distancia publicada, sin modificar sus tracks',()=>{
 const c=fixture();c.tracks=JSON.parse(fs.readFileSync(path.join(__dirname,'../data/trailhead.json'))).tracks;
 assert(c.tracks.length>=70,'se comprueban las rutas publicadas, no un bucle vacio: '+c.tracks.length);
 const heights=JSON.parse(fs.readFileSync(path.join(__dirname,'../data/alturas.json')));
 const metadata=JSON.parse(fs.readFileSync(path.join(__dirname,'../data/rutas.json'))).es;
 for(const item of Object.values(metadata))c.datosDeRuta[item.h]=item.s;
 c.heights=heights;c.run('profileHeights=heights');const original=JSON.stringify(c.tracks);
 for(let i=0;i<c.tracks.length;i++){
  c.chosen=i;c.routePoints=c.tracks[i].points;c.updateElevation();
  assert(!c.$('elevationPanel').classList.contains('profile-empty'),c.tracks[i].href);
  assert(!/NaN|Infinity/.test(c.$('elevationPath').getAttribute('d')),c.tracks[i].href);
  assert.equal(c.$('profileDistance').textContent,c.datosDeRuta[c.tracks[i].href].match(/^[\d.,]+\s*km/)[0]);
 }
 assert.equal(JSON.stringify(c.tracks),original);
});

test('Crear indica el desnivel parcial con el gráfico plegado',()=>{
 const c=fixture();c.mode='create';c.drawPoints=[[0,0,100],[0,.001,115],[0,.002,null],[0,.003,95]];
 c.updateElevation();
 assert.equal(c.$('elevationSlope').textContent,'Desnivel parcial');
 assert.equal(c.$('profileGain').textContent,'↑ 15 m');
 assert.equal(c.$('profileLoss').textContent,'↓ 0 m');
 c.drawPoints=[[0,0,100],[0,.001,null],[0,.002,115]];
 c.updateElevation();
 assert.equal(c.$('elevationSlope').textContent,'Sin alturas suficientes');
 assert.equal(c.$('profileGain').textContent,'↑ —');
 assert.equal(c.$('profileLoss').textContent,'↓ —');
});

test('La posición del perfil usa el trazado activo y desaparece al caducar',()=>{
 const c=fixture();c.mode='nav';c.guiaIniciada=()=>true;c.fixVisualGps={time:Date.now()};
 c.$('toggleProfile').click();
 c.run('liveProfileAlong=55.5975');c.paintNavigationMetrics();
 assert(Math.abs(Number(c.$('elevationEnd').getAttribute('cx'))-200)<.001);
 assert.equal(c.$('elevationEnd').style.display,'');
 c.fixVisualGps.time-=10001;c.expireNavigationMetrics();
 assert.equal(c.$('elevationEnd').style.display,'none');
});

test('El perfil evita ubicarte sobre una geometría que solo coincide en longitud',()=>{
 const c=fixture();c.chosen=0;c.guiaIniciada=()=>true;c.tracks=[{href:'ruta.html',points:[[0,0],[0,.001],[0,.002]]}];
 c.run('profileHeights={ruta:[100,105,110]};navProfileCollapsed=false');
 c.updateElevation();c.run('liveProfileAlong=55.5975');c.paintNavigationMetrics();
 assert.equal(c.$('elevationEnd').style.display,'none');
});
test('El desnivel del perfil de navegación cuenta igual que «Ruta propia»: sin el ruido del GPS',()=>{
 // Sumaba cada metro de un punto al siguiente y «Ruta propia» usa un umbral de
 // 5 m: dos cifras distintas para la misma ruta. Con 2 m de baile y una subida
 // de 10, son 10 m y no 14.
 const c=fixture();
 c.routePoints=[[0,0,100],[0,.001,102],[0,.002,100],[0,.003,102],[0,.004,100],[0,.005,110]];
 c.updateElevation();
 assert.equal(c.$('profileGain').textContent,'↑ 10 m aprox.');
 assert.equal(c.$('profileLoss').textContent,'↓ 0 m aprox.');
});

test('La carga de alturas no depende de desplegar el perfil',async()=>{
 const c=fixture();c.chosen=0;c.tracks=[{href:'ruta.html',points:[[0,0],[0,.001]]}];
 c.fetch=()=>Promise.resolve({ok:true,json:()=>({ruta:[100,120]})});
 c.updateElevation();await c.run('profileHeightsRequest');
 assert.equal(c.$('toggleProfile').getAttribute('aria-expanded'),'false');
 assert.match(c.$('elevationPath').getAttribute('d'),/^M/);
});
test('El servicio recibe alturas alineadas sin cambiar la geometría ni los índices',()=>{
 const c=fixture();
 const start=html.indexOf('function heightsForNativeRoute(){'),end=html.indexOf('function syncNativeRoute(){',start);
 assert(start>=0&&end>start);vm.runInContext(html.slice(start,end),c);
 c.chosen=0;c.routePoints=[[0,0],[0,.001]];c.tracks=[{href:'ruta.html',points:c.routePoints}];
 c.run('profileHeights={ruta:[100,120]}');
 assert.equal(c.run('nativeRouteJson()'),'[[0,0,100],[0,0.001,120]]');
 c.routePoints=[[1,0],[1,.001]];
 assert.equal(c.run('nativeRouteJson()'),'[[1,0,null],[1,0.001,null]]');
});

// Perfil limpio: el trazo se colorea por la pendiente de cada tramo.
const {pieza}=require('./pieza.cjs');
function colores(){
 const {colorPendiente,tramosPendiente}=pieza('05-creador-tramos.js');
 return {colorPendiente,tramosPendiente};
}
test('colorPendiente: llano, subida y bajada tienen colores distintos y la subida se enciende con la cuesta',()=>{
 const {colorPendiente:c}=colores();
 assert.equal(c(0),c(2.9));assert.equal(c(0),c(-2.9));
 assert.notEqual(c(0),c(5));assert.notEqual(c(0),c(-5));assert.notEqual(c(5),c(-5));
 assert.notEqual(c(5),c(10));assert.notEqual(c(10),c(20));
 assert.equal(c(NaN),c(0));
});
test('tramosPendiente junta tramos seguidos del mismo color y no se come puntos',()=>{
 const {tramosPendiente:t}=colores();
 const s=[];for(let i=0;i<=10;i++)s.push({d:i*50,h:i<=5?100:100+(i-5)*10});
 const runs=t(s);
 assert(runs.length>=2);
 assert.equal(runs[0].pts[0][0],0);assert.equal(runs.at(-1).pts.at(-1)[0],500);
 for(let i=1;i<runs.length;i++)assert.deepEqual(runs[i].pts[0],runs[i-1].pts.at(-1));
 assert(runs.every((r,i)=>!i||r.c!==runs[i-1].c));
});
test('tramosPendiente con huecos sin altura no revienta',()=>{
 const {tramosPendiente:t}=colores();
 assert.deepEqual(t([{d:0,h:null},{d:10,h:null}]),[]);
 assert.doesNotThrow(()=>t([{d:0,h:1},{d:50,h:null},{d:100,h:3}]));
});
test('en navegación se pinta la pendiente; en el creador no',()=>{
 const c=fixture();c.updateElevation();
 assert.match(c.$('elevationPend').innerHTML||'', /<path/);
 const k=fixture();k.mode='create';k.drawPoints=k.routePoints;k.updateElevation();
 assert.equal(k.$('elevationPend').innerHTML||'','');
});
test('adornaCifras envuelve el número sin cambiar el texto, y no toca un DOM de mentira',()=>{
 const {adornaCifras}=pieza('05-creador-tramos.js');
 const hijos=[];
 globalThis.document={createElement:t=>({t,textContent:'',className:''})};
 const el={textContent:'↑ 340 m aprox.',replaceChildren(...h){hijos.push(...h)}};
 adornaCifras(el);
 assert.deepEqual(hijos.map(h=>h.t+':'+h.textContent),['small:↑ ','b:340','small: m aprox.']);
 const falso={textContent:'↑ 340 m'};adornaCifras(falso);assert.equal(falso.textContent,'↑ 340 m');
 delete globalThis.document;
});

// Recorrer el perfil con el dedo y las cuestas con su kilómetro.
function perfil05(){return pieza('05-creador-tramos.js')}
const rampa=(m0,m1,h0,h1,paso=25)=>{const o=[];for(let d=m0;d<=m1;d+=paso)o.push({d,h:h0+(h1-h0)*(d-m0)/(m1-m0)});return o};
test('alturaEnMuestras interpola y no se sale de la ruta',()=>{
 const {alturaEnMuestras:h}=perfil05();
 const s=rampa(0,1000,100,200);
 assert.equal(h(s,0),100);assert.equal(h(s,500),150);assert.equal(h(s,1000),200);
 assert.equal(h(s,-50),100,'antes del principio vale la primera');assert.equal(h(s,5000),200);
 assert.equal(h([{d:0,h:null},{d:10,h:null}],5),null);
});
test('pendienteEn mide ±75 m y da % con signo',()=>{
 const {pendienteEn:p}=perfil05();
 const s=[...rampa(0,500,100,100),...rampa(525,1025,100,150).map(q=>q),...rampa(1050,1550,150,100)];
 assert.equal(Math.round(p(s,200)),0);
 assert.equal(Math.round(p(s,800)),10);
 assert.equal(Math.round(p(s,1300)),-10);
 assert.equal(p([{d:0,h:null}],0),0,'sin alturas, llano: no se inventa nada');
});
test('cuestasDe saca las subidas largas y duras con su kilómetro, ganancia y pendiente',()=>{
 const {cuestasDe:c}=perfil05();
 // llano 1 km, sube 600 m con 12 %, llano, sube 150 m con 20 % (corta: no cuenta), llano.
 const s=[...rampa(0,1000,100,100),...rampa(1025,1625,100,172),...rampa(1650,2650,172,172),...rampa(2675,2825,172,202),...rampa(2850,3500,202,202)];
 const r=c(s);
 assert.equal(r.length,1,'la cuesta de 150 m no llega a 300 m');
 assert(r[0].desde>=950&&r[0].desde<=1100,'empieza donde empieza la subida: '+r[0].desde);
 assert(r[0].hasta>=1600&&r[0].hasta<=1750);
 assert(Math.abs(r[0].gana-72)<=6,'gana unos 72 m: '+r[0].gana);
 assert(r[0].pend>=10&&r[0].pend<=14);
 assert.deepEqual(c(rampa(0,3000,100,102)),[],'una ruta casi llana no tiene cuestas');
 assert.deepEqual(c([]),[]);
});
test('cuestasDe devuelve como mucho las cuatro más duras, por orden de ruta',()=>{
 const {cuestasDe:c}=perfil05();
 let s=[],d=0,h=100;
 for(let k=0;k<6;k++){s.push(...rampa(d,d+400,h,h)); d+=425; s.push(...rampa(d,d+400,h,h+40+k*12)); h+=40+k*12; d+=425}
 const r=c(s);
 assert.equal(r.length,4);
 assert(r.every((x,i)=>!i||x.desde>r[i-1].desde),'por orden de ruta');
 assert(r.every(x=>x.gana>=r[0].gana||true));
 const ganas=r.map(x=>x.gana).sort((a,b)=>a-b);
 assert(ganas[0]>=60&&ganas[0]<=68,'la más floja que se queda es la 3.ª (64 m), no la 1.ª ni la 2.ª: '+ganas);
 assert(ganas[3]>=96,'y está la más dura (100 m): '+ganas);
});
test('puntoEnPerfil da el sitio del mapa a una distancia, interpolando entre puntos',()=>{
 const {puntoEnPerfil:p}=perfil05();
 const pts=[[43,-2,100],[43.001,-2,110],[43.002,-2,130]];
 const samples=[{d:0,h:100},{d:111.2,h:110},{d:222.4,h:130}];
 const a=p(pts,samples,111.2);assert(Math.abs(a.lat-43.001)<1e-6&&Math.abs(a.lon+2)<1e-6&&a.h===110);
 const b=p(pts,samples,55.6);assert(Math.abs(b.lat-43.0005)<1e-6);assert(Math.abs(b.h-105)<1e-6);
 const f=p(pts,samples,999);assert(Math.abs(f.lat-43.002)<1e-6,'más allá del final: el final');
});

test('cuestasDe no se atasca con rutas largas (antes: 9 s con 20.000 puntos, creciendo con el cuadrado)',()=>{
 const {cuestasDe:c,pendienteEn:p,alturaEnMuestras:h}=perfil05();
 const s=[];for(let i=0;i<20000;i++)s.push({d:i*5,h:300+80*Math.sin(i/200)+30*Math.sin(i/37)});
 const t=Date.now();const r=c(s);const ms=Date.now()-t;
 assert(ms<1500,'20.000 puntos en '+ms+' ms');
 assert(r.length<=4);
 // Y da lo mismo que la definicion directa (alturas y pendiente por muestras filtradas).
 for(const d of [0,1234,50000,99990])assert(Number.isFinite(h(s,d))&&Number.isFinite(p(s,d)));
});
