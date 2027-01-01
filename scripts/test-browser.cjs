// Prueba Chromium con puente Android simulado. No prueba el servicio Android
// ni la navegación con el teléfono bloqueado.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
const types = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".json": "application/json",
  ".css": "text/css",
};
const server = http.createServer((req, res) => {
  const file = path.resolve(
    root,
    "." + new URL(req.url, "http://localhost").pathname,
  );
  if (!file.startsWith(root + path.sep)) {
    res.writeHead(403).end();
    return;
  }
  try {
    res.setHeader(
      "Content-Type",
      types[path.extname(file)] || "application/octet-stream",
    );
    res.end(fs.readFileSync(file));
  } catch (e) {
    res.writeHead(404).end();
  }
});
// El cuadrito «⋯» (sonido, mapa sin cobertura y zoom) se abre antes de tocar lo de dentro.
const abreMas = async p => { if (!(await p.locator('#masPanel').isVisible())) await p.click('#masMandos'); };
async function setup(context, menuApp = false) {
  await context.addInitScript(conMenu => {
    window.__native = {
      active: false,
      navigating: false,
      recording: false,
      saves: 0,
      simulaciones: [],
      simulando: false,
      points: [],
      complete: true,
    };
    window.TrabakutikAndroid = {
      // Las pruebas sin menú miran los mandos de debajo (ver 14-menu.js).
      pruebasSinMenu: () => !conMenu && !window.__conMenu && !window.TrabakutikAndroid.esAprendizajePrueba?.(),
      getAppVersion: () => "4.9.3",
      getPosition: () =>
        JSON.stringify({
          active: window.__native.active,
          recording: window.__native.recording,
          navigating: window.__native.navigating,
          guiando: window.__native.navigating,
          simulando: window.__native.simulando,
          simulacionGiros: !!window.__native.simulacionGiros,
          locationEnabled: window.__native.locationEnabled !== false,
          lat: 43.2,
          lon: -2.5,
          accuracy: window.__native.accuracy ?? 5,
          time: window.__native.fixedTime ?? Date.now(),
          speed: 0,
          bearing: 0,
          giros: 0,
          vozEstado: "ok",
        }),
      getTrackingSnapshot: () =>
        JSON.stringify({
          active: window.__native.active,
          recording: window.__native.recording,
          points: window.__native.points,
          pointsComplete: window.__native.complete,
          trackVersion: JSON.stringify(window.__native.points),
        }),
      getTrackingSnapshotIfChanged: () =>
        window.TrabakutikAndroid.getTrackingSnapshot(),
      setRoute() {},
      setJunctions() {},
      setSentido() {},
      setAudioModo() {},
      startNavigationWithRoute() {
        window.__native.active = true;
        window.__native.navigating = true;
      },
      startRecording() {
        window.__native.active = true;
        window.__native.recording = true;
      },
      stopRecording() {
        window.__native.recording = false;
      },
      saveRecording() {
        window.__native.saves++;
      },
      stopNavigation() {
        window.__native.active = false;
      },
      clearRoute() {},
      simulaRuta(kmh, desde, reves) {
        window.__native.simulaciones.push([kmh, Math.round(desde), reves]);
        window.__native.simulacionGiros = false;
        window.__native.simulando = true;
      },
      simulaGiros(kmh, reves) {
        window.__native.girosEnCadena = [kmh, reves];
        window.__native.simulacionGiros = true;
        window.__native.active = true;
        window.__native.navigating = true;
        window.__native.simulando = true;
      },
      paraSimulacion() {
        window.__native.simulando = false;
      },
      clearLiveTrack() {},
      pauseRecording() {},
      resumeRecording() {},
      discardRecording() {},
    };
    if (conMenu) window.TrabakutikAndroid.esAprendizajePrueba = () => true;
    if(location.search==='?sosManual'){
      window.peticionesSos=0;
      window.TrabakutikAndroid.shareSos=()=>{window.peticionesSos++};
    }
    Object.defineProperty(navigator, "geolocation", {
      value: {
        watchPosition: () => 1,
        clearWatch() {},
        getCurrentPosition() {},
      },
    });
  }, menuApp);
  // Evitar que la disponibilidad de mapas externos decida una prueba de UI.
  await context.route("https://**/*", async (route) => {
    const url = route.request().url();
    if (url.includes("raw.githubusercontent.com")) {
      await route.fulfill({
        status: 503,
        body: "Servicio externo no disponible",
      });
    } else {
      await route.fulfill({
        contentType: "image/png",
        body: Buffer.from(
          "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jWZkAAAAASUVORK5CYII=",
          "base64",
        ),
      });
    }
  });
}
(async () => {
  let browser;
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const base = "http://127.0.0.1:" + server.address().port + "/";
  try {
    browser = await chromium.launch({ headless: true, executablePath:process.env.GPS_CHROMIUM_PATH||undefined, args: ["--no-sandbox","--disable-dev-shm-usage","--no-zygote"] });
    // Llegar al aviso debe mostrar la tarjeta completa. La voz nativa puede
    // seguir funcionando aunque el DOM falle a mitad de junctionGuidance.
    for(const pro of [false,true]){
      const ctx=await browser.newContext({viewport:{width:320,height:640},isMobile:true,hasTouch:true});
      await setup(ctx,pro);
      const p=await ctx.newPage();
      const html=fs.readFileSync(path.join(root,'nuevo.html'),'utf8');
      await p.route(base+'nuevo.html',r=>r.fulfill({contentType:'text/html',body:
        html.replace('})();\n</script>',`
          window.pruebaFicha=(frase)=>{
            window.__native.active=true;window.__native.navigating=true;
            gpsApagadoPorTi=false;navegaNativo=true;mode='nav';alerted=false;
            routePoints=[[1,1],[1.001,1],[1.002,1]];
            routeCumulative=[0,111,222];sentidoRuta=1;
            junctions=[{i:1,point:routePoints[1],along:111,angle:0,deFrente:true,cruce:true,frase}];
            junctionGuidance(routePoints[1],5,{along:90,distance:0,ambiguous:false});
            const primera=document.getElementById('turnHint').classList.contains('hidden');
            junctionGuidance(routePoints[1],5,{along:110,distance:0,ambiguous:false});
            return primera;
          };
        })();\n</script>`)}));
      await p.goto(base+'nuevo.html');
      const texto=pro?'Entra en el hayedo y allí toma el sendero de la izquierda':'Continúa por este camino';
      // Leer la misma actualización, antes de que otra posición de la app
      // simulada o la carga del catálogo cambien la ruta en el siguiente ciclo.
      const estado=await p.evaluate(t=>{
        const espera=window.pruebaFicha(t);
        const tarjeta=document.getElementById('turnHint');
        return [espera,document.getElementById('turnDirection').textContent,
          tarjeta.getBoundingClientRect().height>0,tarjeta.querySelectorAll('.turn-fases i.on').length,
          tarjeta.querySelectorAll('.turn-rot span.on').length];
      },texto);
      assert.deepEqual(estado,[pro,texto,true,2,2]);
      await ctx.close();
    }
    console.log('PASS Chromium: tarjeta de giro con las dos fases en pública y PRO');
    // En la publica no hay «Avisos del recorrido» en Ajustes: solo la Pro (31 dic 2026).
    {
      const ctx = await browser.newContext({ viewport: { width: 360, height: 710 } });
      await setup(ctx);
      await ctx.addInitScript(() => { window.__conMenu = true; });
      const p = await ctx.newPage();
      await p.goto(base + 'nuevo.html');
      await p.locator('#tbNav button:text-is("Ajustes")').click();
      await p.locator('#tbLista button:has-text("Mapa base")').waitFor();
      assert.equal(await p.locator('#tbLista button:has-text("Avisos del recorrido")').count(), 0, 'la publica no lo tiene');
      assert.equal(await p.locator('#dinamicaPro').count(),0);
      await ctx.close();
    }
    // T07. La PRO prepara los caminos sin pulsar nada, incluso tras actualizar desde apagada.
    {
      const ctx = await browser.newContext({viewport:{width:360,height:740}});
      await setup(ctx,true);
      await ctx.addInitScript(()=>{
        window.preparaciones=0;
        window.posicionesLibres=0;
        window.vigilancias=0;
        navigator.geolocation.watchPosition=cb=>{window.recibeLibre=cb;window.vigilancias++;return 1};
        navigator.geolocation.clearWatch=()=>{window.vigilancias--};
        window.TrabakutikMapa={
          permisoLibre:()=>true,posicionLibre:()=>window.posicionesLibres++,viaLibre:()=>"Pista de prueba",
          perfilDesvio:()=>0, ponPerfilDesvio:()=>{throw Error("activación manual")},
          estado:()=>JSON.stringify({cuadros:2,mb:4}),prepara:()=>window.preparaciones++,
          desvio:()=>JSON.stringify({texto:'Dos caminos',caminos:[[[43,-2],[43.001,-2]],[[43,-2],[43,-2.001]]]})
        };
      });
      const p=await ctx.newPage();
      const errores=[];
      p.on('pageerror',e=>errores.push(e.message));
      // La aplicación va dentro de un cierre. Se expone la prueba solo en esta respuesta local.
      await p.route(base+'nuevo-pro.html',route=>route.fulfill({contentType:'text/html',body:
        fs.readFileSync(path.join(root,'nuevo-pro.html'),'utf8').replace('let ultimaDinamica=',`window.pruebaEstado=()=>muestraDinamica(true);window.paraGpsLibre=()=>apagaGps();window.pruebaDesvio=()=>{
            const antes=routePoints,dist=routeCumulative;
            routePoints=[[43,-2],[43.0001,-2],[43.0002,-2]];routeCumulative=[0,11,22];
            indicacionesMapa();
            routePoints=antes;routeCumulative=dist;
            muestraDinamica(true);
            const capas=capasDinamicas.length;
            muestraDinamica(false);
            return [capas,capasDinamicas.length,antes===routePoints,mapaEncendido()];
          };
        let ultimaDinamica=`)}));
      await p.goto(base+'nuevo-pro.html');
      await p.locator('#tbNav button:text-is("Ajustes")').click();
      await p.waitForFunction(()=>window.vigilancias===1,null,{timeout:8500});
      await p.evaluate(()=>window.recibeLibre({timestamp:Date.now(),coords:{latitude:43.1,longitude:-2.1,accuracy:4,speed:1.4,heading:1}}));
      assert.equal(await p.evaluate(()=>window.posicionesLibres),1);
      assert.match(await p.locator('#status').textContent(),/Pista de prueba/);
      assert.equal(await p.evaluate(()=>window.__native.recording||window.__native.navigating),false,'no inicia grabación ni navegación');
      const zona=p.locator('#dinamicaPro');
      await zona.waitFor({timeout:8000});
      assert.equal(await zona.locator('button').count(),0,'no hay que activar ni elegir modo');
      assert.match(await zona.innerText(),/automátic/i);
      assert.equal(await p.locator('#sentidoFuera').count(),0);
      assert.deepEqual(await p.evaluate(()=>window.pruebaDesvio()),[2,0,true,false]);
      assert.ok(await p.evaluate(()=>window.preparaciones>0),'se prepara el mapa sin interruptores');
      assert.match(await p.evaluate(()=>{window.TrabakutikMapa.desvio=()=>JSON.stringify({texto:'Sin mapa en esta zona',caminos:[]});return window.pruebaEstado()}),/Sin mapa en esta zona/);
      assert.equal(await zona.evaluate(e=>e.scrollWidth<=e.clientWidth),true);
      await p.evaluate(()=>{window.paraGpsLibre();document.dispatchEvent(new Event('visibilitychange'))});
      assert.equal(await p.evaluate(()=>window.vigilancias),0,'parar se respeta');
      assert.deepEqual(errores,[]);
      await ctx.close();
      console.log('PASS Chromium: navegación dinámica en PRO, automática, propuestas y retirada sin tocar el GPX');
    }
    // Accesos de la ruta elegida en Explorar, con el puente del APK.
    {
      const ctx = await browser.newContext({ viewport: { width: 360, height: 710 } });
      await setup(ctx, true);
      const p = await ctx.newPage();
      const ficha = 'https://trabakutik.com/barinagazuzen.html';
      // Como en Android, la ficha se abre aparte y se conserva el mapa.
      // Como descarga: la página no navega, como en la app, que se queda el enlace. Con 204
      // el Chrome de GitHub Actions se quedaba esperando la navegación.
      await p.route(ficha, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'application/octet-stream', 'content-disposition': 'attachment; filename=ficha' } }));
      await p.goto(base + 'nuevo.html');
      const revisar = async () => {
        await p.locator('#tbNav button:text-is("Ajustes")').click();
        await p.locator('#tbLista button:has-text("Avisos del recorrido")').click();
      };
      await revisar();
      assert.equal(await p.locator('#tbTitulo').innerText(), 'Elegir ruta');
      await p.click('#tbLista [data-ruta="barinagazuzen.html"]');
      await p.locator('#girosLista .giro-ver').first().waitFor();
      assert(await p.locator('#girosSimula').isHidden());
      assert.equal(await p.locator('#girosLista .giro-play').count(), 0);
      await p.click('#girosCerrar');
      const titulo = p.locator('#tbRutaActiva');
      assert.match(await titulo.getAttribute('aria-label'), /Ver ficha de .*Barinaga/);
      assert.equal(await p.locator('#explorarRuta').innerText(), 'Analizar ruta');
      await revisar();
      await p.locator('#girosLista .giro-ver').first().waitFor();
      assert(await p.locator('#avisosDialogo').isHidden());
      assert.equal(await p.locator('#girosIda').getAttribute('aria-pressed'), 'true');
      await p.click('#girosVuelta');
      await p.locator('#girosLista .giro-ver').first().click();
      assert.match(await p.locator('#visorCuenta').innerText(), /1 de .*vuelta/);
      assert(await p.locator('#visorSobra').isHidden());
      assert(await p.locator('#visorFalta').isHidden());
      await p.click('#visorSig');
      assert.match(await p.locator('#visorCuenta').innerText(), /2 de /);
      await p.click('#visorAnt');
      await p.click('#visorLista');
      assert.equal(await p.locator('#girosVuelta').getAttribute('aria-pressed'), 'true');
      assert(await p.locator('#girosLista .giro-ver').first().evaluate(b => b === document.activeElement));
      await p.locator('#girosLista .giro-ver').last().click();
      assert(await p.evaluate(() => window.volverExplorar()));
      assert(await p.locator('#girosLista .giro-ver').last().evaluate(b => b === document.activeElement));
      await p.click('#girosCerrar');
      assert(await titulo.isVisible());
      assert(await p.evaluate(() => !window.__native.active && !window.__native.simulando &&
        !localStorage.getItem('avisos-mal-activo') && !localStorage.getItem('avisos-mal')));
      for (const selector of ['.tbNombreRuta', '.tbVerFicha']) {
        await Promise.all([p.waitForRequest(ficha), titulo.locator(selector).click({ noWaitAfter: true })]);
        await p.click('#toggleProfile');
        assert(await titulo.isVisible());
      }
      await p.click('#explorarRuta');
      assert(await p.locator('#explora').isVisible());
      assert(await p.locator('#exAlbum').isHidden());
      await p.click('#exVolver');
      await p.click('#fotosRuta');
      assert(await p.locator('#exAlbum').isVisible());
      await p.click('#exVolver');
      const gpx = '<gpx><trk><name>Ruta propia</name><trkseg><trkpt lat="43.19" lon="-2.55"/><trkpt lat="43.20" lon="-2.55"/></trkseg></trk></gpx>';
      assert(await p.evaluate(g => window.trabakutikImportaGpx(g, 'local.gpx'), gpx));
      assert(await titulo.locator('.tbVerFicha').isHidden());
      await revisar();
      assert(await p.locator('#girosDialogo').isVisible());
      assert.match(await p.locator('#girosLista').innerText(), /Sin avisos/);
      assert(await p.evaluate(() => window.volverExplorar()));
      assert(await p.locator('#girosDialogo').isHidden());
      await titulo.click();
      assert.equal(await p.locator('#exNombre').textContent(), 'Ruta propia');
      {
       // Grabacion partida por un tunel (18 dic 2026): los tramos seguidos con
       // un hueco de hasta 3 km se unen en linea recta; uno lejano se deja
       // fuera, con aviso, como antes.
       const pt=(la,lo)=>`<trkpt lat="${la}" lon="${lo}"/>`;
       const tramo=(la0,n)=>'<trkseg>'+Array.from({length:n},(_,i)=>pt((la0+i*0.0005).toFixed(5),'-2.55')).join('')+'</trkseg>';
       // A: 10 puntos; tunel de ~550 m; B: 8 puntos; C: 5 puntos a 20 km.
       const gpxTunel='<gpx><trk><name>Tunel</name>'+tramo(43.1900,10)+tramo(43.1995,8)+tramo(43.4000,5)+'</trk></gpx>';
       let dialogo='';p.once('dialog',d=>{dialogo=d.message();d.accept()});
       assert(await p.evaluate(g=>window.trabakutikImportaGpx(g,'tunel.gpx'),gpxTunel));
       assert.match(dialogo,/2 tramos lejos/);
       assert.match(dialogo,/cortes cercanos unidos/);
       assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('trabakutik-gps-creadas-v1')).find(r=>r.name==='Tunel').points.length),18,'los dos tramos del tunel, juntos');
       // Sin tramo lejano: sin pregunta y con todo dentro.
       const gpxSolo='<gpx><trk><name>Tunel2</name>'+tramo(43.1900,10)+tramo(43.1995,8)+'</trk></gpx>';
       let pregunta=false;const oye=d=>{pregunta=true;d.accept()};p.on('dialog',oye);
       assert(await p.evaluate(g=>window.trabakutikImportaGpx(g,'tunel2.gpx'),gpxSolo));
       p.off('dialog',oye);
       assert(!pregunta,'dos tramos cercanos no preguntan nada');
       assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('trabakutik-gps-creadas-v1')).find(r=>r.name==='Tunel2').points.length),18);
      }
      await ctx.close();
      console.log('PASS Chromium: revisión de giros, ficha, perfil, análisis, galería y GPX sin avisos');
    }
    // Grabacion partida por un tunel (18 dic 2026): los tramos seguidos con
    // un hueco de hasta 3 km se unen en linea recta; uno lejano se deja
    // fuera, con aviso, como antes.
    {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
      await setup(ctx);
      const p = await ctx.newPage();
      await p.goto(base + 'nuevo.html');
      await p.waitForSelector('.leaflet-container');
      const pt=(la,lo)=>`<trkpt lat="${la}" lon="${lo}"/>`;
      const tramo=(la0,n)=>'<trkseg>'+Array.from({length:n},(_,i)=>pt((la0+i*0.0005).toFixed(5),'-2.55')).join('')+'</trkseg>';
      const guardadas=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('trabakutik-gps-creadas-v1')||'[]'));
      const gpxTunel='<gpx><trk><name>Tunel</name>'+tramo(43.1900,10)+tramo(43.1995,8)+tramo(43.4000,5)+'</trk></gpx>';
      let dialogo='';p.once('dialog',d=>{dialogo=d.message();d.accept()});
      assert(await p.evaluate(g=>window.trabakutikImportaGpx(g,'tunel.gpx'),gpxTunel));
      assert.match(dialogo,/2 tramos lejos/);
      assert.match(dialogo,/cortes cercanos unidos/);
      assert.equal((await guardadas()).find(r=>r.name==='Tunel').points.length,18,'los dos tramos del tunel, juntos');
      const gpxSolo='<gpx><trk><name>Tunel2</name>'+tramo(43.1900,10)+tramo(43.1995,8)+'</trk></gpx>';
      let pregunta=false;const oye=d=>{pregunta=true;d.accept()};p.on('dialog',oye);
      assert(await p.evaluate(g=>window.trabakutikImportaGpx(g,'tunel2.gpx'),gpxSolo));
      p.off('dialog',oye);
      assert(!pregunta,'dos tramos cercanos no preguntan nada');
      assert.equal((await guardadas()).find(r=>r.name==='Tunel2').points.length,18);
      await ctx.close();
      console.log('PASS Chromium: grabación cortada por un túnel, tramos unidos');
    }
    // Rutas de fondo al crear (18 dic 2026): el ojo se ve en el creador y se
    // enciende y apaga, para dibujar encima de las rutas, las de Mis rutas
    // incluidas.
    {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
      await setup(ctx);
      const p = await ctx.newPage();
      await p.goto(base + 'nuevo.html');
      await p.waitForSelector('.leaflet-container');
      await p.evaluate(()=>document.getElementById('modeCreate').click());
      await p.waitForFunction(()=>document.body.classList.contains('creating-route'));
      assert(await p.locator('#eye').isVisible(),'al crear se ve el botón de rutas de fondo');
      const antes=await p.locator('#eye').getAttribute('aria-pressed');
      await p.click('#eye');
      assert.notEqual(await p.locator('#eye').getAttribute('aria-pressed'),antes,'y se enciende');
      await p.click('#eye');
      assert.equal(await p.locator('#eye').getAttribute('aria-pressed'),antes,'y se apaga');
      await ctx.close();
      console.log('PASS Chromium: rutas de fondo al crear');
    }
    // Abrir una ficha desde el navegador, dentro de la app, no pregunta
    // «¿Seguro que quieres salir?» aunque haya un dibujo sin guardar (18 dic 2026).
    for (const pagina of ['nuevo.html','nuevo-pro.html']) {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
      await setup(ctx);
      await ctx.addInitScript(()=>{try{localStorage.setItem('trabakutik-aspecto','clasico')}catch(e){}});
      const p = await ctx.newPage();
      await p.goto(base + pagina);
      await p.waitForSelector('.leaflet-container');
      const pide=()=>p.evaluate(()=>{const e=new Event('beforeunload',{cancelable:true});window.dispatchEvent(e);return e.defaultPrevented});
      await p.evaluate(()=>{window.__native.recording=true;window.__native.active=true});
      await p.waitForFunction(()=>{const e=new Event('beforeunload',{cancelable:true});window.dispatchEvent(e);return e.defaultPrevented},null,{timeout:8000});
      assert.equal(await pide(),true,pagina+': grabando sí avisa al salir');
      await p.evaluate(()=>{const a=document.createElement('a');a.href='https://trabakutik.com/goita.html';a.textContent='f';a.addEventListener('click',e=>e.preventDefault());document.body.append(a);a.click()});
      assert.equal(await pide(),false,pagina+': abrir una ficha en la app no pregunta');
      await ctx.close();
    }
    console.log('PASS Chromium: abrir una ficha no pregunta si salir');
    // Un solo navegador (18 dic 2026): nuevo.html y nuevo-pro.html son la misma
    // página, la del aspecto nuevo, con su menú; la pestaña Web no se va de la
    // página y avisa a la app de que lleva su propia pestaña Web.
    for (const pagina of ['nuevo.html?ruta=x','nuevo-pro.html?ruta=x']) {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
      await setup(ctx);
      await ctx.addInitScript(()=>{window.__conMenu=true;window.TrabakutikAndroid.pestanaWebPropia=v=>{window.__pwp=v}});
      const p = await ctx.newPage();const err=[];p.on('pageerror',e=>err.push(e.message));
      await p.goto(base + pagina);
      await p.waitForSelector('#tbNav');
      assert.deepEqual(err,[],pagina+' carga sin errores');
      assert.equal(await p.evaluate(()=>window.__pwp),true,'avisa a la app de que lleva su pestaña Web');
      await p.locator('#tbNav button',{hasText:'Web'}).click();
      await p.waitForTimeout(300);
      assert(p.url().endsWith(pagina),'Web sin abrirInicioWeb no sale de la página');
      await p.evaluate(()=>{window.__web=0;window.TrabakutikAndroid.abrirInicioWeb=()=>{window.__web++}});
      await p.locator('#tbNav button',{hasText:'Web'}).click();
      assert.equal(await p.evaluate(()=>window.__web),1,'con abrirInicioWeb, la app pasa a la web');
      await p.locator('#tbNav button',{hasText:'Ajustes'}).click();
      assert.equal(await p.getByText('Volver al de siempre').count(),0,'ya no hay navegador de siempre');
      await ctx.close();
    }
    console.log('PASS Chromium: un solo navegador, con su menú');
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
    });
    await setup(context);
    const page = await context.newPage(),
      errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("dialog", (dialog) => dialog.accept());
    await page.goto(base + "nuevo.html");
    // SI LA PAGINA SE MUERE AL CARGAR, DECIR POR QUE (23 nov 2026). El aviso de
    // errores de JavaScript estaba al final del bloque, 250 lineas mas abajo:
    // una pagina que no arranca no llega nunca ahi y esto se quedaba esperando
    // a Leaflet treinta segundos para morir con «Timeout exceeded», sin una
    // palabra del motivo. Paso hoy con un «const» repetido entre dos piezas y
    // costo tres minutos a ciegas. Se mira aqui, en cuanto carga.
    try {
      await page.waitForFunction(() => document.querySelector(".leaflet-container"));
    } catch (e) {
      assert.deepEqual(errors, [], "la página no arranca");
      throw e;
    }
    // El vigilante tarda cinco segundos: comprobar su efecto real, no solo la carga.
    await page.waitForTimeout(5300);
    assert(
      !/buscando señal/i.test(await page.locator("#status").textContent()),
    );
    for (const width of [320, 390, 768, 1280]) {
      await page.setViewportSize({ width, height: 844 });
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1,
        ),
        "desborde a " + width,
      );
    }
    // LA FICHA EN MARCHA, CON LOS NUMEROS MAS LARGOS QUE PUEDE HABER (23 nov
    // 2026). Son cuatro datos en un recuadro de 315 px: proximo cruce, al
    // track, altitud y el rumbo con su brujula. Nada puede salirse del
    // recuadro ni hacer que la pagina se vaya de ancho.
    for (const ancho of [320, 360, 390, 412, 430]) {
      await page.setViewportSize({ width: ancho, height: 844 });
      const fuera = await page.evaluate(async () => {
        document.body.classList.add("despejado");
        document.getElementById("compass").classList.remove("hidden");
        document.getElementById("gpsState").textContent = "GPS activo · 5 m";
        document.getElementById("compassText").textContent = "245°";
        document.getElementById("ffProx").textContent = "12,34 km";
        document.getElementById("ffTrack").textContent = "46,18 km";
        document.getElementById("ffAlt").textContent = "1331 m";
        await new Promise((r) =>
          requestAnimationFrame(() => requestAnimationFrame(r)),
        );
        const caja = document.querySelector(".info").getBoundingClientRect();
        const mal = [];
        for (const id of ["gpsState","compass","compassText","ffProx","ffTrack","ffAlt"]) {
          const r = document.getElementById(id).getBoundingClientRect();
          const e = document.getElementById(id);
          if (r.right > caja.right + 0.6 || r.left < caja.left - 0.6 || r.bottom > caja.bottom + 0.6)
            mal.push(id);
          // Y que no se corte: con nowrap y overflow:hidden la caja mide bien
          // aunque al numero le falte media cifra.
          else if (e.scrollWidth > e.clientWidth + 1) mal.push(id + " (cortado)");
        }
        if (document.documentElement.scrollWidth > innerWidth + 1) mal.push("la página");
        return mal;
      });
      assert.deepEqual(fuera, [], "se sale de la ficha a " + ancho + " px: " + fuera.join(", "));
    }
    await page.click('#mapasToggle');
    assert(await page.locator('#mapasPanel').isVisible(),'mapas accesibles durante navegación');
    assert.equal(await page.locator('#mapasOpciones button').count(),5);
    // Debajo de la ficha y en una sola fila (9 dic 2026, el autor eligio ese sitio): no la tapa.
    { const pan=await page.locator('#mapasPanel').boundingBox(), fi=await page.locator('#map>.info').boundingBox();
      const legibles=await page.$$eval('#mapasOpciones button',botones=>botones.every(b=>
        b.scrollWidth<=b.clientWidth && b.scrollHeight<=b.clientHeight && b.offsetHeight>=44));
      assert(pan.y >= fi.y + fi.height && legibles, 'selector bajo la ficha con nombres completos y botones táctiles'); }
    await page.click('#mapasToggle');
    assert(await page.locator('#mapasPanel').isHidden(),'el mismo botón cierra mapas');
    await page.click('#mapasToggle');
    const fondoLibre = await page.evaluate(() => {
      const area = document.getElementById('map').getBoundingClientRect();
      const rotado = document.getElementById('mapRot');
      for (const altura of [.65,.8,.5]) {
        const x = area.left + .77 * area.width, y = area.top + altura * area.height;
        if (rotado.contains(document.elementFromPoint(x,y))) return {x,y};
      }
      return null;
    });
    assert(fondoLibre, 'el mapa deja una zona libre con el selector abierto');
    await page.mouse.click(fondoLibre.x,fondoLibre.y);
    assert(await page.locator('#mapasPanel').isHidden(),'tocar el mapa cierra el selector');
    assert.equal(await page.locator('#mapasToggle').getAttribute('aria-expanded'), 'false');
    await page.evaluate(() => document.body.classList.remove("despejado"));
    await page.setViewportSize({ width: 390, height: 844 });
    // Controles utilizables incluso cuando la columna no cabe completa.
    for (const size of [{width:320,height:568},{width:568,height:320},{width:390,height:844}]) {
      await page.setViewportSize(size);
      for (const id of ['eye','locate','orient','audioMode','mapasToggle']) {
        const box=await page.locator('#'+id).boundingBox();
        assert(box.width>=40&&box.height>=26,'zona táctil de '+id+' '+JSON.stringify(box)+' a '+size.width+'x'+size.height);
      }
      assert.equal(await page.locator('#plus,#minus').count(),0,'sin botones de zoom');
      assert(await page.locator('#guardaMapa').isHidden(),'sin ruta no se ofrece descargar');
      assert(await page.locator('#masMandos').isHidden(),'sin menú vacío');
      assert((await page.locator('#sos').count())===1,'el SOS sigue en la página');
      await page.evaluate(()=>{document.getElementById('sos').hidden=false});
      const sosb=await page.locator('#sos').boundingBox();
      assert(sosb.x>=0&&sosb.x+sosb.width<=size.width&&sosb.y>=0&&sosb.y+sosb.height<=size.height,'el SOS cabe en pantalla');
      for(const id of ['mandosMapa']){
        const colu=await page.locator('#'+id).boundingBox();
        const choca=!(sosb.x+sosb.width<=colu.x||colu.x+colu.width<=sosb.x||sosb.y+sosb.height<=colu.y||colu.y+colu.height<=sosb.y);
        assert(!choca,'el SOS no pisa '+id+' a '+size.width+'x'+size.height);
      }
    }
    await page.setViewportSize({width:390,height:844});
    // Opcion A (9 dic 2026): todos los mandos en UNA columna a la derecha y la ficha a su izquierda, sin tocarse.
    assert.equal(await page.locator('#mandosCapas').count(),0,'sin columna izquierda');
    const derecha = await page.locator('#mandosMapa').boundingBox();
    const ficha = await page.locator('#map>.info').boundingBox();
    assert(derecha.x > 300 && ficha.x < 20 && ficha.x + ficha.width <= derecha.x,
      'la columna de mandos a la derecha y la ficha a su izquierda: '+JSON.stringify([ficha,derecha]));
    assert.equal(await page.locator('#sateliteDirecto').count(),0);
    await page.click('#mapasToggle');
    await page.click('#mapasOpciones [data-mapa="pnoa"]');
    assert.equal(await page.locator('#basemap').inputValue(), 'pnoa');
    await page.click('#mapasOpciones [data-mapa="osm"]');
    await page.click('#mapasToggle');
    const mapaAntes=await page.locator('#map').boundingBox();
    // «Pantalla completa» se quito (el autor, 9 dic 2026).
    assert.equal(await page.locator('#pantallaCompleta').count(),0,'sin pantalla completa');
    assert((await page.locator('#map').boundingBox()).height>=mapaAntes.height);
    assert(await page.locator('footer.bottom').isVisible(),'el pie sigue');
    assert.deepEqual(await page.locator('#navActions > button').allTextContents(),['Mis rutas','Importar','Crear ruta']);
    await page.click('#savedRoutes');
    assert(await page.locator('#savedItems').isVisible());
    assert.equal(await page.locator('#tabSaved').getAttribute('aria-selected'),'true');
    await page.keyboard.press('ArrowRight');
    assert.equal(await page.locator('#tabTrabakutik').getAttribute('aria-selected'),'true');
    assert(await page.locator('#routeDialog').isVisible());
    await page.keyboard.press('ArrowLeft');
    assert(await page.locator('#savedItems').isVisible());
    await page.keyboard.press('Escape');
    const abreCatalogo=async()=>{
      await page.click('#savedRoutes');
      await page.click('#tabTrabakutik');
      assert(await page.locator('#savedItems').isHidden());
    };
    await abreCatalogo();
    const searchBox=await page.locator('#search').boundingBox();
    const filterBox=await page.locator('#routeListScope').boundingBox();
    assert(searchBox.y+searchBox.height<=filterBox.y,'la búsqueda queda encima de los filtros');
    await page.locator('#search').click();
    assert(await page.locator('#routeDialog').isVisible(),'tocar dentro conserva el selector');
    // La salida con mas salidas de otras rutas a menos de 1 km, no la de la
    // primera ruta de la lista: desde el 22 nov 2026 esa es Uguna, en Gorbeia,
    // sin ninguna ruta de senderismo cerca, y la prueba de los colores de
    // fondo fallaba sin que la pagina tuviera nada mal. Asi no depende del
    // orden de la lista.
    const salidas=JSON.parse(fs.readFileSync(path.join(root,'data/trailhead.json'),'utf8')).tracks.map(t=>t.points[0]);
    const cerca=(a,b)=>Math.hypot((a[0]-b[0])*111195,(a[1]-b[1])*111195*Math.cos(a[0]*Math.PI/180))<1000;
    const origen=salidas.reduce((m,p)=>salidas.filter(q=>cerca(p,q)).length>salidas.filter(q=>cerca(m,q)).length?p:m);
    await page.evaluate(([lat,lon]) => {
      window.TrabakutikAndroid.getLastLocation = () => JSON.stringify({lat,lon,age:0,accuracy:5});
    },origen.slice(0,2));
    await page.locator('#items .routeitem').first().click();
    // Con el perfil desplegado el recuadro de información se esconde a
    // propósito (más mapa mientras no se está navegando): hay que recogerlo
    // para ver la leyenda, igual que haría alguien mirando el mapa.
    const perfilAbierto=page.locator('#toggleProfile[aria-expanded=true]');
    if (await perfilAbierto.isVisible()) await perfilAbierto.click();
    await page.click('#eye');
    await page.locator('#backgroundRouteLegend').waitFor({state:'visible'});
    await abreCatalogo();
    await page.locator('[data-scope="near"]').click();
    assert.match(await page.locator('#items .routeitem').first().textContent(), /0 m hasta el trazado/);
    assert.match(await page.locator('#items .routeitem').first().textContent(), /Senderismo|E-bike|Mixta/);
    assert(await page.evaluate(() => {
      const fondo=document.querySelector('.leaflet-rutasDeFondo-pane');
      const activa=document.querySelector('.leaflet-rutaActiva-pane');
      return fondo?.querySelector('canvas')&&activa?.querySelector('canvas')
        &&Number(getComputedStyle(fondo).zIndex)<Number(getComputedStyle(activa).zIndex);
    }),'los trazados de fondo quedan bajo la ruta activa');
    assert.equal(await page.locator('.leaflet-rutasDeFondo-pane').evaluate(el=>getComputedStyle(el).opacity),'0.78');
    await page.keyboard.press('Escape');
    await page.evaluate(() => {
      window.__coloresCapa=[];
      const aplica=L.Polyline.prototype.setStyle;
      L.Polyline.prototype.setStyle=function(estilo){
        if(estilo.color)window.__coloresCapa.push([this.options.pane,estilo.color]);
        return aplica.call(this,estilo);
      };
    });
    await page.evaluate(()=>{const s=document.getElementById('basemap');s.value='pnoa';s.dispatchEvent(new Event('change'));});
    assert(await page.evaluate(()=>window.__coloresCapa.some(([pane,color])=>pane==='rutaActiva'&&color==='#ffffff')));
    assert(await page.evaluate(()=>window.__coloresCapa.some(([pane,color])=>pane==='rutasDeFondo'&&color==='#76ff03')));
    await page.evaluate(()=>{const s=document.getElementById('basemap');s.value='ign';s.dispatchEvent(new Event('change'));});
    assert(await page.evaluate(()=>window.__coloresCapa.some(([pane,color])=>pane==='rutaActiva'&&color==='#071822')));

    await page.reload();
    await abreCatalogo();
    await page.locator('#savedDialog').click({position:{x:3,y:3}});
    assert(await page.locator('#savedDialog').isHidden(),'tocar fuera cierra el selector');
    await page.click('#savedRoutes');
    await page.keyboard.press('Escape');
    assert(await page.locator('#savedDialog').isHidden(),'Escape cierra Mis rutas');
    console.log('PASS Chromium: barra compacta sin botones de zoom');
    await page.setViewportSize({ width: 390, height: 844 });
    await page.evaluate(()=>{const s=document.getElementById('basemap');s.value='ign';s.dispatchEvent(new Event('change'));});
    assert.match(await page.locator("#mapCredit").textContent(), /conexión/);
    const abreSelectorGpx = async () => {
      const selector = page.waitForEvent('filechooser');
      await page.click('#importGpxBtn');
      assert(await page.locator('#savedDialog').isHidden(),'Importar GPX abre el selector directamente');
      return selector;
    };
    let invalidImport='';
    const dialogCheck=dialog=>{invalidImport=dialog.message()};
    page.on('dialog',dialogCheck);
    await (await abreSelectorGpx()).setFiles({
      name:'coordenada-ausente.gpx',mimeType:'application/gpx+xml',
      buffer:Buffer.from('<gpx><trk><trkseg><trkpt lon="-2"/><trkpt lat="43.1" lon="-2.1"/></trkseg></trk></gpx>')
    });
    await page.waitForFunction(()=>document.querySelector('#status').textContent==='Error al importar GPX');
    assert.match(invalidImport,/Faltan coordenadas/);
    assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('trabakutik-gps-creadas-v1')||'[]').length),0);
    page.off('dialog',dialogCheck);

    const pts = Array.from(
      { length: 101 },
      (_, i) =>
        `<trkpt lat="${43 + i * 0.00001}" lon="-2"><ele>${100 + 2 * Math.min(i, 100 - i)}</ele></trkpt>`,
    ).join("");
    await (await abreSelectorGpx()).setFiles({
      name: "prueba-cima.gpx",
      mimeType: "application/gpx+xml",
      buffer: Buffer.from(
        "<gpx><trk><name>Prueba cima</name><trkseg>" +
          pts +
          "</trkseg></trk></gpx>",
      ),
    });
    await page.locator('#savedDialog').waitFor();
    assert.equal(await page.locator('#tabSaved').getAttribute('aria-selected'),'true');
    await page
      .getByRole("button", { name: /Prueba cima · GPX importado/ })
      .click();
    assert.equal(
      await page
        .getByRole("button", { name: "▶ Navegar", exact: true })
        .count(),
      0,
    );
    assert(await page.locator("#recordStart").isVisible());
    assert.equal(await page.locator('#gpsState').textContent(),'GPS sin iniciar');
    assert.equal(await page.locator('#pantallaCruces, #iconoModo').count(),0);
    const audioDrawings=[];
    for(const modo of ['voz','pitidos','silencio']){
      assert.equal(await page.locator('#audioMode').getAttribute('data-modo'),modo);
      audioDrawings.push(await page.locator('#audioIcon').innerHTML());
      await page.click('#audioMode');
    }
    assert.equal(new Set(audioDrawings).size,3,'cada modo sonoro tiene su propio dibujo');
    assert.equal(
      await page.locator("#appVersion").textContent(),
      "Trabakutik GPS 4.9.3",
      "el numero de version se ve en la app",
    );
    assert.match(await page.locator("#distance").textContent(), /\+96 \/ -96/);
    fs.mkdirSync(path.join(root, ".test-artifacts"), { recursive: true });
    await page.screenshot({
      path: path.join(root, ".test-artifacts/gps-390.png"),
    });
    await page.click("#recordStart");
    await page.waitForFunction(
      () => window.__native.navigating && window.__native.recording,
    );
    await page.waitForFunction(()=>document.querySelector('#gpsState').dataset.estado==='recibiendo');
    assert(await page.locator('#gpsState').isVisible(),'el GPS sigue visible con los mandos ocultos');
    assert.equal(await page.locator('.leaflet-rutasDeFondo-pane').evaluate(el=>getComputedStyle(el).opacity),'0.4');

    assert.match(await page.locator('#gpsState').textContent(),/±5 m/);
    for(const width of [320,390,768,1280]){
      await page.setViewportSize({width,height:844});
      const gpsBox=await page.locator('#gpsState').boundingBox();
      for(const id of ['mandosMapa']){
        const toolsBox=await page.locator('#'+id).boundingBox();
        assert(gpsBox.x>=0&&(gpsBox.x+gpsBox.width<=toolsBox.x||toolsBox.x+toolsBox.width<=gpsBox.x||gpsBox.y+gpsBox.height<=toolsBox.y||toolsBox.y+toolsBox.height<=gpsBox.y),'estado GPS sin tapar '+id+' a '+width);
      }
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'sin desborde durante la guía');
      await page.screenshot({path:path.join(root,'.test-artifacts/gps-activo-'+width+'.png')});
    }
    await page.setViewportSize({width:390,height:844});
    await page.evaluate(()=>window.__native.locationEnabled=false);
    await page.waitForFunction(()=>document.querySelector('#gpsState').dataset.estado==='apagada');
    await page.evaluate(()=>{window.__native.locationEnabled=true;window.__native.accuracy=45});
    await page.waitForFunction(()=>document.querySelector('#gpsState').textContent.includes('±45 m'));
    assert.equal(await page.locator('#gpsState').getAttribute('data-estado'),'impreciso');
    // Se envejece la POSICION, no se adelanta el reloj. Congelar el reloj
    // de la pagina lo dejaba parado el resto de la prueba, y a partir de ahi
    // todo lo que depende de que pase el tiempo -el vigilante de GPS, la
    // tregua de 8 s al parar- ya no se ejercitaba de verdad.
    // 28 s: pasa de los 25 que caducan la posicion y no llega a los 30 con
    // los que el puente nativo la descarta antes de entregarla.
    await page.evaluate(()=>{window.__native.fixedTime=Date.now()-28000;window.__native.accuracy=5});
    await page.waitForFunction(()=>document.querySelector('#gpsState').dataset.estado==='sin-senal');
    await page.evaluate(()=>window.__native.fixedTime=null);
    await page.waitForFunction(()=>document.querySelector('#gpsState').dataset.estado==='recibiendo');
    await page.evaluate(() => {
      window.__native.points = [
        [43, -2],
        [43.1, -2],
      ];
      window.__native.complete = false;
    });
    await page.waitForTimeout(1300);
    await page.evaluate(() => window.trabakutikSyncNative());
    // Al arrancar la guia la pantalla se despeja: la botonera de abajo se
    // esconde sola y vuelve con el boton de mandos. Hay que pasar por ahi,
    // igual que en el monte, para poder pulsar Parar.
    assert(
      !(await page.locator("#recordStop").isVisible()),
      "al grabar, la botonera se esconde sola",
    );
    assert(await page.locator("#despeja").isVisible());
    await page.click("#despeja");
    assert(
      await page.locator("#recordStop").isVisible(),
      "el boton de mandos devuelve la botonera",
    );
    await page.click("#recordStop");
    assert.equal(await page.locator('#gpsState').textContent(),'GPS detenido');
    assert.equal(await page.locator('.leaflet-rutasDeFondo-pane').evaluate(el=>getComputedStyle(el).opacity),'0.78');

    assert(
      await page.locator("#saveRecording").isVisible(),
      "al parar, la botonera vuelve sin tocar nada",
    );
    await page.click("#saveRecording");
    assert.equal(
      await page.evaluate(() => window.__native.saves),
      1,
      "se exporta el GPX nativo completo",
    );
    assert.deepEqual(errors, [], "errores JS");
    await context.close();
    console.log(
      "PASS Chromium: apertura, 4 anchos, IGN, importar/reabrir GPX, inicio único de navegación/grabación, Parar y exportar completo",
    );
    // HAY VERSION NUEVA DE LA APP. El puente dice 4.9.3 y instalar.html, el
    // de verdad que sirve este mismo servidor, la ultima publicada: tiene que
    // salir el aviso, caber a 320 px, cerrarse y no volver al recargar. Y en
    // un navegador, sin app, no sale nunca.
    {
      const ctxV = await browser.newContext({viewport:{width:320,height:700},serviceWorkers:'block'});
      await setup(ctxV);
      const pv = await ctxV.newPage(), fallosV = [];
      pv.on("pageerror", (e) => fallosV.push(e.message));
      await pv.goto(base + "nuevo.html");
      await pv.waitForSelector("#appUpdate:not(.hidden)", { timeout: 10000 });
      const publicada = fs.readFileSync(path.join(root, "instalar.html"), "utf8").match(/<!--VER-->([\d.]+)<!--\/VER-->/)[1];
      assert.match(await pv.locator("#appUpdateTexto").textContent(), new RegExp(publicada.replace(/\./g, "\\.") + ".*tienes la 4\\.9\\.3"));
      assert.equal(await pv.locator("#appUpdateTexto").getAttribute("href"), "https://eltzubi.github.io/trabakutik-gps-pruebas/instalar.html");
      assert(await pv.locator("#appUpdate").isVisible(), "el aviso se ve al entrar");
      assert(await pv.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "el aviso no desborda a 320 px");
      const cierre = await pv.locator("#appUpdateCerrar").boundingBox();
      assert(cierre.width >= 44 && cierre.height >= 44, "la equis se puede tocar con el dedo");
      await pv.screenshot({ path: path.join(root, ".test-artifacts/aviso-version-320.png") });
      await pv.click("#appUpdateCerrar");
      assert(!(await pv.locator("#appUpdate").isVisible()), "la equis lo cierra");
      await pv.reload();
      await pv.waitForTimeout(1500);
      assert(!(await pv.locator("#appUpdate").isVisible()), "cerrado no vuelve hasta la siguiente version");
      assert.deepEqual(fallosV, [], "errores JS");
      await ctxV.close();
      const web = await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
      const pw = await web.newPage();
      await pw.goto(base + "nuevo.html");
      await pw.waitForTimeout(1500);
      assert(!(await pw.locator("#appUpdate").isVisible()), "en un navegador, sin app, no hay APK que actualizar");
      await web.close();
      console.log("PASS Chromium: aviso de APK nueva al entrar, a 320 px, se cierra y no sale en la web");
    }
    // PARAR DESDE LA NOTIFICACION. El servicio hace finish() solo y la pagina
    // se entera por los sondeos: tiene que acabar con Guardar a la vista, sin
    // GPS propio encendido y diciendo que la salida ha terminado. Antes se
    // quedaba en «Localizando…» con el GPS apagado.
    {
      const aviso = await browser.newContext({viewport:{width:390,height:844}});
      await setup(aviso);
      await aviso.addInitScript(()=>{
        let vivos=0;
        // setup() ya dejo un geolocation de mentira; se le cuentan los relojes.
        const g=navigator.geolocation;
        g.watchPosition=()=>{vivos++;return 1};g.clearWatch=()=>{vivos--};
        window.__watchVivos=()=>vivos;
      });
      const pagina = await aviso.newPage(), fallos = [];
      pagina.on("pageerror", (e) => fallos.push(e.message));
      pagina.on("dialog", (dialog) => dialog.accept());
      await pagina.goto(base + "nuevo.html");
      await pagina.click("#recordStart");
      await pagina.waitForFunction(() => window.__native.recording);
      await pagina.evaluate(() => {
        window.__native.points = [[43.2,-2.5],[43.2001,-2.5001],[43.2002,-2.5002]];
      });
      await pagina.waitForTimeout(5000);
      await pagina.evaluate(() => {
        window.__native.active = false;
        window.__native.recording = false;
        window.__native.navigating = false;
      });
      await pagina.waitForFunction(
        () => !document.getElementById("saveRecording").classList.contains("hidden"),
        null, { timeout: 15000 });
      await pagina.waitForTimeout(1500);
      assert.match(await pagina.locator("#status").textContent(), /^Salida finalizada/,
        "al parar desde la notificacion la pagina dice que la salida ha terminado");
      assert.equal(await pagina.evaluate(() => window.__watchVivos()), 0,
        "y no deja encendido el GPS de la pagina");
      assert.deepEqual(fallos, [], "errores JS");
      await aviso.close();
      console.log("PASS Chromium: Parar desde la notificacion deja Guardar, GPS apagado y «Salida finalizada»");
    }
    // Coordenadas ficticias, lejos de las rutas: crear no necesita publicar
    // ni recuperar un trazado privado del servidor.
    // Tocar una línea del catálogo abre el recorrido entero sin cargarlo.
    {
      const ctxVista=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
      await setup(ctxVista);
      const html=fs.readFileSync(path.join(root,'nuevo.html'),'utf8');
      await ctxVista.route('**/nuevo.html',r=>r.fulfill({contentType:'text/html',body:
        html.replace('})();\n</script>','window.__vistaMapa={map,get elegida(){return chosen},guiar(){navegaNativo=true;followGps=false},get guia(){return guiaIniciada()},pruebaGps(){followGps=true;manualMapUntil=0;onFix({coords:{latitude:43.2,longitude:-2.5,accuracy:5,heading:null,speed:0}})}};})();\n</script>')}));
      const rutas=[
        {href:'prueba-oeste.html',color:'teal',points:[[43.17,-2.556],[43.19,-2.556],[43.21,-2.556]]},
        {href:'prueba-este.html',color:'violet',points:[[43.17,-2.548],[43.19,-2.548],[43.21,-2.548]]},
      ];
      await ctxVista.route('**/data/trailhead.json',r=>r.fulfill({json:{tracks:rutas}}));
      await ctxVista.route('https://raw.githubusercontent.com/eltzubi/Rutas-Mallabia/main/data/prueba-este.json',r=>
        r.fulfill({json:{tracks:[{points:rutas[1].points}]}}));
      const pv=await ctxVista.newPage();
      await pv.goto(base+'nuevo.html');
      await pv.waitForFunction(()=>window.__vistaMapa);
      await pv.evaluate(()=>window.__vistaMapa.map.setView([43.19,-2.552],14));
      if(await pv.getAttribute('#eye','aria-pressed')!=='true')await pv.click('#eye');
      await pv.waitForFunction(()=>window.__vistaMapa.map.getPane('rutasDeFondo').querySelector('canvas'));
      const tocaRuta=async lon=>{
        const punto=await pv.evaluate(lon=>{
          const m=window.__vistaMapa.map;
          const p=m.latLngToContainerPoint([43.19,lon]),r=m.getContainer().getBoundingClientRect();
          return {x:r.left+p.x,y:r.top+p.y};
        },lon);
        await pv.mouse.click(punto.x,punto.y);
      };
      await tocaRuta(-2.556);
      await pv.waitForSelector('#vistaRuta:not([hidden])');
      const oeste=await pv.locator('#vistaRutaNombre').textContent();
      assert.equal(await pv.evaluate(()=>window.__vistaMapa.elegida),-1);
      assert.match(await pv.locator('#vistaRutaFicha').getAttribute('href'),/prueba-oeste/);
      assert(await pv.evaluate(()=>{
        const vista=window.__vistaMapa,centro=vista.map.getCenter();
        vista.pruebaGps();
        return centro.equals(vista.map.getCenter());
      }),'el GPS no mueve el mapa mientras se previsualiza');

      const completa=await pv.evaluate(()=>{
        let n=0,vista=false;
        const {map:m}=window.__vistaMapa;
        m.eachLayer(l=>{if(l.options?.color==='#ff4faa'){
          const mapa=document.querySelector('#map').getBoundingClientRect();
          const rot=m.getContainer().getBoundingClientRect();
          const puntos=l.getLatLngs();
          n++;
          vista=puntos.length===3&&puntos.every(q=>{
            const p=m.latLngToContainerPoint(q);
            return rot.left+p.x>=mapa.left&&rot.left+p.x<=mapa.right&&rot.top+p.y>=mapa.top&&rot.top+p.y<=mapa.bottom;
          });
        }});
        return n===1&&vista;
      });
      assert(completa,'el trazo completo queda dentro del mapa visible');
      await tocaRuta(-2.548);
      await pv.waitForFunction(oeste=>document.querySelector('#vistaRutaNombre').textContent!==oeste,oeste);
      assert.match(await pv.locator('#vistaRutaFicha').getAttribute('href'),/prueba-este/);
      await pv.click('#vistaRutaElegir');
      await pv.waitForFunction(()=>window.__vistaMapa.elegida===1);
      assert(await pv.locator('#vistaRuta').isHidden());

      // Guiando (9 dic 2026): tocar otra ruta la marca sin mover el mapa ni
      // cambiar nada; cambiar exige el botón, y un doble toque no la abre.
      // El servicio de mentira tambien tiene que decir que guia: miraPosicionNativa le
      // pregunta cada segundo y, si dice que no, apaga navegaNativo. Segun cayera ese
      // segundo, la prueba salia verde o roja (22 dic 2026).
      await pv.evaluate(()=>{window.__native.active=true;window.__native.navigating=true;window.__vistaMapa.guiar()});
      assert(await pv.evaluate(()=>window.__vistaMapa.guia),'la prueba guía de verdad');
      await pv.evaluate(()=>window.__vistaMapa.map.setView([43.19,-2.552],14,{animate:false}));
      await pv.waitForTimeout(700);
      const centroAntes=await pv.evaluate(()=>window.__vistaMapa.map.getCenter());
      const puntoOeste=await pv.evaluate(()=>{const m=window.__vistaMapa.map;const p=m.latLngToContainerPoint([43.19,-2.556]),r=m.getContainer().getBoundingClientRect();return {x:r.left+p.x,y:r.top+p.y}});
      await pv.mouse.dblclick(puntoOeste.x,puntoOeste.y);
      await pv.waitForTimeout(500);
      assert(await pv.locator('#vistaRuta').isHidden(),'un doble toque para acercar no abre la vista previa');
      await pv.evaluate(c=>window.__vistaMapa.map.setView(c,14,{animate:false}),centroAntes);
      await pv.waitForTimeout(700);
      await tocaRuta(-2.556);
      await pv.waitForSelector('#vistaRuta:not([hidden])');
      assert.equal(await pv.locator('#vistaRutaElegir').textContent(),'Cambiar a esta ruta');
      assert.equal(await pv.evaluate(()=>window.__vistaMapa.elegida),1,'tocar no cambia la ruta guiada');
      assert(await pv.evaluate(c=>{const a=window.__vistaMapa.map.getCenter();return Math.abs(a.lat-c.lat)<1e-9&&Math.abs(a.lng-c.lng)<1e-9},centroAntes),'guiando, la vista previa no mueve el mapa');
      await pv.click('#vistaRutaElegir');
      await pv.waitForFunction(()=>window.__vistaMapa.elegida===0);
      assert(await pv.evaluate(()=>window.__vistaMapa.guia),'cambiar de ruta sigue guiando');
      await ctxVista.close();
      console.log('PASS Chromium: tocar otra línea cambia la vista previa y Elegir ruta confirma; guiando, marca sin mover el mapa');
    }

    // SIN SERVICE WORKER EN ESTE CONTEXTO. El puente window.__creator se
    // inyecta interceptando la peticion de nuevo.html, y Playwright no
    // intercepta lo que sirve el service worker: al recargar, la pagina salia
    // de su cache sin el puente y la prueba moria con «__creator undefined».
    // El service worker tiene su propio contexto mas abajo, el de sin conexion.
    const personal = await browser.newContext({viewport:{width:390,height:844},hasTouch:true,serviceWorkers:'block'});
    await setup(personal);
    // El creador vive dentro de una IIFE. Solo esta respuesta de prueba
    // expone el estado: la página y la APK entregadas no llevan este puente.
    await personal.route('**/nuevo.html',async route=>{
      const source=fs.readFileSync(path.join(root,'nuevo.html'),'utf8');
      const end='\n})();\n</script>';
      assert(source.includes(end));
      const bridge=`window.__creator={map,mueveAnclaGps,nodosManualesGps,MotorSenderismo,onFix,
        get redGps(){return redGps},get drawPoints(){return drawPoints},
        get drawLayer(){return drawLayer},get anclasGps(){return anclasGps},
        get tramosGps(){return tramosGps},get routePoints(){return routePoints}};`;
      await route.fulfill({contentType:'text/html',body:source.replace(end,'\n'+bridge+end)});
    });
    let failPlanner=false,plannerRequests=0,plannerCortas=0;
    // Polilinea de Valhalla: 6 decimales.
    const codificaValhalla=pts=>{
      let salida='',lat=0,lon=0;
      const trozo=v=>{let s='',x=v<0?~(v<<1):(v<<1);
        while(x>=0x20){s+=String.fromCharCode((0x20|(x&0x1f))+63);x>>=5}
        return s+String.fromCharCode(x+63)};
      for(const p of pts){
        const la=Math.round(p[0]*1e6),lo=Math.round(p[1]*1e6);
        salida+=trozo(la-lat)+trozo(lo-lon);lat=la;lon=lo;
      }
      return salida;
    };
    // El planificador está simulado: no se envían posiciones a ningún servidor.
    // Va por POST a /route; las alturas, que son del mismo servidor, siguen
    // atendidas por su propia intercepción, mas abajo.
    await personal.route('https://valhalla1.openstreetmap.de/route',async route=>{
      // La segunda opinion (el camino mas corto, ver eligeTramosCortos) se
      // cuenta aparte: lo que se mide aqui son los tramos pedidos.
      if(JSON.parse(route.request().postData()||'{}').costing_options)plannerCortas++;else plannerRequests++;
      if(failPlanner){
        await route.fulfill({status:400,contentType:'application/json',
          body:JSON.stringify({error_code:171,error:'No suitable edges near location'})});
        return;
      }
      const pedido=JSON.parse(route.request().postData()||'{}');
      const puntos=(pedido.locations||[]).map(l=>[l.lat,l.lon]);
      const legs=puntos.slice(1).map((p,i)=>({shape:codificaValhalla(
        [puntos[i],[puntos[i][0],puntos[i][1]+.001],[p[0],p[1]+.001],p])}));
      await route.fulfill({contentType:'application/json',
        body:JSON.stringify({trip:{status:0,units:'kilometers',
          locations:puntos.map(p=>({lat:p[0],lon:p[1],type:'break'})),legs}})});
    });
    let failHeights=false;
    await personal.route('https://valhalla1.openstreetmap.de/height?**',async route=>{
      const q=JSON.parse(new URL(route.request().url()).searchParams.get('json'));
      if(failHeights){await route.fulfill({status:503,body:'No disponible'});return}
      // Terreno sintético: subida y bajada a lo largo del recorrido.
      await route.fulfill({contentType:'application/json',body:JSON.stringify({shape:q.shape,height:q.shape.map((p,i)=>100+3*Math.min(i,q.shape.length-1-i))})});
    });
    const creator=await personal.newPage(),creatorErrors=[];
    creator.on('pageerror',e=>creatorErrors.push(e.message));
    creator.on('dialog',d=>d.accept(d.type()==='prompt'?'Ruta personal de prueba':undefined));
    await creator.goto(base+'nuevo.html');
    assert.equal(await creator.locator('#plus,#minus').count(),0,'zoom solo con gestos');
    await creator.click('#crearDesdeRuta');
    assert.equal(await creator.locator('#plus,#minus').count(),0,'también al crear');
    await creator.waitForFunction(()=>window.__creator&&window.__creator.redGps!==null);
    assert.equal(await creator.locator('#drawMethod').count(),0,'un único creador sin selector');
    assert(!(await creator.locator('#plannerStatus').isVisible()),'sin aviso fijo al entrar');
    await creator.evaluate(()=>{
      const {map}=window.__creator;
      map.fire('click',{latlng:L.latLng(43.01,-2.01)});
      map.fire('click',{latlng:L.latLng(43.0103,-2.0105)});
    });
    await creator.waitForFunction(()=>window.__creator.tramosGps.length===2);
    assert.equal(plannerRequests,1);
    await creator.waitForTimeout(1500);
    assert.equal(plannerCortas,1,'y una peticion del camino mas corto, la segunda opinion');
    await creator.waitForFunction(()=>window.__creator.drawPoints.length>1&&window.__creator.drawPoints.every(p=>Number.isFinite(p[2]))&&!document.querySelector('#saveCreated').disabled);
    assert(await creator.evaluate(()=>window.__creator.drawPoints.length>=4),'conserva la curva del motor');
    assert(!(await creator.locator('#elevationSvg').isVisible()),'el gráfico arranca plegado al crear');
    assert(await creator.locator('.elevation-stats').isVisible(),'el resumen queda visible con el gráfico plegado');
    assert.deepEqual(await creator.locator('.gps-dot').allTextContents(),['A','B']);
    assert.equal(await creator.locator('.gps-dot.es-destino').textContent(),'B');
    // Mandos nuevos: los originales quedan escondidos y se manejan desde aqui.
    assert(await creator.locator('#creaDeshacer').isVisible()&&await creator.locator('#creaMas').isVisible());
    const originalViewport=creator.viewportSize();
    for(const size of [{width:320,height:568},{width:568,height:320}]){
      await creator.setViewportSize(size);
      const dock=await creator.locator('#creadorDock').boundingBox();
      const profile=await creator.locator('#elevationPanel').boundingBox();
      assert(dock.y>=0&&dock.y+dock.height<=profile.y,'creador visible por encima del resumen');
      await creator.click('#creaMas');
      const menu=await creator.locator('#creaMenu').boundingBox();
      assert(menu.y>=0&&menu.x>=0&&menu.x+menu.width<=size.width,`menú del creador dentro de ${size.width}×${size.height}: ${JSON.stringify(menu)}`);
      await creator.click('#creaMas');
    }
    await creator.setViewportSize(originalViewport);
    assert(!(await creator.locator('#createActions').isVisible()),'la fila vieja no se ve');
    assert.match(await creator.locator('#creaTiempo').textContent(),/andando/);
    assert.match(await creator.locator('#creaEsfuerzo').textContent(),/Esfuerzo/);
    assert(await creator.locator('#creaRehacer').isDisabled(),'sin nada que rehacer');
    await creator.click('#toggleProfile');
    assert(await creator.locator('#elevationSvg').isVisible(),'el perfil de senderos nuevos se puede desplegar');
    await creator.click('#toggleProfile');
    assert.match(await creator.locator('#profileGain').textContent(),/↑ [1-9]/);
    assert.match(await creator.locator('#profileLoss').textContent(),/↓ [1-9]/);
    assert(!/sin datos|Sin alturas/.test(await creator.locator('#elevationSlope').textContent()),'pendiente al marcar');
    await creator.screenshot({path:path.join(root,'.test-artifacts/planificador-con-desnivel.png')});
    const opciones=await personal.newPage();
    await opciones.route('**/data/trailhead.json',r=>r.fulfill({json:{tracks:[{
      href:'ugunaotzarreta.html',color:'violet',
      points:Array.from({length:6},(_,i)=>[43.01+i*.001,-2.01]),
    }]}}));
    opciones.on('dialog', d=>d.accept());
    await opciones.goto(base+'nuevo.html');
    await opciones.click('#crearDesdeRuta');
    await opciones.waitForFunction(()=>window.__creator?.redGps);
    assert.deepEqual(await opciones.locator('#creadorModo button').allTextContents(),['Puntos','De A a B','＋ Ruta mía']);
    assert.doesNotMatch(await opciones.locator('#creadorDock').textContent(),/Senderismo/);
    assert.equal(await opciones.locator('#creadorDock select').count(),0);
    await opciones.evaluate(()=>{
      const {map,onFix,MotorSenderismo}=window.__creator;
      map.setView([43.3,-2.7],16,{animate:false});
      onFix({coords:{latitude:43.2,longitude:-2.5,accuracy:5,heading:null,speed:0}});
      MotorSenderismo.fetchAlternatives=async(a,b)=>[-1,0,1].map((lado,i)=>({
        parts:[[[...a,100], [(a[0]+b[0])/2,(a[1]+b[1])/2+.003*lado,i===1?190:110], [...b,110]]],
        comparison:{distance:550+50*i,ascent:null},
        carretera:i===2,
      }));
    });
    assert(Math.abs(await opciones.evaluate(()=>window.__creator.map.getCenter().lat)-43.3)<.0001);
    await opciones.route('https://www.cartociudad.es/geocoder/api/geocoder/candidates?**',r=>
      r.fulfill({json:[{address:'Elgeta',province:'Gipuzkoa',id:'20033',type:'poblacion',lat:0,lng:0}]}));
    await opciones.route('https://www.cartociudad.es/geocoder/api/geocoder/find?**',r=>
      r.fulfill({json:{lat:43.015,lng:-2.01}}));
    const extremos=async(buscar=false)=>{
      await opciones.click('#modoDosPuntos');
      assert.match(await opciones.locator('#alternativasEstado').textContent(),/Marca el inicio/);
      if(buscar){
        await opciones.click('#altMiPosicion');
      }else{
        await opciones.evaluate(()=>window.__creator.map.fire('click',{latlng:L.latLng(43.01,-2.01)}));
      }
      assert.match(await opciones.locator('#alternativasEstado').textContent(),/Marca el destino/);
      if(buscar){
        await opciones.click('#altBuscarDestino');
        await opciones.locator('#destinoNombre').fill('Elgeta');
        await opciones.locator('#destinoForm button[type=submit]').click();
        await opciones.getByRole('button',{name:'Elgeta · Gipuzkoa'}).click();
      }else{
        await opciones.evaluate(()=>window.__creator.map.fire('click',{latlng:L.latLng(43.015,-2.01)}));
      }
      await opciones.locator('#alternativasLista .alternativa').nth(2).waitFor();
    };
    await extremos();
    const colores=opciones.locator('#alternativasLista .alternativa');
    assert.match(await colores.nth(0).textContent(),/100 % Trabakutik/);
    assert.match(await colores.nth(0).textContent(),/↑ 90 m/);
    assert.match(await colores.nth(1).textContent(),/Más corta/);
    assert.match(await colores.nth(2).textContent(),/Carretera · bici/);
    const cuentaTrazos=(prop,valor)=>opciones.evaluate(({prop,valor})=>{
      let n=0;
      window.__creator.map.eachLayer(l=>{if(l instanceof L.Polyline&&l.options[prop]===valor)n++});
      return n;
    },{prop,valor});
    assert.equal(await cuentaTrazos('dashArray','6 8'),2,'se ven las otras dos rutas discontinuas');
    assert.equal(await cuentaTrazos('color','#f1fff0'),1,'el tramo conocido queda marcado');
    const detalle=opciones.locator('.alternativaDocumentada');
    await detalle.locator('summary').click();
    assert.equal(await detalle.getByRole('link').getAttribute('href'),'https://trabakutik.com/ugunaotzarreta.html');
    await detalle.locator('summary').click();
    await opciones.getByRole('button',{name:/Ver rampa/}).click();
    assert.equal(await cuentaTrazos('color','#fff0ae'),1);
    await colores.nth(1).click();
    assert.equal(await cuentaTrazos('color','#fff0ae'),0);
    assert.equal(await cuentaTrazos('color','#f1fff0'),0,'la marca acompaña a la ruta activa');
    assert.equal(await colores.nth(1).getAttribute('aria-pressed'),'true');
    for(const size of [{width:320,height:568},{width:568,height:320}]){
      await opciones.setViewportSize(size);
      const panel=await opciones.locator('#creadorDock').boundingBox();
      assert(panel.y>=0&&panel.x+panel.width<=size.width,'comparación dentro de la pantalla');
      const elegir=opciones.getByRole('button',{name:'Elegir ruta',exact:true});
      const box=await elegir.boundingBox();
      assert(box.y+box.height<=size.height&&box.height>=44,'elegir ruta visible y pulsable');
    }
    await opciones.setViewportSize({width:390,height:844});
    await opciones.getByRole('button',{name:'Descartar',exact:true}).click();
    assert.equal(await opciones.evaluate(()=>window.__creator.drawPoints.length),0);
    await extremos(true);
    await opciones.getByRole('button',{name:'Elegir ruta',exact:true}).click();
    await opciones.waitForFunction(()=>window.__creator.drawPoints.length>=3);
    assert.deepEqual(await opciones.evaluate(()=>{
      const pts=window.__creator.drawPoints;
      return [pts[0].slice(0,2),pts.at(-1).slice(0,2)];
    }),[[43.2,-2.5],[43.015,-2.01]]);
    await opciones.close();
    console.log('PASS Chromium: solo Senderismo, un fix de GPS no recentra la vista del creador y alternativas que se pueden elegir o descartar');
    const oiz=await personal.newPage();
    const inicioOiz=[43.21008,-2.546398,418],cimaOiz=[43.227608,-2.591572,1025];
    const trackOiz=Array.from({length:80},(_,i)=>
      inicioOiz.map((v,j)=>v+(cimaOiz[j]-v)*i/79));
    await oiz.route('**/data/trailhead.json',r=>r.fulfill({json:{tracks:[{
      href:'oiz.html',color:'violet',points:trackOiz.map(p=>p.slice(0,2)),
    }]}}));
    await oiz.route('https://raw.githubusercontent.com/eltzubi/Rutas-Mallabia/main/data/oiz.json',r=>
      r.fulfill({json:{tracks:[{points:trackOiz}]}}));
    await oiz.route('https://www.cartociudad.es/geocoder/api/geocoder/candidates?**',r=>
      r.fulfill({json:[{address:'Oiz',province:'Navarra',id:'31187',type:'Municipio',lat:0,lng:0}]}));
    oiz.on('dialog',d=>d.accept());
    await oiz.goto(base+'nuevo.html');
    await oiz.click('#crearDesdeRuta');
    await oiz.waitForFunction(()=>window.__creator?.redGps);
    await oiz.evaluate(()=>{
      const {map,MotorSenderismo}=window.__creator;
      MotorSenderismo.fetchAlternatives=async()=>{throw new Error('Sin ruta en los motores')};
      map.setView([43.2105,-2.5461],16,{animate:false});
    });
    await oiz.click('#modoDosPuntos');
    await oiz.evaluate(()=>window.__creator.map.fire('click',{latlng:L.latLng(43.2105,-2.5461)}));
    await oiz.click('#altBuscarDestino');
    await oiz.locator('#destinoNombre').fill('Oiz');
    await oiz.locator('#destinoForm button[type=submit]').click();
    assert.match(await oiz.locator('#destinoResultados button').first().textContent(),/cima.*Bizkaia/);
    await oiz.getByRole('button',{name:'Oiz (cima) · Bizkaia'}).click();
    await oiz.getByRole('button',{name:/Track publicado/}).waitFor();
    assert.match(await oiz.locator('.alternativaAjuste').textContent(),/Salida ajustada [0-9]+ m/);
    await oiz.getByRole('button',{name:'Elegir ruta',exact:true}).click();
    await oiz.waitForFunction(()=>window.__creator.drawPoints.length>3);
    const extremosOiz=await oiz.evaluate(()=>{
      const pts=window.__creator.drawPoints;
      return [pts[0].slice(0,2),pts.at(-1).slice(0,2)];
    });
    assert(Math.abs(extremosOiz[0][0]-43.2105)>.0001,'la salida recortada conserva el track');
    assert.deepEqual(extremosOiz[1],cimaOiz.slice(0,2));
    await oiz.close();
    console.log('PASS Chromium: Trabakua a la cima de Oiz con el track publicado si fallan los motores');

    const biz=await personal.newPage();
    const oficial=JSON.parse(fs.readFileSync(path.join(root,'data/senderos-urdaibai.json'),'utf8'))
      .tramos.find(t=>t.codigo==='PR-BI 160');
    const coordsOficial=[100,160,190].map(i=>oficial.puntos[i].slice(0,2));
    const catalogosPedidos=[];
    biz.on('request',req=>{if(/\/data\/senderos-(bizkaia|urdaibai)\.json$/.test(req.url()))catalogosPedidos.push(req.url().split('/').pop())});
    biz.on('dialog',d=>d.accept());
    await biz.goto(base+'nuevo.html');
    assert.equal(catalogosPedidos.length,0,'el catálogo oficial no se carga para mostrar el mapa');
    await biz.click('#crearDesdeRuta');
    await biz.waitForFunction(()=>window.__creator?.redGps);
    await biz.evaluate(()=>{
      window.__creator.MotorSenderismo.fetchAlternatives=async(a,b)=>[{
        parts:[[[...a,100],[(a[0]+b[0])/2+.002,(a[1]+b[1])/2,110],[...b,100]]],
        comparison:{distance:1000,ascent:10},
      }];
    });
    const marcaOficial=async p=>biz.evaluate(p=>window.__creator.map.fire('click',{latlng:L.latLng(p)}),p);
    await biz.click('#modoDosPuntos');
    await marcaOficial(coordsOficial[0]);await marcaOficial(coordsOficial[1]);
    const tarjetaOficial=biz.getByRole('button',{name:/Tramo oficial/});
    await tarjetaOficial.waitFor();
    assert.equal(await tarjetaOficial.getAttribute('aria-pressed'),'true');
    assert.match(await biz.locator('.alternativaDocumentada summary').textContent(),/Gobierno Vasco/);
    const tramosAzules=()=>biz.evaluate(()=>{
      let n=0;
      window.__creator.map.eachLayer(l=>{if(l instanceof L.Polyline&&l.options.color==='#38bdf8')n++});
      return n;
    });
    assert.equal(await tramosAzules(),1);
    await biz.locator('.alternativa').nth(1).click();
    assert.equal(await tramosAzules(),0,'la opción oficial se oculta al elegir otro trazado');
    await tarjetaOficial.click();
    await biz.getByRole('button',{name:'Elegir ruta',exact:true}).click();
    await biz.locator('#creaFuente').waitFor();
    assert.equal(await biz.locator('#creaFuente').getAttribute('href'),oficial.url);
    await biz.click('#creaDeshacer');
    assert(await biz.locator('#creaFuente').isHidden());
    await biz.click('#creaDeshacer');
    assert.equal(await biz.evaluate(()=>window.__creator.anclasGps.length),0);
    for(const [i,p] of coordsOficial.entries()){
      await marcaOficial(p);
      await biz.waitForFunction(n=>window.__creator.anclasGps.length===n,i+1);
    }
    assert(await biz.locator('#creaFuente').isVisible());
    assert.deepEqual(catalogosPedidos.sort(),['senderos-bizkaia.json','senderos-urdaibai.json'],
      'una descarga de cada catálogo sirve para ambos modos');
    assert.equal(await biz.evaluate(()=>window.__creator.tramosGps.slice(1)
      .every(tr=>tr.oficial?.codigo==='PR-BI 160')),true);
    await biz.evaluate(()=>{window.TrabakutikAndroid.saveGpx=(name,gpx)=>window.__native.gpxOficial=gpx});
    await biz.click('#creaGuardar');
    await biz.click('#saveToMine');
    const guardada=await biz.evaluate(()=>JSON.parse(localStorage.getItem('trabakutik-gps-creadas-v1'))[0]);
    assert.match(guardada.fuentes[0],/PR-BI 160.*Eusko Jaurlaritza \/ Gobierno Vasco.*CC BY 4.0/);
    await biz.click('#downloadFromDialog');
    assert.match(await biz.evaluate(()=>window.__native.gpxOficial),/<desc>Track adaptado de PR-BI 160/);
    await biz.goto(base+'nuevo.html');
    await biz.waitForFunction(()=>window.__creator?.map);
    const acercaOficial=zoom=>biz.evaluate(([coords,zoom])=>{
      window.__creator.map.setView(coords,zoom,{animate:false});
    },[coordsOficial[0],zoom]);
    const leyendaOficial=biz.locator('#senderosOficialesLeyenda');
    const leyendaImportados=biz.locator('#senderosImportadosLeyenda');
    const kml=coordsOficial.map(([lat,lon],i)=>lon+','+lat+','+(100+i)).join(' ');
    await biz.locator('#importGpxFile').setInputFiles({
      name:'pista.kml',mimeType:'application/vnd.google-earth.kml+xml',
      buffer:Buffer.from('<kml xmlns="http://www.opengis.net/kml/2.2"><Placemark><name>Pista local</name>'+
        '<altitudeMode>absolute</altitudeMode><LineString><coordinates>'+kml+'</coordinates></LineString></Placemark></kml>'),
    });
    await biz.getByRole('button',{name:/Pista local · KML importado/}).waitFor();
    assert.deepEqual(await biz.evaluate(()=>JSON.parse(localStorage.getItem('trabakutik-gps-creadas-v1'))[0].points),
      coordsOficial.map((coords,i)=>[...coords,100+i]));
    await biz.keyboard.press('Escape');
    await acercaOficial(14);
    assert(await leyendaOficial.isHidden());
    await biz.click('#eye');
    await leyendaOficial.waitFor({state:'visible'});
    await leyendaImportados.waitFor({state:'visible'});
    assert(await biz.evaluate(()=>{
      const map=window.__creator.map;
      let trazos=0;
      map.eachLayer(l=>{
        if(l instanceof L.Polyline&&l.options.pane==='senderosOficiales'&&
          l.options.weight===2&&l.options.dashArray&&!l.options.interactive)trazos++;
      });
      return trazos>0&&Number(map.getPane('senderosOficiales').style.zIndex)<
        Number(map.getPane('rutaActiva').style.zIndex);
    }),'los senderos oficiales quedan bajo la ruta activa en línea fina y discontinua');
    await acercaOficial(12);
    await leyendaOficial.waitFor({state:'hidden'});
    await leyendaImportados.waitFor({state:'hidden'});
    await acercaOficial(14);
    await leyendaOficial.waitFor({state:'visible'});
    await biz.click('#eye');
    await leyendaOficial.waitFor({state:'hidden'});
    await biz.close();
    console.log('PASS Chromium: senderos oficiales en ambos modos y capa discreta con zoom');
    const btt=await personal.newPage();
    const descargasBtt=[];
    btt.on('request',r=>{if(r.url().includes('/data/btt-durangaldea/'))descargasBtt.push(r.url())});
    await btt.goto(base+'nuevo.html');
    await btt.waitForFunction(()=>window.__creator?.map);
    const zoomBtt=z=>btt.evaluate(z=>window.__creator.map.setView([43.173,-2.632],z,{animate:false}),z);
    const leyendaBtt=btt.locator('#bttDurangoLeyenda');
    await zoomBtt(14);
    assert(await leyendaBtt.isHidden());
    assert.equal(descargasBtt.length,0);
    await btt.click('#crearDesdeRuta');
    await leyendaBtt.waitFor({state:'visible'});
    assert.match(await leyendaBtt.locator('summary').textContent(),/Turismo de Durango/);
    assert.equal(await leyendaBtt.locator('a[href="https://www.turismodurango.net/es/rodeando-oiz"]').count(),1);
    assert.equal(descargasBtt.length,7);
    assert(await btt.evaluate(()=>{
      let n=0;
      window.__creator.map.eachLayer(layer=>{
        if(layer instanceof L.Polyline&&layer.options.dashArray==='2 5'&&layer.options.opacity<.5&&
          !layer.options.interactive)n++;
      });
      return n>0;
    }));
    await btt.click('#modoDosPuntos');
    assert(await leyendaBtt.isVisible());
    await zoomBtt(12);
    await leyendaBtt.waitFor({state:'hidden'});
    await zoomBtt(14);
    await leyendaBtt.waitFor({state:'visible'});
    await btt.click('#modeNav');
    await leyendaBtt.waitFor({state:'hidden'});
    assert.equal(descargasBtt.length,7);
    await btt.close();
    console.log('PASS Chromium: colección pública BTT visible al crear, tenue y con atribución municipal');

    failPlanner=true;
    await creator.evaluate(()=>window.__creator.map.fire('click',{latlng:L.latLng(43.0108,-2.0103)}));
    // Aqui no hay red, asi que los caminos de la zona tampoco se han podido
    // bajar: el aviso que toca es ese, y no «no hay conexion a pie», que
    // mandaria a mover el punto buscando un paso que a lo mejor si existe.
    await creator.waitForFunction(()=>/todavía se están bajando|No hay conexión/
      .test(document.querySelector('#plannerStatus').textContent));
    assert.equal(await creator.evaluate(()=>window.__creator.anclasGps.length),2,'un error no añade rectas');
    failPlanner=false;
    await creator.click('#creaGuardar');await creator.click('#saveToMine');
    assert(await creator.locator('#navigateSavedFromDialog').isVisible());
    await creator.click('#closeSave');
    await creator.click('#modeNav');await creator.click('#savedRoutes');
    await creator.getByRole('button',{name:/Ruta personal de prueba/}).click();
    assert.match(await creator.locator('#distance').textContent(),/m aprox/);
    assert(!/sin alturas/.test(await creator.locator('#distance').textContent()));
    await creator.click('#crearDesdeRuta');
    // «Crear ruta» con una ruta abierta la carga ENTERA como primer tramo (Unir tus
    // rutas, 7 dic 2026, c6d3d2b: «deberia ser facil crear rutas entre mis rutas»):
    // dos anclas, sus extremos. La prueba de abajo edita desde un borrador vacio,
    // asi que despues se borra con «Borrar» (su pregunta la acepta el manejador de dialogos de esta pagina).
    await creator.waitForFunction(()=>window.__creator.anclasGps.length===2);
    await creator.click('#creaMas');await creator.click('#creaBorrar');
    await creator.waitForFunction(()=>window.__creator.anclasGps.length===0);

    // Editar con un solo creador: puntos nuevos, arrastre, cierre y guardado.
    await creator.evaluate(()=>window.__creator.map.fire('click',{latlng:L.latLng(43.01,-2.01)}));
    await creator.evaluate(()=>window.__creator.map.fire('click',{latlng:L.latLng(43.0103,-2.0105)}));
    await creator.waitForFunction(()=>window.__creator.anclasGps.length===2&&!document.querySelector('#saveCreated').disabled);
    await creator.evaluate(()=>window.__creator.map.fire('click',{latlng:L.latLng(43.0108,-2.0103)}));
    await creator.waitForFunction(()=>window.__creator.anclasGps.length===3&&!document.querySelector('#saveCreated').disabled);
    await creator.evaluate(()=>{const c=window.__creator;c.map.fitBounds(c.drawLayer.getBounds(),{padding:[60,60]})});
    for(const width of [320,390,768,1280]){
      await creator.setViewportSize({width,height:844});
      assert(await creator.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      const box=await creator.locator('.modes').boundingBox();
      assert(box.x>=0&&box.x+box.width<=width,'botones dentro de la pantalla');
    }
    await creator.setViewportSize({width:390,height:844});
    await creator.screenshot({path:path.join(root,'.test-artifacts/creador-unificado-390.png')});
    await creator.click('#creaMas');
    await creator.screenshot({path:path.join(root,'.test-artifacts/creador-menu-390.png')});
    await creator.keyboard.press('Escape');
    assert(!(await creator.locator('#creaMenu').isVisible()),'Escape cierra el menu');
    await creator.setViewportSize({width:320,height:640});
    await creator.screenshot({path:path.join(root,'.test-artifacts/creador-unificado-320.png')});
    await creator.setViewportSize({width:390,height:844});
    await creator.click('#creaDeshacer');
    assert.equal(await creator.evaluate(()=>window.__creator.anclasGps.length),2);
    // Rehacer devuelve el tramo quitado sin pedirlo otra vez al motor.
    // Dos deshacer seguidos y dos rehacer: el segundo deshacer no puede tirar
    // lo que guardo el primero (fallo que encontro la revision de GPT).
    await creator.click('#creaDeshacer');
    assert.equal(await creator.evaluate(()=>window.__creator.anclasGps.length),1);
    await creator.waitForFunction(()=>!document.querySelector('#creaRehacer').disabled);
    await creator.click('#creaRehacer');
    await creator.waitForFunction(()=>window.__creator.anclasGps.length===2);
    assert(!(await creator.locator('#creaRehacer').isDisabled()),'queda el segundo por rehacer');
    await creator.click('#creaRehacer');
    await creator.waitForFunction(()=>window.__creator.anclasGps.length===3);
    assert.deepEqual(await creator.locator('.gps-dot').allTextContents(),['A','B','C']);
    assert(await creator.locator('#creaRehacer').isDisabled());
    await creator.click('#creaDeshacer');
    assert.equal(await creator.evaluate(()=>window.__creator.anclasGps.length),2);
    await creator.evaluate(()=>window.__creator.mueveAnclaGps(0,43.0101,-2.0101));
    await creator.waitForFunction(()=>window.__creator.drawPoints[0]?.[0]===43.0101&&!document.querySelector('#saveCreated').disabled);
    await creator.click('#creaMas');await creator.click('#creaCirculo');
    assert(!(await creator.locator('#creaMenu').isVisible()),'el menu se cierra al elegir');
    await creator.waitForFunction(()=>{const c=window.__creator;return c.anclasGps.length===3&&c.anclasGps.at(-1)===c.anclasGps[0]&&!document.querySelector('#saveCreated').disabled});
    await creator.click('#creaDeshacer');await creator.click('#creaMas');await creator.click('#creaIdaVuelta');
    assert.equal(await creator.evaluate(()=>window.__creator.anclasGps.at(-1)===window.__creator.anclasGps[0]),true);
    await creator.click('#creaGuardar');await creator.click('#saveToMine');
    await creator.reload();await creator.click('#savedRoutes');
    await creator.getByRole('button',{name:/Ruta personal de prueba/}).click();
    assert.deepEqual(await creator.evaluate(()=>window.__creator.routePoints[0].slice(0,2)),[43.0101,-2.0101]);
    assert(!/sin alturas/.test(await creator.locator('#distance').textContent()));
    assert.deepEqual(creatorErrors,[],'errores del creador');
    await personal.close();
    console.log('PASS Chromium: creador único sin selector ni aviso fijo, perfil, 4 anchos, deshacer, arrastrar, cerrar, ida y vuelta y guardar/reabrir con alturas');
    {
      // ABRIR UNA GRABACION desde «Mis rutas» (9 dic 2026, el autor): se guarda con nombre claro, se abre, y la
      // segunda vez se abre la guardada sin volver a leerla ni duplicarla.
      const ctxG = await browser.newContext({ viewport: { width: 390, height: 844 } });
      await setup(ctxG);
      await ctxG.addInitScript(() => {
        const pts = []; for (let k = 0; k < 60; k++) pts.push('<trkpt lat="' + (43.2 + k * 0.0003).toFixed(6) + '" lon="-2.5"><ele>100</ele></trkpt>');
        const gpx = '<?xml version="1.0"?><gpx version="1.1"><trk><name>Grabacion</name><trkseg>' + pts.join('') + '</trkseg></trk></gpx>';
        window.__leidas = 0;
        const A = window.TrabakutikAndroid;
        A.listRecordings = () => JSON.stringify([{ nombre: 'trabakutik-20261208-210552.gpx', km: 16.7, inicio: '2026-12-08T20:05:53Z', fin: '2026-12-08T20:25:13Z', puntos: 60, grabando: false }]);
        A.deleteRecording = () => false;
        A.readRecording = n => { window.__leidas++; return n === 'trabakutik-20261208-210552.gpx' ? gpx : ''; };
      });
      const pg = await ctxG.newPage();
      await pg.goto(base + 'nuevo.html');
      await pg.click('#savedRoutes');
      await pg.click('.grab-item .btn-abrir');
      await pg.waitForFunction(() => /^Grabación /.test(document.getElementById('title').textContent));
      assert(await pg.locator('#savedDialog').evaluate(e => e.classList.contains('hidden')), 'abrir cierra Mis rutas');
      await pg.click('#savedRoutes');
      await pg.click('.grab-item .btn-abrir');
      assert.equal(await pg.evaluate(() => window.__leidas), 1, 'la segunda vez no se vuelve a leer');
      assert.equal(await pg.evaluate(() => JSON.parse(localStorage.getItem('trabakutik-gps-creadas-v1') || '[]').filter(x => x.grabacion).length), 1, 'ni se duplica');
      await ctxG.close();
      console.log('PASS Chromium: abrir una grabación desde Mis rutas, una sola copia');
    }
    // LA FLECHA DEL CRUCE EN EL MAPA, EN LA PANTALLA. El 17 nov 2026 el autor la
    // vio dada la vuelta: ruta hacia el sur y el mapa girado con la marcha. La
    // prueba de la cuenta no basta: aqui se mide hacia donde apunta de verdad
    // el dibujo, con el giro del mapa y el del marcador juntos.
    {
      const ctx=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
      await ctx.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.fulfill({status:404,body:''}));
      await ctx.route('**/nuevo.html',async route=>{
        const source=fs.readFileSync(path.join(root,'nuevo.html'),'utf8');
        const end='\n})();\n</script>';
        const bridge=`window.__giro={map,signoDelGiro,ruta(v){routePoints=v},
          orienta(h){cursoArriba=!!h;rumboMapa=h||null;manualMapUntil=0;aplicaGiroMapa(true)}};`;
        await route.fulfill({contentType:'text/html',body:source.replace(end,'\n'+bridge+end)});
      });
      const p=await ctx.newPage();const errores=[];p.on('pageerror',e=>errores.push(e.message));
      await p.goto(base+'nuevo.html');
      await p.waitForFunction(()=>window.__giro);
      // Una ruta recta que baja hacia el sur (coordenadas ficticias), y un
      // «sigue por la izquierda» de 20 grados en su punto 10.
      const mide=async rumbo=>p.evaluate(rumbo=>{
        const g=window.__giro,pts=[];for(let k=0;k<20;k++)pts.push([43.01-k*0.0002,-2.01]);
        g.ruta(pts);
        document.querySelectorAll('.prueba-giro').forEach(e=>e.remove());
        const icono=L.divIcon({className:'prueba-giro',iconSize:[34,34],iconAnchor:[17,17],html:g.signoDelGiro({i:10},20,-1)});
        L.marker(pts[10],{icon:icono}).addTo(g.map);g.map.setView(pts[10],17,{animate:false});
        g.orienta(rumbo);
        const linea=document.querySelector('.prueba-giro svg path');
        const m=linea.getScreenCTM(),pt=(q)=>{const a=linea.getPointAtLength(q);return new DOMPoint(a.x,a.y).matrixTransform(m)};
        const cola=pt(0),punta=pt(linea.getTotalLength());
        return {sube:cola.y-punta.y,lado:punta.x-cola.x};
      },rumbo);
      const girado=await mide(180),norte=await mide(0);
      assert(girado.sube>10,'con el mapa girado hacia el sur, la flecha apunta hacia arriba: '+JSON.stringify(girado));
      assert(norte.sube<-10,'con el norte arriba, la flecha apunta hacia abajo, hacia el sur: '+JSON.stringify(norte));
      // UN GPX ABIERTO DESDE FUERA (Abrir con / Compartir): la app le pasa el
      // texto a la pagina y queda en «Mis rutas», como con el boton.
      const gpxFuera='<gpx><trk><name>Desde fuera</name><trkseg>'+Array.from({length:20},(_,k)=>'<trkpt lat="'+(43.02+k*0.0001)+'" lon="-2.02"><ele>'+(100+k)+'</ele></trkpt>').join('')+'</trkseg></trk></gpx>';
      assert.equal(await p.evaluate(g=>window.trabakutikImportaGpx(g,'desde-fuera.gpx'),gpxFuera),true,'importa el GPX que llega de fuera');
      await p.waitForFunction(()=>document.querySelector('#mapTitle').textContent.includes('Desde fuera'));
      assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('trabakutik-gps-creadas-v1')||'[]')[0].name),'Desde fuera','y queda guardada en Mis rutas');
      let aviso='';p.once('dialog',d=>{aviso=d.message();d.accept()});
      assert.equal(await p.evaluate(()=>window.trabakutikImportaGpx('<html>no</html>','nada.gpx')),false,'lo que no es GPX no entra');
      assert.match(aviso,/El archivo debe ser GPX o KML/);
      assert.deepEqual(errores,[],'errores de la pagina');
      await ctx.close();
      console.log('PASS Chromium: la flecha del cruce en el mapa apunta en el sentido de la marcha, girado y con el norte arriba; y un GPX abierto desde fuera se abre como ruta activa y queda en Mis rutas');
    }
    {
      // «↱ GIROS»: LA LISTA DE AVISOS DE LA RUTA. Lo que dice una ruta solo se
      // podia saber haciendola; ahora se lee antes de salir. Aqui se comprueba
      // en Chromium de verdad, que es donde se vio que el boton no cabia a 320
      // px y que la fila no se puede pintar sin document.createElement.
      const ctxGiros = await browser.newContext({ viewport: { width: 360, height: 740 } });
      await setup(ctxGiros);
      const p = await ctxGiros.newPage();
      const errores = [];
      p.on("pageerror", (e) => errores.push(e.message));
      await p.goto(base + "nuevo.html");
      await p.waitForFunction(() => document.querySelector(".leaflet-container"));
      assert.equal(await p.isVisible('#girosRuta'), false, 'sin ruta no hay giros que listar');
      // Un zigzag con cuatro esquinas de 90 grados: avisos seguro.
      const pts = [];
      let la = 43.05, lo = -2.05;
      const tramo = (dla, dlo) => { for (let k = 0; k < 40; k++) { la += dla; lo += dlo; pts.push([la, lo]); } };
      tramo(0.00009, 0); tramo(0, 0.000123); tramo(0.00009, 0); tramo(0, -0.000123); tramo(0.00009, 0);
      const gpx = '<gpx><trk><name>Zigzag</name><trkseg>' +
        pts.map(([a2, o]) => '<trkpt lat="' + a2.toFixed(6) + '" lon="' + o.toFixed(6) + '"><ele>100</ele></trkpt>').join('') +
        '</trkseg></trk></gpx>';
      assert.equal(await p.evaluate((g) => window.trabakutikImportaGpx(g, 'zigzag.gpx'), gpx), true, 'entra el zigzag');
      assert.equal(await p.locator('#girosRuta').count(),0);
      assert(await p.locator('#avisosMarcados').isHidden());
      for(let toque=0;toque<5;toque++)await p.locator('#appVersion').click();
      await p.waitForSelector('#avisosDialogo:not(.hidden)');
      // LA COPIA DE LAS MARCAS: al abrir el panel se guarda en Descargas, y borrar la lista no la borra.
      await p.click('#avisosCerrar');
      await p.evaluate(()=>{
        window.__copias={};window.TrabakutikAndroid=window.TrabakutikAndroid||{};
        window.TrabakutikAndroid.guardaMarcas=(l,t)=>{window.__copias[l]=t;return true};
        localStorage.setItem('avisos-mal',JSON.stringify([{tipo:'falta',ruta:'Zigzag',km:1,sentido:1,lat:1,lon:1,fecha:'2026-12-27T10:00:00Z'}]));
      });
      await p.click('#avisosMarcados');
      assert.match(await p.textContent('#avisosEstado'),/^Copia en Descargas: trabakutik-marcas-\d{8}-\d{6}\.txt$/);
      p.once('dialog',d=>d.accept());
      await p.click('#avisosBorrar');
      assert.match(await p.textContent('#avisosEstado'),/su copia sigue en Descargas/);
      const copias=await p.evaluate(()=>{const c=Object.values(window.__copias);delete window.TrabakutikAndroid.guardaMarcas;
        if(!Object.keys(window.TrabakutikAndroid).length)delete window.TrabakutikAndroid;return c});
      assert.equal(copias.length,1);assert(copias[0].includes('Zigzag · km 1,00 · faltó un aviso'),'la copia lleva la marca');
      await p.click('#avisosSimular');
      const abreSimulador=async()=>{
        // Tocar una fila abre la ficha de revisar avisos uno a uno (41147ca, 8 dic 2026), que ocupa la
        // parte de abajo y se cierra con su ✕: se cierra antes de volver a «Avisos y pruebas».
        if(await p.locator('#visorAviso').isVisible())await p.click('#visorCierra');
        await p.click('#avisosMarcados');
        await p.click('#avisosSimular');
      };
      const ida = await p.$$eval('#girosLista .giro-ver', (e) => e.map((f) => f.textContent));
      assert(ida.length >= 2, 'el zigzag da varios avisos: ' + JSON.stringify(ida));
      assert.match(await p.textContent('#girosResumen'), /\d+ avisos? en [\d,]+ km/, 'el resumen cuenta los avisos y los km');
      assert(ida.every((t) => /^km \d+,\d\d/.test(t)), 'cada fila empieza por su kilometro: ' + JSON.stringify(ida));
      // LA VUELTA ES LA MISMA RUTA AL REVES: los mismos avisos, en el otro
      // orden y con los lados cambiados, que es lo que dice el guiado.
      await p.click('#girosVuelta');
      const vuelta = await p.$$eval('#girosLista .giro-ver', (e) => e.map((f) => f.textContent));
      assert.equal(vuelta.length, ida.length, 'los mismos avisos a la vuelta');
      assert.notDeepEqual(vuelta, ida, 'pero no en el mismo orden ni con los mismos lados');
      const lado = (t) => (/izquierda/.test(t) ? 'i' : /derecha/.test(t) ? 'd' : '?');
      assert.deepEqual(vuelta.map(lado), ida.slice().reverse().map((t) => (lado(t) === 'i' ? 'd' : lado(t) === 'd' ? 'i' : '?')), 'cambiados uno a uno');
      // Y tocando una fila se cierra la lista y el mapa se va al giro: de ver
      // la ruta entera de lejos a tenerlo delante, a zoom 17.
      const zoom = () => p.evaluate(() => ((document.querySelector('.leaflet-tile-pane img') || {}).src || '').split('/').slice(-3)[0]);
      assert.notEqual(await zoom(), '17', 'la ruta entera se ve de lejos');
      await p.click('#girosLista .giro-fila:last-child .giro-ver');
      await p.waitForFunction(() => document.getElementById('girosDialogo').classList.contains('hidden'));
      await p.waitForFunction(() => ((document.querySelector('.leaflet-tile-pane img') || {}).src || '').split('/').slice(-3)[0] === '17');
      assert(await p.locator('#visorAviso').isVisible(), 'tocar una fila abre la ficha de revisar avisos');
      // EL SIMULADOR: cada giro tiene su ▶ y arranca la ruta 280 m ANTES de ese
      // giro, que a 50 km/h son 18 s: entra hasta el primer aviso de todos. A
      // la vuelta se anda la linea hacia atras, asi que el arranque va al otro
      // lado del giro y los metros se cuentan igual, desde el principio.
      await abreSimulador();
      await p.click('#girosIda');
      await p.waitForSelector('#girosLista .giro-play');
      const kmDe = (t) => parseFloat(t.replace(/^km /, '').split(/[^\d,]/)[0].replace(',', '.'));
      const kmIda = kmDe(ida[ida.length - 1]);
      await p.selectOption('#girosVel', '18');
      await p.click('#girosLista .giro-fila:last-child .giro-play');
      await p.waitForFunction(() => window.__native.simulaciones.length === 1);
      const [[vel, desde, reves]] = await p.evaluate(() => window.__native.simulaciones);
      assert.equal(vel, 18, 'con la velocidad elegida');
      assert.equal(reves, false, 'de ida');
      assert.equal(desde, Math.max(0, Math.round(kmIda * 1000) - 280), 'empieza 280 m antes del giro: ' + desde);
      // Y la banda roja sale sola en cuanto el servicio dice que simula.
      await p.waitForSelector('#simBanda:not(.hidden)');
      assert.match(await p.locator('#simBanda').textContent(), /Tiempo real/);
      await p.click('#simBanda');
      await p.waitForFunction(() => document.getElementById('simBanda').classList.contains('hidden'));
      assert.equal(await p.evaluate(() => window.__native.simulando), false, 'la banda para la simulacion');
      // Quitar la ruta con el simulacro en marcha: el servicio se para (active=false) y la
      // banda roja NO se queda (2 dic 2026: se quedaba «SIMULANDO · toca para parar»).
      await p.evaluate(() => { window.__native.active = true; window.__native.navigating = true; window.__native.simulando = true; });
      await p.waitForSelector('#simBanda:not(.hidden)');
      await p.evaluate(() => { window.__native.active = false; window.__native.navigating = false; window.__native.simulando = false; });
      await p.waitForFunction(() => document.getElementById('simBanda').classList.contains('hidden'), null, { timeout: 8000 });
      // Empezar a grabar con el simulacro en marcha lo para solo: no hay que pararlo a mano (2 dic 2026).
      await p.evaluate(() => { window.__native.active = true; window.__native.navigating = true; window.__native.simulando = true; });
      await p.waitForSelector('#simBanda:not(.hidden)');
      if (await p.locator('#recordStart').isVisible()) {
        await p.click('#recordStart');
        await p.waitForFunction(() => window.__native.simulando === false, null, { timeout: 5000 });
        await p.waitForFunction(() => document.getElementById('simBanda').classList.contains('hidden'), null, { timeout: 5000 });
        await p.evaluate(() => { window.__native.recording = false; window.__native.active = false; window.__native.navigating = false; });
      } else assert.fail('«Empezar» no esta a mano con el simulacro');
      // A la vuelta, al otro lado del giro y marcada como vuelta.
      await abreSimulador();
      await p.click('#girosVuelta');
      await p.click('#girosLista .giro-fila:first-child .giro-play');
      await p.waitForFunction(() => window.__native.simulaciones.length === 2);
      const atras = await p.evaluate(() => window.__native.simulaciones[1]);
      assert.equal(atras[2], true, 'la vuelta se simula hacia atras');
      assert(atras[1] > 0, 'y empieza pasado el giro, no en el metro cero: ' + atras[1]);
      // GIRO A GIRO (4 dic 2026; vuelto a poner el 18 dic 2026, se perdio al juntar los navegadores).
      await p.evaluate(() => window.TrabakutikAndroid.paraSimulacion());
      await p.waitForSelector('#simBanda.hidden', {state:'attached'});
      await abreSimulador();
      await p.click('#girosEnCadena');
      await p.waitForFunction(() => Array.isArray(window.__native.girosEnCadena));
      assert.deepEqual(await p.evaluate(() => window.__native.girosEnCadena), [18, true]);
      assert.equal(await p.evaluate(() => window.__native.simulaciones.length), 2);
      await p.waitForSelector('#simBanda:not(.hidden)');
      assert.match(await p.locator('#simBanda').textContent(), /Giro a giro/);
      await p.click('#simBanda');
      await p.waitForSelector('#simBanda.hidden', {state:'attached'});
      await p.evaluate(() => {
        window.TrabakutikAndroid.simulaGirosDesde = (kmh, indice, reves) => {
          window.__native.giroElegido = {kmh, indice, reves};
          window.TrabakutikAndroid.simulaGiros(kmh, reves);
        };
      });
      await abreSimulador();
      const primero = p.locator('#girosLista .giro-fila:first-child .giro-play');
      assert.match(await primero.getAttribute('aria-label'), /Simular giro a giro desde/);
      await primero.click();
      await p.waitForFunction(() => !!window.__native.giroElegido);
      const elegido = await p.evaluate(() => window.__native.giroElegido);
      assert.equal(elegido.reves, true);
      assert.equal(elegido.kmh, 18);
      assert(elegido.indice > 0, 'la simulación recibe el punto del giro seleccionado');
      assert.equal(await p.evaluate(() => window.__native.simulaciones.length), 2);
      assert.deepEqual(errores, [], 'errores de la pagina');
      await ctxGiros.close();
      console.log('PASS Chromium: la lista de giros de la ruta, ida y vuelta, cada fila lleva a su sitio en el mapa y cada giro se simula con su ▶');
    }
    {
      // RECORRIDOS SEGUIDOS (2 dic 2026, tras varios fallos de estados que se quedaban colgados).
      // Se encadenan acciones del autor y tras CADA paso se comprueban las mismas reglas:
      // la banda de simulacro solo con el simulacro de verdad, sin ruta no hay ✋ ni lectura
      // del perfil ni fichas de cuestas, y ningun error de la pagina.
      const ctxR = await browser.newContext({ viewport: { width: 390, height: 844 } });
      await setup(ctxR);
      const pr = await ctxR.newPage(), errR = [];
      pr.on('pageerror', e => errR.push(e.message));
      pr.on('dialog', d => d.accept());
      const conAlt = Object.keys(JSON.parse(fs.readFileSync(path.join(root, 'data/alturas.json'))))[0];
      const carga = async () => {
        await pr.goto(base + 'nuevo.html?ruta=' + conAlt);
        await pr.waitForFunction(() => /^M/.test(document.getElementById('elevationPath').getAttribute('d') || ''));
      };
      const reglas = async (paso) => {
        await pr.waitForTimeout(1300); // un ciclo de sincronizacion con el servicio
        const e = await pr.evaluate(() => {
          const ve = id => { const n = document.getElementById(id); if (!n) return false; const r = n.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(n).visibility !== 'hidden' && !n.classList.contains('hidden'); };
          return { banda: ve('simBanda'), simula: window.__native.simulando && window.__native.active, mal: ve('avisoMal'), falta: ve('avisoFalta'),
            lectura: ve('elevEtiqueta'), fichas: document.querySelectorAll('.cuesta').length, ruta: !document.getElementById('clearActiveRoute').classList.contains('hidden'),
            svg: ve('elevationSvg') };
        });
        assert.equal(e.banda, !!e.simula, paso + ': la banda de simulacro va con el simulacro de verdad ' + JSON.stringify(e));
        if (!e.ruta) assert(!e.mal && !e.falta && !e.lectura && e.fichas === 0, paso + ': sin ruta no queda nada colgado ' + JSON.stringify(e));
        if (!e.svg) assert(!e.lectura, paso + ': con el perfil plegado no hay lectura');
        assert.deepEqual(errR, [], paso + ': errores de la pagina');
      };
      const sim = async (on) => pr.evaluate((v) => { if (v) { window.__native.active = true; window.__native.navigating = true; } window.__native.simulando = v; }, on);
      const dedo = async () => {
        if (!(await pr.locator('#elevationSvg').isVisible())) await pr.click('#toggleProfile');
        const c = await pr.locator('#elevationSvg').boundingBox();
        await pr.mouse.move(c.x + c.width * .3, c.y + c.height / 2); await pr.mouse.down();
        await pr.mouse.move(c.x + c.width * .7, c.y + c.height / 2, { steps: 5 }); await pr.mouse.up();
      };
      await carga(); await reglas('cargar la ruta');
      const mapaNormal = await pr.locator('#map').boundingBox();
      await sim(true); await reglas('simular');
      assert(await pr.locator('#compass,#tripBox,#elevationPanel,#navActions').evaluateAll(
        elementos => elementos.every(elemento => elemento.getBoundingClientRect().height === 0)
      ), 'el simulacro esconde los paneles que tapan el mapa');
      const mapaSimulado = await pr.locator('#map').boundingBox();
      assert(mapaSimulado.height > mapaNormal.height, 'el mapa gana altura durante el simulacro');
      const parar = await pr.locator('#simBanda').boundingBox();
      assert(await pr.locator('#mandosMapa').isHidden(), 'mandos ocultos al simular');
      await pr.click('#simMandosToggle');
      const mandosSimulados = await pr.locator('#mandosMapa').boundingBox();
      assert(parar.height < parar.width && parar.y + parar.height <= mandosSimulados.y,
        'el botón de parar es bajo y queda por encima de los mandos');
      await pr.click('#mapasToggle');
      assert(await pr.locator('#mapasPanel').isVisible(), 'selector accesible al mostrar mandos');
      await pr.click('#simMandosToggle');
      assert(await pr.locator('#mandosMapa').isHidden() && await pr.locator('#mapasPanel').isHidden(),
        'ocultar mandos también cierra el selector');
      await pr.click('#clearActiveRoute'); await pr.evaluate(() => { window.__native.active = false; window.__native.navigating = false; window.__native.simulando = false; }); await reglas('quitar la ruta simulando');
      await carga(); await reglas('volver a cargarla');
      await dedo(); await reglas('el dedo en el perfil');
      await pr.click('#toggleProfile'); await reglas('plegar el perfil');
      await pr.click('#toggleProfile'); await dedo(); await reglas('desplegar y otra vez el dedo');
      await pr.click('#clearActiveRoute'); await reglas('quitar la ruta con el cursor puesto');
      await carga(); await sim(true); await reglas('cargar y simular otra vez');
      await pr.click('#recordStart'); await reglas('empezar con el simulacro');
      assert.equal(await pr.evaluate(() => window.__native.simulando), false, 'empezar paro el simulacro');
      await ctxR.close();
      console.log('PASS Chromium: recorridos seguidos (simular, quitar, recargar, dedo, plegar, empezar) sin estados colgados');
    }
    {
      // EL SOS SIEMPRE ALCANZABLE, tambien con la pantalla baja o apaisada: dentro de la pantalla,
      // dentro del mapa (que recorta) y sin pisar la columna de mandos.
      const ctxSos = await browser.newContext();
      await setup(ctxSos);
      const ps = await ctxSos.newPage();
      await ps.goto(base + 'nuevo.html?sosManual');
      await ps.locator('#sos').waitFor({state:'visible'});
      assert.equal(await ps.evaluate(()=>window.peticionesSos),0);
      await ps.getByRole('button',{name:'SOS · Compartir mi ubicación'}).click();
      assert.equal(await ps.evaluate(()=>window.peticionesSos),1);
      const etiqueta=await ps.locator('#sos span').boundingBox();
      assert(etiqueta.width<=42&&etiqueta.height<=32,'SOS compacto');
      for (const tam of [{ width: 568, height: 320 }, { width: 568, height: 320, mapa: 60 }, { width: 640, height: 360 }, { width: 360, height: 480 }, { width: 320, height: 568 }, { width: 390, height: 844 }]) {
        await ps.setViewportSize({ width: tam.width, height: tam.height });
        await ps.evaluate((h) => { const m = document.getElementById('map'); m.style.height = h ? h + 'px' : ''; m.style.flex = h ? 'none' : ''; }, tam.mapa || 0);
        const m = await ps.evaluate(() => {
          const g = (s) => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; };
          return { sos: g('#sos'), mapa: g('#map'), columnas: [g('#mandosMapa')] };
        });
        const dentro = (a, b) => a.x >= b.x - 1 && a.y >= b.y - 1 && a.x + a.w <= b.x + b.w + 1 && a.y + a.h <= b.y + b.h + 1;
        assert(m.sos.w>=48&&m.sos.h>=48,'área táctil del SOS');
        assert(dentro(m.sos, { x: 0, y: 0, w: tam.width, h: tam.height }), 'el SOS cabe en la pantalla a ' + tam.width + 'x' + tam.height + ': ' + JSON.stringify(m.sos));
        assert(dentro(m.sos, m.mapa), 'y dentro del mapa (si no, se recorta) a ' + tam.width + 'x' + tam.height + ': ' + JSON.stringify([m.sos, m.mapa]));
        const pisa = m.columnas.some(col => !(m.sos.x + m.sos.w <= col.x || col.x + col.w <= m.sos.x || m.sos.y + m.sos.h <= col.y || col.y + col.h <= m.sos.y));
        assert(!pisa, 'y no pisa los mandos a ' + tam.width + 'x' + tam.height);
      }
      // Con la tarjeta del giro delante (el mapa publica su altura), el SOS sube por encima de ella.
      await ps.setViewportSize({ width: 360, height: 480 });
      const sube = await ps.evaluate(() => { const mapa = document.getElementById('map'); mapa.style.setProperty('--turn-alto', '126px'); const s = document.getElementById('sos').getBoundingClientRect(), r = mapa.getBoundingClientRect(); return { libre: r.bottom - s.bottom }; });
      assert(sube.libre >= 126, 'con la tarjeta del giro delante el SOS queda por encima de ella: ' + JSON.stringify(sube));
      await ctxSos.close();
    }
    {
      // El perfil se recorre con el dedo (el mapa va al punto) y las cuestas salen con su kilometro.
      const ctxDedo = await browser.newContext({ viewport: { width: 390, height: 844 } });
      const pd = await ctxDedo.newPage(), erroresDedo = [];
      pd.on('pageerror', e => erroresDedo.push(e.message));
      const conAlturas = Object.keys(JSON.parse(fs.readFileSync(path.join(root, 'data/alturas.json'))))[0];
      await pd.goto(base + 'nuevo.html?ruta=' + conAlturas);
      await pd.waitForFunction(() => document.querySelectorAll('#elevationPath').length && document.getElementById('elevationPanel') && !document.getElementById('elevationPanel').classList.contains('hidden'));
      if (!(await pd.locator('#elevationSvg').isVisible())) await pd.click('#toggleProfile');
      await pd.waitForFunction(() => /^M/.test(document.getElementById('elevationPath').getAttribute('d') || ''));
      assert(await pd.locator('.info').isHidden(),'el perfil desplegado despeja el mapa');
      await pd.click('#toggleProfile');
      assert(await pd.locator('.info').isVisible(),'plegar devuelve el recuadro');
      await pd.click('#toggleProfile');
      assert(!(await pd.locator('#elevEtiqueta').isVisible()), 'sin tocar, no hay lectura');
      assert(!(await pd.locator('.sos-aparte').isVisible()), 'en la web (sin SOS) no queda una cajita vacia donde iria');
      const caja = await pd.locator('#elevationSvg').boundingBox();
      await pd.mouse.move(caja.x + caja.width * .2, caja.y + caja.height / 2);
      await pd.mouse.down();
      await pd.mouse.move(caja.x + caja.width * .6, caja.y + caja.height / 2, { steps: 8 });
      await pd.mouse.up();
      const marcaMapa=pd.locator('.leaflet-marker-pane .perfil-marca-mapa');
      assert(await marcaMapa.isVisible(),'el cursor aparece por encima del trazado en el mapa');
      const [marca,marco]=await Promise.all([marcaMapa.boundingBox(),pd.locator('#map').boundingBox()]);
      assert(marca.x>=marco.x&&marca.y>=marco.y&&marca.x+marca.width<=marco.x+marco.width&&
        marca.y+marca.height<=marco.y+marco.height,'el punto del perfil queda dentro del mapa visible');
      const lectura = await pd.locator('#elevEtiqueta').innerText();
      assert.match(lectura, /km \d+,\d · \d+ m/, 'la lectura da kilometro y altitud: ' + lectura);
      assert.match(lectura, /subida \d+ %|bajada \d+ %|llano/, 'y la pendiente');
      const x1 = await pd.locator('#elevPunto').evaluate(e => parseFloat(e.style.left));
      await pd.mouse.move(caja.x + caja.width * .9, caja.y + caja.height / 2);
      await pd.mouse.down();
      await pd.mouse.up();
      const x2 = await pd.locator('#elevPunto').evaluate(e => parseFloat(e.style.left));
      assert(x2 > x1, 'el punto se mueve con el dedo de izquierda a derecha');
      assert(await pd.locator('#elevEtiqueta').isVisible(), 'al soltar, la lectura se queda');
      const fichas = await pd.locator('.cuesta').count();
      if (fichas) {
        const antes = await pd.locator('#elevPunto').evaluate(e => e.style.left);
        await pd.locator('.cuesta').first().click();
        assert.notEqual(await pd.locator('#elevPunto').evaluate(e => e.style.left), antes, 'una ficha lleva el cursor a su cuesta');
      }
      // Quitar la ruta con el cursor puesto: ni lectura ni fichas se quedan colgadas.
      await pd.click('#clearActiveRoute');
      assert(!(await pd.locator('#elevEtiqueta').isVisible()), 'quitada la ruta, la lectura desaparece');
      assert(await marcaMapa.isHidden(),'quitar la ruta elimina el marcador del mapa');
      assert.equal(await pd.locator('.cuesta').count(), 0, 'y las fichas de cuestas tambien');
      assert(!(await pd.locator('#simBanda').isVisible()), 'y no queda banda de simulacro');
      assert(!(await pd.locator('#avisoMal').isVisible()) && !(await pd.locator('#avisoFalta').isVisible()), 'ni botones ✋');
      await pd.goto(base + 'nuevo.html?ruta=' + conAlturas);
      await pd.waitForFunction(() => /^M/.test(document.getElementById('elevationPath').getAttribute('d') || ''));
      if (!(await pd.locator('#elevationSvg').isVisible())) await pd.click('#toggleProfile');
      await pd.click('#toggleProfile');
      assert(!(await pd.locator('#elevEtiqueta').isVisible()), 'plegado el perfil, la lectura desaparece');
      await pd.click('#toggleProfile');
      assert(!(await pd.locator('#elevEtiqueta').isVisible()), 'y al desplegar no reaparece sola en un sitio viejo');
      assert.deepEqual(erroresDedo, [], 'errores de la pagina');
      await ctxDedo.close();
      console.log('PASS Chromium: el perfil se recorre con el dedo y las cuestas salen con su kilómetro');
    }
    const offline = await browser.newContext();
    await setup(offline);
    const p = await offline.newPage();
    await p.goto(base + "nuevo.html");
    await p.waitForFunction(() => navigator.serviceWorker.controller);
    await offline.setOffline(true);
    const slug = JSON.parse(
      fs.readFileSync(path.join(root, "data/trailhead.json")),
    ).tracks[0].href.replace(/\.html$/, "");
    await p.goto(base + "nuevo.html?ruta=" + slug);
    await p.waitForFunction(
      () => !document.querySelector("#mapTitle").disabled,
    );
    assert(await p.locator(".leaflet-container").count());
    await offline.close();
    console.log(
      "PASS Chromium: reapertura sin red con parámetro de ruta y mapa montado",
    );

    // EL MAPA GUARDADO PARA EL MONTE, de principio a fin y SIN RED al final:
    // se baja el pasillo de teselas del IGN con la ruta cargada, se corta la
    // red y el mapa tiene que seguir pintandose.
    for(const aprendizaje of [false,true]){
      const ctx = await browser.newContext({ serviceWorkers: aprendizaje ? "block" : "allow" });
      await setup(ctx);
      if(aprendizaje)await ctx.route(base+'**',r=>{
        const archivo=new URL(r.request().url()).pathname.slice(1);
        if(!/^(nuevo\.html|data\/[a-z0-9-]+\.json|vendor\/(leaflet\/leaflet\.(js|css)|trabakutik-navegacion-nucleo\/(geometria|cruces)\.js))$/.test(archivo))
          return r.abort();
        // Un fichero que la APK no lleva dentro no revienta la prueba: la APK lo pediria a la red, y aqui no hay.
        if(!fs.existsSync(path.join(root,archivo)))return r.abort();
        let body=fs.readFileSync(path.join(root,archivo));
        if(archivo==='nuevo.html')body=String(body).replace('<script src="vendor/leaflet/leaflet.js">',
          '<script>window.TrabakutikAndroid.esAprendizajePrueba=()=>true;</script><script src="vendor/leaflet/leaflet.js">');
        return r.fulfill({contentType:types[path.extname(archivo)],body});
      });
      const p = await ctx.newPage();
      const pedidas = new Set();
      const tile = Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGNIWRAFAALKAV9N6S9TAAAAAElFTkSuQmCC",
        "base64",
      );
      const ign = "https://www.ign.es/wmts/**";
      await ctx.route(ign, (r) => {
        pedidas.add(r.request().url());
        r.fulfill({
          status: 200,
          contentType: "image/png",
          body: tile,
          headers: { "access-control-allow-origin": "*" },
        });
      });
      await p.goto(base + "nuevo.html");
      if(!aprendizaje)await p.waitForFunction(() => navigator.serviceWorker.controller);
      // Sin ruta el boton no deja entrar: lo que se guarda es el pasillo.
      assert(await p.locator("#guardaMapa").isHidden());
      // Ruta fija y corta: la prueba es de guardar y leer sin red, no del zoom.
      // Con la ultima ruta (tracks[0]) cambiaba con cada ruta nueva, y una
      // larga se abre a zoom 12 (ya se guarda: MAPA_Z_MIN es 12).
      const slug = "trabakuaastarlokoatxa";
      await p.goto(base + "nuevo.html?ruta=" + slug);
      await p.waitForFunction(() => !document.querySelector("#mapTitle").disabled);
      await p.waitForFunction(() => !document.querySelector("#guardaMapa").hidden && !document.querySelector("#guardaMapa").disabled);
      // Con OpenStreetMap no se baja nada: su politica lo prohibe.
      await p.evaluate(()=>{const s=document.getElementById('basemap');s.value='osm';s.dispatchEvent(new Event('change'));});
      await p.click("#guardaMapa");
      assert.match(await p.locator("#mapaTexto").textContent(), /no se puede guardar/);
      assert(await p.locator("#mapaBajar").isDisabled());
      // Con el IGN si, y dice cuantos trozos y cuantos megas.
      await p.click("#closeMapa");
      await p.evaluate(()=>{const s=document.getElementById('basemap');s.value='ign';s.dispatchEvent(new Event('change'));});
      await p.click("#guardaMapa");
      const aviso = await p.locator("#mapaTexto").textContent();
      assert.match(aviso, /Se guardarán \d+ trozos de mapa IGN/);
      assert.match(aviso, /\d+ MB/);
      await p.click("#mapaBajar");
      await p.waitForFunction(
        () => /Mapa de la ruta guardado/.test(document.querySelector("#status").textContent),
        null,
        { timeout: 120000 },
      );
      assert(pedidas.size > 100, `solo se pidieron ${pedidas.size} teselas`);
      // El recuento sale de leer la cache, que es asincrono: se espera a que
      // el dialogo lo pinte en vez de leerlo justo detras del aviso.
      await p.waitForFunction(
        () => /Ya tienes guardados/.test(document.querySelector("#mapaGuardadoYa").textContent),
        null,
        { timeout: 15000 },
      );
      assert.match(await p.locator("#mapCredit").textContent(), /guardado en el teléfono/);
      if(aprendizaje){
        const gpx='<gpx><trk><name>Guardada sin datos</name><trkseg><trkpt lat="43.19" lon="-2.55"/><trkpt lat="43.20" lon="-2.55"/></trkseg></trk></gpx>';
        assert(await p.evaluate(g=>window.trabakutikImportaGpx(g,'local.gpx'),gpx));
      }
      // Y ahora sin red: la tesela tiene que salir de lo guardado.
      await ctx.unroute(ign);
      await ctx.setOffline(true);
      if(aprendizaje){
        await p.goto(base+'nuevo.html?ruta='+slug);
        await p.waitForFunction(()=>document.querySelector('img.leaflet-tile-loaded[src^="blob:"]'),null,{timeout:30000});
        // En la interfaz nueva (1.0.58) los botones de abajo van ocultos: «Mis rutas» se abre desde la barra.
        await p.locator('#tbNav button',{hasText:'Mis rutas'}).click();
        await p.locator('#tbLista button',{hasText:'Guardadas'}).click();
        await p.getByRole('button',{name:/Guardada sin datos/}).waitFor();
      }else{
      await p.click("#closeMapa");
      await p.evaluate(()=>{const mapa=window.__creator?.map;if(mapa)mapa.zoomIn(1,{animate:false});else document.getElementById('mapRot').dispatchEvent(new WheelEvent('wheel',{deltaY:-120,bubbles:true,clientX:160,clientY:180}));});
      await p.waitForFunction(
        () => document.querySelector('img.leaflet-tile-loaded[src*="ign.es"]'),
        null,
        { timeout: 30000 },
      );
      }
      await ctx.close();
      console.log(
        "PASS Chromium: el mapa de la ruta se baja del IGN, se niega con OSM y se pinta sin red",
      );
    }

    // EL CREADOR SIN COBERTURA. Valhalla cae -que es lo que pasa en el
    // monte- y el tramo lo calcula la red de caminos guardada en el
    // telefono. Antes esto se quedaba en «revisa la conexion».
    {
      // El repositorio de la web se llama «Rutas-Mallabia», con mayusculas, y
      // en Linux no es lo mismo que «rutas-mallabia»: buscandolo solo en
      // minusculas esta prueba se saltaba siempre, y por eso nadie vio que el
      // enganche fallaba al norte de la zona. Se mira con los dos nombres.
      // RUTAS_MALLABIA, si esta puesta, manda: es la ruta que la bateria dice que
      // tiene los datos (CLAUDE.md). Si esta puesta y el fichero NO esta, no es
      // «sin datos en esta maquina» sino una bateria mal montada, y se falla en
      // vez de dar 15 bloques por 16 (revision del 1 de diciembre de 2026).
      const candidatos = process.env.RUTAS_MALLABIA
        ? [path.join(process.env.RUTAS_MALLABIA, 'data', 'caminos-zona.json')]
        : ['Rutas-Mallabia', 'rutas-mallabia'].map(n => path.join(root, '..', n, 'data', 'caminos-zona.json'));
      const caminos = candidatos.find(f => { try { fs.accessSync(f); return true; } catch (e) { return false; } });
      const hayRed = !!caminos;
      if (!hayRed && process.env.RUTAS_MALLABIA) {
        throw new Error('RUTAS_MALLABIA esta puesta (' + process.env.RUTAS_MALLABIA + ') pero no tiene data/caminos-zona.json: el bloque «sin Valhalla» no puede saltarse');
      }
      if (!hayRed) {
        console.log('SALTADO: falta ../Rutas-Mallabia/data/caminos-zona.json');
      } else {
        const sin = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
        await setup(sin);
        // El mismo puente que el creador de arriba: solo esta respuesta de
        // prueba expone el estado; la pagina entregada no lo lleva.
        await sin.route('**/nuevo.html', async route => {
          const fuente = fs.readFileSync(path.join(root, 'nuevo.html'), 'utf8');
          const fin = '\n})();\n</script>';
          assert(fuente.includes(fin));
          const puente = 'window.__sinRed={map,get redOsm(){return redOsm},' +
                         'get anclasGps(){return anclasGps}};';
          await route.fulfill({ contentType: 'text/html',
            body: fuente.replace(fin, '\n' + puente + fin) });
        });
        await sin.route('**/caminos-zona.json', r => r.fulfill({
          status: 200, contentType: 'application/json',
          headers: { 'access-control-allow-origin': '*' },
          body: fs.readFileSync(caminos) }));
        await sin.route('**://valhalla1.openstreetmap.de/**', r => r.abort());
        const q = await sin.newPage();
        const fallos = [];
        q.on('pageerror', e => fallos.push(e.message));
        await q.goto(base + 'nuevo.html');
        await q.evaluate(() => { window.confirm = () => true; });
        // Se entra por «Crear» de la fila de abajo: el selector de modos
        // esta escondido fuera del creador desde que la botonera son tres
        // filas.
        await q.click('#crearDesdeRuta');
        await q.waitForFunction(() => window.__sinRed && window.__sinRed.redOsm,
          null, { timeout: 60000 });
        // Dos toques en Durango, donde no pasa ninguna ruta de la web: con la
        // red vieja del creador esto no tenia ni camino ni planificador.
        await q.evaluate(() => window.__sinRed.map.fire('click',
          { latlng: L.latLng(43.17579, -2.63351) }));
        await q.waitForFunction(
          () => /caminos guardados/.test(document.querySelector('#plannerStatus').textContent) ||
                window.__sinRed.anclasGps.length > 0, null, { timeout: 60000 });
        await q.evaluate(() => window.__sinRed.map.fire('click',
          { latlng: L.latLng(43.16049, -2.62573) }));
        await q.waitForFunction(
          () => /caminos guardados/.test(document.querySelector('#plannerStatus').textContent),
          null, { timeout: 60000 });
        assert.deepEqual(fallos, [], 'errores JS');
        await sin.close();
        console.log('PASS Chromium: sin Valhalla, el creador traza con los caminos guardados');
      }
    }

    // EL GPX Y EL KML DE LAS FICHAS, DENTRO DE LA APLICACION. La pestana Web
    // es un WebView, y un WebView no se baja nada por su cuenta: el toque no
    // hacia nada. Ahora el clic lo recoge este JavaScript, que la aplicacion
    // inyecta en trabakutik.com, y se lo pasa al puente CON EL NOMBRE BUENO
    // que lleva el atributo download -eso es lo que un WebView tira-. Aqui se
    // ejecuta el mismo texto que esta en MainActivity.java, no una copia.
    {
      const java = fs.readFileSync(path.join(root,
        'android/app/src/main/java/com/trabakutik/gps/MainActivity.java'), 'utf8');
      const marca = 'view.evaluateJavascript("';
      const a = java.indexOf(marca) + marca.length;
      const b = java.indexOf('"', a);
      assert(a > marca.length - 1 && b > a, 'no encuentro el JavaScript inyectado');
      const guion = java.slice(a, b);
      assert(!guion.includes('\\'), 'el literal lleva escapes: habria que deshacerlos');
      const ctxWeb = await browser.newContext({ viewport: { width: 390, height: 844 } });
      const pag = await ctxWeb.newPage();
      const fallos = [];
      pag.on('pageerror', e => fallos.push(e.message));
      await pag.setContent(`<!doctype html><meta charset="utf-8"><body>
        <a id="nav" href="https://eltzubi.github.io/trabakutik-gps-pruebas/nuevo.html?ruta=garaiurdaixa">Navegar</a>
        <a id="gpx" href="https://trabakutik.com/src/garaiurdaixa.gpx"
           download="Garai, los canales de Arrierreka y la ermita de Urdaixa.gpx"><b id="dentro">GPX</b></a>
        <a id="otro" href="https://trabakutik.com/garaikanala.html">Otra ficha</a>`);
      await pag.evaluate(() => {
        window.llamadas = [];
        window.TrabakutikRoutes = {
          openNavigator: u => window.llamadas.push(['navegar', u]),
          descarga: (u, n) => window.llamadas.push(['descarga', u, n]),
        };
        window.pordefecto = [];
        document.addEventListener('click', e => {
          window.pordefecto.push(e.defaultPrevented);
          e.preventDefault();          // que no navegue el navegador de pruebas
        });
      });
      await pag.evaluate(guion);
      await pag.click('#dentro');      // dentro del enlace: tiene que valer igual
      await pag.click('#nav');
      await pag.click('#otro');
      const { llamadas, pordefecto } = await pag.evaluate(
        () => ({ llamadas: window.llamadas, pordefecto: window.pordefecto }));
      assert.deepEqual(llamadas, [
        ['descarga', 'https://trabakutik.com/src/garaiurdaixa.gpx',
         'Garai, los canales de Arrierreka y la ermita de Urdaixa.gpx'],
        ['navegar', 'https://eltzubi.github.io/trabakutik-gps-pruebas/nuevo.html?ruta=garaiurdaixa'],
      ], 'el puente no recibe lo que debe');
      // Solo se anota el tercero: los dos primeros los para el manejador con
      // stopPropagation y no llegan hasta aqui. Que este llegue y llegue SIN
      // parar es lo que hace falta: un enlace normal de la web tiene que
      // seguir abriendo su pagina.
      assert.deepEqual(pordefecto, [false],
        'un enlace normal de la web no se puede quedar sin abrir');
      assert.deepEqual(fallos, [], 'errores JS');
      await ctxWeb.close();
      console.log('PASS Chromium: en la aplicación, el GPX y el KML llegan al puente con su nombre');
    }


    // EL IPHONE NO SE VA A UN CALLEJON SIN SALIDA. Fuera de la aplicacion, la
    // pagina ofrecia «Descargar la aplicacion», y lo que hay detras es un APK
    // de Android: un iPhone no lo puede instalar y nadie se lo decia. Aqui se
    // comprueba con el navegador de un iPhone de verdad -su user agent- que
    // se le cuenta lo que si puede hacer, y que a los demas no les cambia.
    {
      const casos = [
        { nombre: 'iPhone', ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_6 like Mac OS X) ' +
            'AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.6 Mobile/15E148 Safari/604.1',
          apple: true },
        { nombre: 'Android', ua: 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 ' +
            '(KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36', apple: false },
      ];
      for (const caso of casos) {
        const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, userAgent: caso.ua });
        const q = await ctx.newPage();
        const fallos = [];
        q.on('pageerror', e => fallos.push(e.message));
        await q.goto(base + 'nuevo.html');
        // Con el aspecto nuevo se abre la portada; el aviso está en el mapa.
        await q.getByText('Ver mapa').click();
        await q.waitForSelector('#soloApp:not(.hidden)', { timeout: 30000 });
        const visto = await q.evaluate(() => ({
          titulo: document.querySelector('#soloAppTitulo').textContent,
          texto: document.querySelector('#soloAppTexto').textContent,
          baja: !document.querySelector('#soloAppBaja').classList.contains('hidden'),
        }));
        if (caso.apple) {
          assert.match(visto.titulo, /En iPhone no hay aplicación/, 'el iPhone tiene que saber que no la hay');
          assert.match(visto.texto, /App Store/);
          assert.match(visto.texto, /pantalla de inicio/, 'y que puede añadirla a la pantalla de inicio');
          assert.equal(visto.baja, false, 'a un iPhone no se le ofrece un APK de Android');
        } else {
          assert.match(visto.titulo, /solo en la aplicación/);
          assert.equal(visto.baja, true, 'en Android se sigue ofreciendo la descarga');
        }
        assert.deepEqual(fallos, [], 'errores JS');
        await ctx.close();
      }
      console.log('PASS Chromium: a un iPhone se le dice lo que puede hacer, no que se baje un APK');
    }

    // EL RELIEVE 3D: se prueba la logica de apertura, sincronia y cierre, no
    // si unpkg.com o el IGN estan arriba hoy. MapLibre se sustituye por una
    // replica minima de su API -igual que el resto de la bateria evita que
    // la disponibilidad de los servicios de mapas decida una prueba de
    // interfaz-, asi que aqui no viaja ni una tesela real.
    {
      const ctx3d = await browser.newContext({ viewport: { width: 390, height: 844 } });
      await setup(ctx3d);
      // Trabakutik Pro es siempre la interfaz de la aplicacion (APRENDIZAJE_PRUEBA fijo a true): el creador se
      // abre desde la pestaña «Crear» y los mandos del mapa bajan por debajo de su cabecera.
      await ctx3d.addInitScript(()=>{window.TrabakutikAndroid.esAprendizajePrueba=()=>true;});
      const maplibreStub = `
        function MapaFalso(opts){
          this._opts=opts;this._layers={};this._sources=opts.style.sources||{};
          this._handlers={};this._pitch=opts.pitch||0;
          this._center={lng:opts.center[0],lat:opts.center[1]};
          this._zoom=opts.zoom;this._bearing=opts.bearing||0;
          for(const l of (opts.style.layers||[]))this._layers[l.id]=l;
          const self=this;
          window.__mapa3d=self;
          const el=document.getElementById(opts.container);
          el.onclick=e=>(self._handlers.click||[]).filter(h=>!h.layer).forEach(h=>h.cb(e));
          setTimeout(()=>{(self._handlers.load||[]).forEach(h=>h.cb())},0);
        }
        MapaFalso.prototype.on=function(ev,a,b){
          const h=b?{layer:a,cb:b}:{cb:a};
          (this._handlers[ev]=this._handlers[ev]||[]).push(h);
        };
        MapaFalso.prototype.isStyleLoaded=()=>true;
        MapaFalso.prototype.getSource=function(id){
          const fuente=this._sources[id];
          return {setData(d){fuente.data=d}};
        };
        MapaFalso.prototype.getLayer=function(id){return this._layers[id]};
        MapaFalso.prototype.setLayoutProperty=function(id,k,v){
          const l=this._layers[id]=this._layers[id]||{};
          (l.layout=l.layout||{})[k]=v;
        };
        MapaFalso.prototype.setPaintProperty=function(){};
        MapaFalso.prototype.getCenter=function(){return this._center};
        MapaFalso.prototype.getZoom=function(){return this._zoom};
        MapaFalso.prototype.getBearing=function(){return this._bearing};
        MapaFalso.prototype.getPitch=function(){return this._pitch};
        MapaFalso.prototype.setPitch=function(p){
          this._pitch=p;(this._handlers.pitch||[]).forEach(h=>h.cb());
        };
        MapaFalso.prototype.isMoving=()=>false;
        MapaFalso.prototype.jumpTo=function(o){
          if(o.center)this._center={lng:o.center[0],lat:o.center[1]};
          if(o.zoom!=null)this._zoom=o.zoom;
          if(o.bearing!=null)this._bearing=o.bearing;
        };
        MapaFalso.prototype.remove=function(){this._removed=true};
        MapaFalso.prototype.resize=function(){};
        window.maplibregl={Map:MapaFalso};
      `;
      await ctx3d.route('https://unpkg.com/maplibre-gl@5.6.1/dist/maplibre-gl.js', route =>
        route.fulfill({ contentType: 'text/javascript', body: maplibreStub }));
      await ctx3d.route('https://unpkg.com/maplibre-gl@5.6.1/dist/maplibre-gl.css', route =>
        route.fulfill({ contentType: 'text/css', body: '' }));
      const p3d = await ctx3d.newPage(), fallos3d = [];
      p3d.on('pageerror', e => fallos3d.push(e.message));
      const conAlturas3d = Object.keys(JSON.parse(fs.readFileSync(path.join(root, 'data/alturas.json')))).at(-1);
      await p3d.goto(base + 'nuevo.html?ruta=' + conAlturas3d);
      await p3d.waitForSelector('.leaflet-container');

      // Mientras se crea una ruta, el 3D no puede sustituir el mapa 2D: se
      // queda cerrado y lo dice por el aviso, no en silencio.
      // EXPLORAR: un sitio no lista calles ni servicios; sirve para encontrar las rutas que pasan por alli (17 dic 2026).
      await ctx3d.route('https://www.cartociudad.es/geocoder/api/geocoder/**',r=>r.fulfill({json:r.request().url().includes('/find?')
        ?{lat:43.1897,lng:-2.5303}
        :[{address:'CARRETERA MALLABIA (Ermua)',province:'Bizkaia',type:'callejero',id:'9',lat:43.18,lng:-2.5},
          {address:'Mallabia, Mallabia',province:'Bizkaia',type:'poblacion',id:'1',lat:0,lng:0},
          {address:'CONSULTORIO DE MALLABIA',province:'Bizkaia',type:'ngbe',id:'3',lat:43.19,lng:-2.53}]}));
      {const pestanas=await p3d.locator('#tbNav button').allInnerTexts();
       assert(pestanas.some(t=>/^\s*Web\s*$/.test(t)),'la pestaña de la web se llama «Web»: '+pestanas);
       assert(!pestanas.some(t=>/Inicio/.test(t)),'ya no hay pestaña «Inicio»: '+pestanas);}
      await p3d.locator('#tbNav button',{hasText:'Explorar'}).click();
      await p3d.fill('#tbConsulta','Mallabia');
      await p3d.waitForSelector('#tbLista h3:text-matches("^Pasan por Mallabia")');
      const explorado=await p3d.locator('#tbLista').innerText();
      assert(!/CARRETERA|CONSULTORIO|Buscar lugar en el mapa/.test(explorado),'ni calles ni servicios: solo rutas');
      assert(await p3d.locator('#tbLista [data-ruta]').count()>1,'las que pasan por el pueblo, ademas de la que lo lleva en el nombre');
      await p3d.click('#tbCerrar');
      await p3d.locator('#tbNav button',{hasText:'Crear'}).click();
      await p3d.waitForFunction(()=>document.body.classList.contains('creating-route'));
      // MAS MAPA AL CREAR (16 dic 2026): sin pestañas abajo, el tipo plegado en un boton
      // y «ver todo el trazado» en el menú ⋮, que es donde queda cuando la ayuda se pliega.
      assert(!(await p3d.locator('#tbNav').isVisible()),'al crear no hay pestañas abajo: se sale con ←');
      // Aqui entra con una ruta abierta, que es el primer tramo: hay puntos y el tipo sale plegado en un boton.
      const tiposVisibles=()=>p3d.locator('#tipoCrea button').filter({visible:true}).count();
      // Los puntos entran un momento despues de abrirse el creador: en el servidor, mas lento, se contaba antes de tiempo.
      for(let k=0;k<50&&await tiposVisibles()!==1;k++)await p3d.waitForTimeout(100);
      assert.equal(await tiposVisibles(),1,'con puntos, el tipo es un solo boton junto al titulo');
      await p3d.locator('#tipoCrea button[aria-pressed=true]').click();
      assert.equal(await tiposVisibles(),3,'al tocarlo se abren A pie, BTT y E-bike');
      await p3d.locator('#tipoCrea button[aria-pressed=true]').click();
      assert.equal(await tiposVisibles(),1,'y al tocarlo otra vez se pliega');
      await p3d.click('#creaMas',{force:true}).catch(()=>{});
      assert.equal(await p3d.locator('#creaVerTodo').count(),1,'ver todo el trazado está en el menú');
      await p3d.evaluate(()=>document.getElementById('creaMenu').classList.add('hidden'));
      // RUTAS DE FONDO AL CREAR (18 dic 2026): el ojo se queda junto a «Mapas»
      // para dibujar encima de las rutas, las de Mis rutas incluidas.
      assert(await p3d.locator('#eye').isVisible(),'al crear se ve el botón de rutas de fondo');
      {const antes=await p3d.locator('#eye').getAttribute('aria-pressed');
       await p3d.click('#eye');
       assert.notEqual(await p3d.locator('#eye').getAttribute('aria-pressed'),antes,'y se enciende y apaga');
       await p3d.click('#eye');
       assert.equal(await p3d.locator('#eye').getAttribute('aria-pressed'),antes);}
      await p3d.click('#mapasToggle');
      await p3d.waitForSelector('#mapasPanel:not([hidden])');
      await p3d.click('button[data-mapa="3d"]');
      await p3d.waitForTimeout(300);
      assert(await p3d.evaluate(() => document.getElementById('relieveMapa').hidden),
        'el 3D no se abre mientras se esta creando una ruta');
      assert.match(await p3d.locator('#status').textContent(), /mapa 2D/,
        'y lo dice en vez de quedarse callado');

      // Fuera del creador: abre sobre la ruta activa, en IGN y a 60°.
      await p3d.goto(base + 'nuevo.html?ruta=' + conAlturas3d);
      await p3d.waitForSelector('.leaflet-container');
      await p3d.click('#mapasToggle');
      await p3d.waitForSelector('#mapasPanel:not([hidden])');
      await p3d.click('button[data-mapa="3d"]');
      await p3d.waitForFunction(() => !document.getElementById('relieveMapa').hidden);
      assert.equal(await p3d.getAttribute('#relieveIgn', 'aria-pressed'), 'true', 'el relieve abre en IGN');
      assert.equal(await p3d.locator('#relieveGrados').textContent(), '60°', 'inclinación inicial de 60°');

      // La inclinación se lee en el mando.
      await p3d.evaluate(() => {
        const i = document.getElementById('relievePitch');
        i.value = '30'; i.dispatchEvent(new Event('input'));
      });
      assert.equal(await p3d.locator('#relieveGrados').textContent(), '30°', 'la inclinación se actualiza');

      // Cambiar de fondo dentro del relieve, a satélite.
      await p3d.click('#relieveSat');
      assert.equal(await p3d.getAttribute('#relieveSat', 'aria-pressed'), 'true');
      assert.match(await p3d.locator('#relieveEstado').textContent(), /PNOA/);
      // En la interfaz de la aplicacion el selector de mapas tapa la parte de arriba: se toca el relieve por debajo de el.
      await p3d.locator('#relieveMapa').click({position:{x:200,y:530}});
      assert(await p3d.locator('#mapasPanel').isHidden(),'tocar el relieve cierra el selector');
      await p3d.click('#mapasToggle');

      // Volver a un mapa 2D lo cierra del todo, sin dejarlo a medias.
      await p3d.click('button[data-mapa="ign"]');
      await p3d.waitForFunction(() => document.getElementById('relieveMapa').hidden);
      assert.equal(await p3d.getAttribute('button[data-mapa="3d"]', 'aria-pressed'), 'false');
      assert.equal(await p3d.getAttribute('button[data-mapa="ign"]', 'aria-pressed'), 'true');

      // Reabrirlo recuerda el satélite y los 30° de antes, igual que el resto
      // de la aplicación recuerda el mapa base elegido: no es un reinicio.
      // (En la interfaz de la aplicacion, elegir un mapa 2D cierra el selector: se vuelve a abrir.)
      if(await p3d.locator('#mapasPanel').isHidden())await p3d.click('#mapasToggle');
      await p3d.click('button[data-mapa="3d"]');
      await p3d.waitForFunction(() => !document.getElementById('relieveMapa').hidden);
      assert.equal(await p3d.getAttribute('#relieveSat', 'aria-pressed'), 'true',
        'al reabrir, recuerda que estaba en satélite');
      assert.equal(await p3d.locator('#relieveGrados').textContent(), '30°',
        'y la inclinación elegida antes');

      // Sin desbordamiento con el relieve abierto, en los anchos de siempre.
      for (const width of [320, 390, 768, 1280]) {
        await p3d.setViewportSize({ width, height: 844 });
        assert(await p3d.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
          'el relieve 3D desborda a ' + width + ' px');
      }

      await p3d.click('#mapasToggle');
      if(await p3d.getAttribute('#eye','aria-pressed')!=='true')await p3d.click('#eye');
      await p3d.waitForFunction(()=>window.__mapa3d._sources.catalogo.data.features.length>0);
      await p3d.evaluate(()=>{
        const m=window.__mapa3d,catalogo=m._sources.catalogo.data.features;
        m._handlers.click.find(h=>h.layer==='catalogoRutas').cb({features:[catalogo[0]]});
      });
      assert(await p3d.locator('#vistaRuta').isVisible(),'el catálogo 3D permite previsualizar');
      await p3d.waitForFunction(()=>window.__mapa3d._sources.datos.data.features.some(f=>f.properties.tipo==='vistaRuta'));
      await p3d.click('#vistaRutaCerrar');
      assert(await p3d.locator('#vistaRuta').isHidden());
      await p3d.waitForFunction(()=>!window.__mapa3d._sources.datos.data.features.some(f=>f.properties.tipo==='vistaRuta'));

      if(!(await p3d.locator('#elevationSvg').isVisible()))await p3d.click('#toggleProfile');
      await p3d.waitForFunction(()=>/^M/.test(document.querySelector('#elevationPath').getAttribute('d')||''));
      await p3d.locator('#elevationSvg').click();
      await p3d.waitForFunction(()=>window.__mapa3d._sources.datos.data.features.some(f=>f.properties.tipo==='cursorPerfil'));
      await p3d.click('#locate');
      await p3d.waitForFunction(()=>!window.__mapa3d._sources.datos.data.features.some(f=>f.properties.tipo==='cursorPerfil'));
      assert.deepEqual(fallos3d, [], 'errores JS con el relieve 3D');
      await ctx3d.close();
      console.log('PASS Chromium: el relieve 3D no sustituye el mapa al crear una ruta, abre en IGN a 60°, cambia de inclinación y de fondo, y al reabrir recuerda la elección anterior');
    }

  } finally {
    if (browser) await browser.close();
    await new Promise((r) => server.close(r));
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
