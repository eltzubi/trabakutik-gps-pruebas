// El trazo de la ruta en la aplicacion es lima con filo de tinta (13 dic 2026,
// docs/decisiones.md «Tinta y lima»). Esta prueba sujeta los tres sitios que lo
// pintan -el mapa (03), el relieve 3D (10) y Explorar (13)- para que no vuelva
// un azul suelto en uno solo, y que los paneles no recuperen el marino.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const lee = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const LIMA = '#bbff49', TINTA = '#143100';

test('El halo de la ruta activa es de tinta dentro de la aplicacion y no cambia fuera', () => {
  const { pieza, arranque02, arranque10 } = require('./pieza.cjs');
  const R = Math.PI / 180;
  const dist = pieza('02-mapa.js', { R }, arranque02()).dist;
  const closestMeters = pieza('08-cruces.js', { R }).closestMeters;
  // Lo mismo que necesita la 03 en tests/cerca.test.cjs, mas el body con o sin la clase de la app.
  const conClase = on => pieza('03-rutas.js', { tracks: [], nearbyOnly: false, nearbyOrigin: null, nearbyCount: 0, R, dist, closestMeters,
    refreshRouteLayers() {}, $: () => ({ textContent: '', title: '' }),
    document: { body: { classList: { contains: k => on && k === 'tbApp' } } } }, arranque10());
  const app = conClase(true);
  assert.equal(app.haloRutaActiva('topo'), TINTA);
  assert.equal(app.haloRutaActiva('pnoa'), TINTA);
  const web = conClase(false);
  assert.equal(web.haloRutaActiva('topo'), '#071822');
  assert.equal(web.haloRutaActiva('pnoa'), '#ffffff');
});

test('Mapa, relieve 3D y Explorar pintan la ruta con la misma lima y el mismo filo', () => {
  const r03 = lee('src/js/03-rutas.js'), r10 = lee('src/js/10-aplicacion.js'), r13 = lee('src/js/13-explorar.js');
  assert.ok(r03.includes(`?'${LIMA}':'#00e5ff',weight:6`), 'mapa: lima en la aplicacion');
  assert.ok(r10.includes(`paint:{'line-color':'${TINTA}','line-width':9}`), 'relieve: filo de tinta');
  assert.ok(r10.includes(`paint:{'line-color':'${LIMA}','line-width':5}`), 'relieve: lima');
  assert.ok(r13.includes(`{weight:9,color:'${TINTA}',interactive:false}`), 'Explorar: filo de tinta');
  assert.ok(r13.includes(`{weight:5,color:'${LIMA}',interactive:false}`), 'Explorar: lima');
  for (const viejo of ['#0062db', '#0063da'])
    assert.ok(![r03, r10, r13].some(t => t.includes(viejo)), `queda el azul ${viejo}`);
});

test('Los paneles no recuperan el marino ni el cian de antes', () => {
  const p = lee('src/nuevo.plantilla.html').toLowerCase();
  for (const viejo of ['#102031', '#0f1a20', '#0b1820', '#183642', '#4fd8f0', '#66e5ff', '#75dce0'])
    assert.ok(!p.includes(viejo), `vuelve ${viejo} a la plantilla`);
  assert.ok(!/'[^'\n]*l[ií]nea (azul|cian)/.test(lee('src/js/09-navegacion.js') + lee('src/js/07-servicio.js')),
    'un aviso nombra el color de la linea');
});
