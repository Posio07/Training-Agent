/* La ropa de Ketti (DEC-067): lo guardado siempre es válido, cada prenda tiene su dibujo plano, su 3D y su ícono, y nada tapa lo que el dibujo informa. */
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path');
const R = require('../js/cumbre/ropa.js'), R3 = require('../js/cumbre/ropa3d.js'), COMP = require('../js/cumbre/companero.js'), ALM = require('../js/core-v2/almacen.js'), E = require('../js/engine.js');
const PRENDAS = ['cabeza', 'rasgo', 'lentes', 'ropa'].flatMap(k => R.PARTES[k].slice(1).map(o => [k, o[0]]));
const con = x => Object.assign({}, R.CLASICO, x), dibuja = (ropa, mov = 'saluda') => COMP.companero({ mov, cara: 'neutro', asa: 0.5, sem: 4, ropa });
// Un muslo de mentira: 18 anillos de la cadera a la rodilla.
const MUSLOS = [1, -1].map(s => Array.from({ length: 18 }, (_, j) => Array.from({ length: 14 }, (_, i) => [0.08 * Math.cos(i * 0.4488), s * 0.09 + 0.08 * Math.sin(i * 0.4488), 1 - j * 0.03])));

test('lo guardado se revisa: un valor que no existe vuelve al clásico y no se cuela nada más', () => {
  [null, undefined, 5, 'x', [], {}, { color: '"><img>', cabeza: 'toString', piel: null }].forEach(x => assert.deepEqual(R.leer(x), R.CLASICO));
  assert.deepEqual(R.leer({ cabeza: 'gorra', otra: 1 }), con({ cabeza: 'gorra' }));
});
test('los looks usan prendas que existen, son distintos entre sí y se reconocen', () => {
  R.LOOKS.forEach(([id, , x]) => { assert.deepEqual(R.leer(x), x, id); assert.equal(R.lookDe(x), id); }); assert.equal(R.lookDe(con({ cabeza: 'corona' })), null);
});
test('Sorpréndeme siempre cambia algo y siempre da algo válido', () => {
  let s = 7; const azar = () => (s = (s * 16807) % 2147483647) / 2147483647; let x = R.CLASICO;
  for (let i = 0; i < 300; i++) { const n = R.sorpresa(x, azar); assert.deepEqual(R.leer(n), n); assert.ok(!R.igual(n, x)); x = n; }
  assert.ok(!R.igual(R.sorpresa(R.CLASICO, () => 0), R.CLASICO), 'aunque el azar repita'); assert.ok(!R.igual(R.sorpresa(R.LOOKS[1][2], () => 0), R.LOOKS[1][2]));
});
test('lo que se gana: ocho prendas nuevas, cada una con una medalla que existe, y ningún look ni nada de lo de antes queda cerrado', () => {
  const ids = require('../js/logros.js').MEDALLAS.map(m => m.id), ganables = Object.keys(R.PREMIOS); assert.equal(ganables.length, 8); assert.equal(new Set(Object.values(R.PREMIOS)).size, 8);
  ganables.forEach(id => { assert.ok(PRENDAS.some(p => p[1] === id), id); assert.ok(ids.includes(R.PREMIOS[id]), id); assert.ok(!R.abierta(id, [])); assert.ok(R.abierta(id, [R.PREMIOS[id]])); assert.ok(R.premioDe(R.PREMIOS[id])); });
  ['nada', 'lazo', 'gorra', 'flor', 'lana', 'pintao', 'corona', 'audifonos', 'pestanas', 'rubor', 'pecas', 'redondos', 'sol', 'corazon', 'short', 'falda', 'capa'].concat(R.PARTES.piel.map(o => o[0]), R.PARTES.color.map(o => o[0])).forEach(id => assert.ok(R.abierta(id, []), id));
  R.LOOKS.forEach(l => Object.values(l[2]).forEach(id => assert.ok(R.abierta(id, []), l[0]))); assert.equal(R.premioDe('bosque'), null);
  let s = 3; const azar = () => (s = (s * 16807) % 2147483647) / 2147483647, salio = g => { const v = new Set(); for (let i = 0; i < 400; i++) Object.values(R.sorpresa(R.CLASICO, azar, g)).forEach(x => v.add(x)); return ganables.filter(x => v.has(x)); };
  assert.deepEqual(salio([]), [], 'Sorpréndeme no pone lo que falta por ganar'); assert.deepEqual(salio(['dias10']), ['gato']); assert.deepEqual(R.leer({ cabeza: 'gato' }).cabeza, 'gato', 'lo puesto se queda');
});
test('cada prenda cambia el dibujo de frente y de lado, y tiene ícono', () => {
  PRENDAS.forEach(([k, id]) => { ['saluda', 'camina'].forEach(m => assert.notEqual(dibuja(con({ [k]: id }), m), dibuja(R.CLASICO, m), id)); assert.ok(R.ICONOS.includes(id), id); });
  assert.equal(R.ICONOS.length, PRENDAS.length + 1);
  const py = fs.readFileSync(path.join(__dirname, '../../scripts/blender/iconos-ropa.py'), 'utf8'); assert.deepEqual(py.match(/^ICONOS = \[(.+)\]/m)[1].split(', '), R.ICONOS, 'el orden de la imagen es el del código');
});
test('el asa conserva su color y la cola de la cinta su largo: dicen cómo va la sesión y cuántas semanas llevas', () => {
  const asa = h => h.match(/-84 25 -30" fill="none" stroke="(rgb[^"]+)"/)[1], cola = h => h.match(/class="cola"><path d="([^"]+)"/)[1];
  R.PARTES.color.forEach(([color]) => R.PARTES.piel.forEach(([piel]) => { const h = dibuja(con({ color, piel, cabeza: 'pintao', ropa: 'capa' })); assert.equal(asa(h), asa(dibuja(R.CLASICO))); assert.equal(cola(h), cola(dibuja(R.CLASICO))); }));
});
test('en 3D cada prenda tiene piezas sanas, mirando hacia afuera, y la ropa del cuerpo no sale donde hay músculos', () => {
  PRENDAS.forEach(([k, id]) => {
    const p = R3.piezas(con({ [k]: id }), MUSLOS, false); assert.ok(p.length, id);
    p.forEach(x => { assert.match(x.c, /^#[0-9a-f]{6}$/); assert.ok(x.r.length > 1 && x.r.every(a => a.length === x.r[0].length && a.every(q => q.length === 3 && q.every(Number.isFinite))), id); assert.equal(R3.alReves(x.r.slice().reverse()), !R3.alReves(x.r), id); });
    assert.equal(R3.piezas(con({ [k]: id }), MUSLOS, true).length, k === 'ropa' ? 0 : p.length, id);
  });
  assert.deepEqual(R3.piezas(R.CLASICO, MUSLOS, false), []);
});
test('todas las piezas caben en los índices de 16 bits del 3D', () => {
  const base = require('../js/cumbre/cuerpoDatos.js').p.reduce((s, x) => s + x[3], 0) + 3 * 140, peor = ['cabeza', 'rasgo', 'lentes', 'ropa'].reduce((s, k) => s + Math.max(...R.PARTES[k].map(o => R3.piezas(con({ [k]: o[0] }), MUSLOS, false).reduce((t, x) => t + x.r.flat().length, 0))), 0);
  assert.ok(base + peor < 65536, String(base + peor));
});
test('la ropa se guarda con el perfil, sobrevive a recargar y viaja en el export', () => {
  const datos = E.normalizeProfile({ name: 'X', sex: 'F', age: 30, heightCm: 165, weightKg: 60, activity: 'moderate', level: 'novice', division: 'general_w', goal: 'maintain', daysPerWeek: 3 }), p = ALM.crearPerfil(datos, { id: 'p', planId: 'q', ahora: '2026-12-24' });
  assert.equal(p.ketti, null); p.ketti = R.LOOKS[1][2]; const m = {}, st = { getItem: k => m[k], setItem: (k, v) => { m[k] = v; } };
  ALM.guardar(st, { profiles: [p], activeId: 'p' }); assert.deepEqual(ALM.cargar(st).profiles[0].ketti, R.LOOKS[1][2]); assert.deepEqual(E.exportProfile(p).ketti, R.LOOKS[1][2]);
});
