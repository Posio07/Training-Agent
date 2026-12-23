/* Tests del dibujo de Cumbre (DEC-058): lo que se rompería sin que nadie lo note hasta entrenar. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const COMP = require('../js/cumbre/companero.js');
const MONTE = require('../js/cumbre/montana.js');
const ESCENAS = require('../js/cumbre/escenas.js');
const CAT = require('../js/core-v2/catalogo.js');
const leer = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

test('cada variante del catálogo tiene su movimiento: ninguna deja al compañero quieto', () => {
  CAT.VARIANTES.forEach(v => { const m = COMP.movDe(v.id, v.patron); assert.ok(COMP.MOV[m] && m !== 'quieto', v.id); });
});

test('el camino lleva un punto por serie y un campamento por ejercicio, siempre dentro del lienzo', () => {
  [[3], [4, 3, 3], [5, 4, 4, 3, 3, 2, 2]].forEach(tramos => { for (let semilla = 1; semilla < 40; semilla++) {
    const t = MONTE.traza({ tramos, semilla }), n = tramos.reduce((a, b) => a + b, 0);
    assert.equal(t.pts.length, n + 1); assert.equal(t.camp.length, tramos.length); t.pts.forEach(p => assert.ok(p.every(Number.isFinite) && p[0] > 0 && p[0] < 390, JSON.stringify(p)));
  } });
});

test('en la pantalla de Entreno la montaña no pasa por detrás del texto', () => {
  // El texto llega hasta x = 260; en un teléfono de 360 px el dibujo se corre 15 y su último renglón termina en y = 116 (cielo de 300 px, cima en y = 108).
  for (let dia = 0; dia < 6; dia++) for (let semana = 1; semana < 20; semana++) {
    const h = ESCENAS.cielo({ alto: 300, semana, dia, tramos: [4, 3, 3, 2], cimaY: 108, hora: 'dia' }), contorno = h.match(/url\(#cielo-m\)/) && h.match(/<path d="(M[^"]+)" fill="url\(#cielo-m\)"/)[1];
    contorno.match(/-?[\d.]+ -?[\d.]+/g).map(p => p.split(' ').map(Number)).forEach(([x, y]) => assert.ok(y > 116 || x > 275, `día ${dia}, semana ${semana}: ${x},${y}`));
  }
});

test('todos los archivos de la página llevan el número de versión del service worker: si no, al publicar se mezclan dos versiones', () => {
  const v = leer('sw.js').match(/CACHE_VERSION = 'ifbb-agent-v(\d+)'/)[1], archivos = [...leer('index.html').matchAll(/(?:href|src)="((?:css|js)\/[^"]+)"/g)].map(m => m[1]);
  assert.ok(archivos.length > 30); archivos.forEach(a => assert.ok(a.endsWith('?v=' + v), a));
});

test('el texto que recibe una escena se escapa y todo lo de Cumbre está en la página y disponible sin conexión', () => {
  assert.ok(!ESCENAS.cielo({ alto: 100, semana: 1, alt: '"><img src=x>' }).includes('<img src=x'));
  const html = leer('index.html'), sw = leer('sw.js');
  ['css/cumbre.css', 'js/core-v2/cierre.js', 'js/cumbre/companero.js', 'js/cumbre/montana.js', 'js/cumbre/escenas.js'].forEach(f => { assert.ok(html.includes(`"${f}?v=`), f); assert.ok(sw.includes(`'./${f}'`), f); });
  // Todo ícono que pide el código existe en la página.
  const ids = new Set([...html.matchAll(/<symbol id="icon-([\w-]+)"/g)].map(m => m[1]));
  ['js/app.js', ...fs.readdirSync(path.join(__dirname, '../js/core-v2/pantallas')).map(f => 'js/core-v2/pantallas/' + f)].forEach(f => [...leer(f).matchAll(/icon\('([\w-]+)'/g)].forEach(m => assert.ok(ids.has(m[1]), `${f}: ${m[1]}`)));
});
