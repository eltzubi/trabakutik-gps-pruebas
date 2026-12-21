'use strict';
// La Pro sirve data/*.json desde el APK. Una peticion con parametros
// (rutaNuevaSinCopia: trailhead.json?ruta=…&t=…) tiene que ir a la red,
// o una ruta publicada despues de compilar la APK no carga nunca (21 dic 2026).
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
test('la Pro no contesta desde el APK los datos pedidos con parametros', () => {
  const java = fs.readFileSync(path.join(__dirname, '../android/app/src/main/java/com/trabakutik/gps/MainActivity.java'), 'utf8');
  const linea = java.split('\n').find(l => l.includes('data/[a-z0-9-]+'));
  assert(linea, 'no encuentro la linea de data/*.json en shouldInterceptRequest');
  assert.match(linea, /url\.getQuery\(\)==null/);
  const app = fs.readFileSync(path.join(__dirname, '../src/js/10-aplicacion.js'), 'utf8');
  assert.match(app, /data\/trailhead\.json\?ruta=/, 'rutaNuevaSinCopia tiene que pedir con parametros');
});
