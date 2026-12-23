/* Tests de las guías de ejercicios y del mundo 3D (DEC-059): lo que no se notaría hasta abrir una guía en el gimnasio sin señal. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const K = require('../js/knowledge.js');
const CAT = require('../js/core-v2/catalogo.js');
const { GUIAS, archivos } = require('../js/guias.js');
const GUIA = require('../js/core-v2/pantallas/guia.js');
const MUNDO = require('../js/cumbre/mundo.js');
const ESCENAS = require('../js/cumbre/escenas.js');
const LOGROS = require('../js/core-v2/pantallas/logros.js');
const raiz = path.join(__dirname, '..'), leer = f => fs.readFileSync(path.join(raiz, f), 'utf8');

test('cada variante del catálogo tiene su guía, y ninguna guía sobra', () => {
  assert.deepEqual(Object.keys(GUIAS).sort(), CAT.VARIANTES.map(v => v.id).sort());
});

test('una guía con pasos cita de dónde salen; sin fuente leída no hay pasos y la hoja lo dice', () => {
  Object.entries(GUIAS).forEach(([id, g]) => {
    assert.equal(g.fases.length, 3, id); assert.equal(g.vistas.length, 2, id); assert.ok(g.ms.length === 2 && g.ms.every(x => x > 0), id);
    const h = GUIA.htmlGuia({ id, vista: 0, paso: null });
    if (g.pasos) { assert.equal(g.pasos.length, 3, id); assert.ok(g.fuentes.length, id); g.fuentes.forEach(f => { assert.ok(K.SOURCES[f], f); assert.ok(h.includes(K.SOURCES[f].short), id); }); assert.ok(!h.includes('Pasos por escribir'), id); }
    else { assert.ok(!g.fuentes && !g.evita, `${id}: consejos sin fuente`); assert.ok(h.includes('Pasos por escribir'), id); }
    assert.equal(h.includes('Evidencia por verificar'), CAT.evidenciaPorVerificar(id), id);
  });
  assert.deepEqual(Object.keys(GUIAS).filter(id => !GUIAS[id].pasos).sort(), ['abs.vacuum', 'glutes.hip_abduction_band', 'shoulders.press_landmine']);
});

test('todos los dibujos existen, ninguno sobra y pesan lo que la app anuncia', () => {
  const l = archivos(); l.forEach(f => assert.ok(fs.existsSync(path.join(raiz, f)), f));
  assert.deepEqual(fs.readdirSync(path.join(raiz, 'guia')).map(f => 'guia/' + f).sort(), l.slice().sort());
  const medallas = LOGROS.archivosDeMedallas(); medallas.forEach(f => assert.ok(fs.existsSync(path.join(raiz, f)), f));
  const mb = l.concat(medallas).reduce((a, f) => a + fs.statSync(path.join(raiz, f)).size, 0) / 1e6, dice = Number(leer('js/core-v2/pantallas/guia.js').match(/f \* ([\d.]+)\) \/ lleno/)[1]);
  assert.ok(Math.abs(mb - dice) < 0.5, `pesan ${mb} MB y la app dice ${dice}`);
});

test('el movimiento arranca quieto, llega al final de la ida y vuelve; un paso elegido repite solo ese; sin movimiento, queda fijo', () => {
  Object.entries(GUIAS).forEach(([id, g]) => {
    assert.deepEqual(GUIA.cuadroDe(g, null, 0), [0, 0], id);
    const vistos = new Set(); let max = 0;
    for (let ms = 0; ms < 9000; ms += 25) { const [f, u] = GUIA.cuadroDe(g, null, ms); assert.ok(u >= 0 && u <= 1 && f >= 0 && f <= 2, id); vistos.add(f); max = Math.max(max, u); }
    assert.deepEqual([...vistos].sort(), [0, 1, 2], id); assert.ok(max > 0.97, id);
    for (let ms = 0; ms < 5000; ms += 50) [0, 1, 2].forEach(p => assert.equal(GUIA.cuadroDe(g, p, ms)[0], p, id));
    assert.deepEqual(GUIA.cuadroDe(g, 1, 4321, true), GUIA.cuadroDe(g, 1, 77, true));
  });
});

test('los dibujos se guardan aparte: actualizar la app no los borra, y los íconos de las pestañas van en la precarga', () => {
  const sw = leer('sw.js'), html = leer('index.html');
  assert.ok(sw.includes(`const GUIAS = '${GUIA.GUARDADO}'`)); assert.ok(sw.includes('k !== CACHE_VERSION && k !== GUIAS')); assert.ok(!sw.includes("'./guia/") && !sw.includes("'./medallas/"));
  const servida = new RegExp(sw.match(/\/(\S+)\/\.test\(url\.pathname\)/)[1]); archivos().concat(LOGROS.archivosDeMedallas()).forEach(f => assert.ok(servida.test('/Training-Agent/' + f), f)); assert.ok(!servida.test('/Training-Agent/iconos/medallas.webp') && !servida.test('/Training-Agent/js/app.js'));
  const iconos = [...html.matchAll(/url\((iconos\/[^)]+)\)/g)].map(m => m[1]);
  assert.equal(iconos.length, 4); iconos.forEach(f => { assert.ok(fs.existsSync(path.join(raiz, f)), f); assert.ok(sw.includes(`'./${f}'`), f); });
  [...sw.matchAll(/^ {2}'\.\/(.+)',$/gm)].map(m => m[1]).forEach(f => assert.ok(fs.existsSync(path.join(raiz, f)), `la precarga pide ${f} y no existe: la app no se instalaría`));
});

test('sin 3D queda el dibujo plano, con el mismo texto', () => {
  assert.equal(MUNDO.vivo(), false);
  const h = ESCENAS.cielo({ alto: 300, semana: 2, dia: 1, tramos: [3, 3], texto: 'Hola', alt: 'x', tres: { lugar: 'cerca' } });
  assert.ok(h.includes('cielo-m') && h.includes('Hola') && !h.includes('data-lugar'));
});
