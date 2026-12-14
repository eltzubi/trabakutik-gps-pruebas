'use strict';
// Con el menu nuevo (1.0.58) la version de abajo no se ve y sus 5 toques no se
// podian dar: si el modo de pruebas se apagaba, no habia forma de encenderlo y
// la simulacion de giros quedaba fuera de alcance. Ajustes reenvia los toques.
const test=require('node:test');const assert=require('node:assert');
const fs=require('node:fs');const path=require('node:path');
const menu=fs.readFileSync(path.join(__dirname,'..','src','js','14-menu.js'),'utf8');
const css=fs.readFileSync(path.join(__dirname,'..','src','nuevo.plantilla.html'),'utf8');
test('la version de abajo sigue oculta en el menu nuevo (si deja de estarlo, este arreglo sobra)',()=>{
 assert.match(css,/body\.tbApp #appVersion/);
});
test('la version de Ajustes reenvia los toques a #appVersion',()=>{
 assert.match(menu,/const version=crear\('p',lista,'',\$\('appVersion'\)\.textContent\);/);
 assert.match(menu,/version\.onclick=\(\)=>\{[\s\S]{0,80}\$\('appVersion'\)\.click\(\)/);
});
test('la fila de avisos dice si esta desactivado en vez de no hacer nada',()=>{
 assert.match(menu,/fila\('Avisos y aprendizaje',pruebas\?/);
 assert.match(menu,/5 toques en la versión/);
});
