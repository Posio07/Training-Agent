/* Tests del cierre de la sesión y de la semana (DEC-058): cuándo es cima, qué cuenta como pendiente y cómo se marca cada día. */
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../js/core-v2/cierre.js');
const ENGINE = require('../js/engine.js');

// Una sesión con `hechas[i]` de `series[i]` en cada ejercicio.
const sesion = (series, hechas, o) => Object.assign({
  exercises: series.map((n, i) => ({ name: 'E' + i, sets: Array(n).fill({}) })),
  values: series.map((n, i) => Array.from({ length: n }, (_, k) => ({ done: k < hechas[i], pain: '' }))),
}, o);

test('sin series no hay sesión; con todas, cima con fiesta; una menos ya no es cima', () => {
  assert.equal(C.evaluar(sesion([3, 3], [0, 0])).tipo, 'vacia');
  const todo = C.evaluar(sesion([3, 3], [3, 3])); assert.equal(todo.tipo, 'cima'); assert.equal(todo.fiesta, true); assert.equal(todo.parte, 1);
  const casi = C.evaluar(sesion([3, 3], [3, 2])); assert.equal(casi.tipo, 'campamento'); assert.equal(casi.faltan, 1); assert.equal(casi.fiesta, false); assert.ok(casi.parte < 1);
  const poco = C.evaluar(sesion([3, 3], [1, 0])); assert.equal(poco.tipo, 'campamento');
  assert.deepEqual(poco.pendientes, [{ nombre: 'E0', series: 2 }, { nombre: 'E1', series: 3 }]);
});

test('lo que duele no cuenta como pendiente, y con dolor nunca hay fiesta ni lista de pendientes', () => {
  const s = sesion([3, 3], [1, 3]); s.values[0][0].pain = 7;
  const c = C.evaluar(s); assert.equal(c.tipo, 'cima'); assert.equal(c.fiesta, false); assert.equal(c.faltan, 0);
  const otro = sesion([3, 3], [1, 0]); otro.values[0][0].pain = 2;
  assert.equal(C.evaluar(otro).tipo, 'dolor'); assert.deepEqual(C.evaluar(otro).pendientes, []);
  const zona = sesion([3, 3], [0, 3]); zona.exercises[0].restriccion = { zona: 'lumbar' };
  assert.equal(C.evaluar(zona).tipo, 'cima', 'una zona marcada tampoco obliga'); assert.equal(C.evaluar(zona).dolor, false); assert.equal(C.evaluar(zona).fiesta, false);
  // Una zona marcada de otra sesión no dice que hoy dolió: a medias es campamento, con sus pendientes.
  const antes = sesion([3, 3], [1, 0]); antes.exercises[0].restriccion = { zona: 'lumbar' };
  assert.equal(C.evaluar(antes).tipo, 'campamento'); assert.deepEqual(C.evaluar(antes).pendientes, [{ nombre: 'E1', series: 3 }]);
  const soloZona = sesion([3], [1]); soloZona.exercises[0].restriccion = { zona: 'lumbar' };
  assert.equal(C.evaluar(soloZona).tipo, 'campamento'); assert.equal(C.evaluar(soloZona).faltan, 2);
  const cero = sesion([3, 3], [3, 2]); cero.values[0][0].pain = 0;
  assert.equal(C.evaluar(cero).dolor, false, 'un cero es sin dolor');
});

test('si todo lo de la sesión duele, parar es cuidarse, no una cima; cambiar de variante no borra que hubo dolor', () => {
  const s = sesion([3], [1]); s.values[0][0].pain = 8;
  assert.equal(C.evaluar(s).tipo, 'dolor');
  assert.equal(C.evaluar(sesion([3, 3], [3, 3], { huboDolor: true })).fiesta, false);
});

test('en semana de descarga basta la mitad de las series; fuera de ella, no', () => {
  const s = sesion([5, 4], [5, 0]);
  assert.equal(C.evaluar(s, { enDescarga: true }).tipo, 'cima'); assert.notEqual(C.evaluar(s, { enDescarga: false }).tipo, 'cima');
  assert.equal(C.evaluar(sesion([5, 4], [4, 0]), { enDescarga: true }).faltan, 1, 'la mitad de 9 son 5');
});

const S = (date, dayIndex, setsDone, setsTotal, o) => Object.assign({ date, dayIndex, dayName: 'D' + dayIndex, setsDone, setsTotal }, o);
test('la semana va de lunes a domingo, cada día cuenta una vez con su mejor sesión y la numeración sale de la primera', () => {
  const dias = ['D0', 'D1', 'D2'], hoy = '2026-12-23'; // miércoles
  const w = C.semana([S('2026-12-20', 2, 5, 5), S('2026-12-21', 0, 2, 5), S('2026-12-22', 0, 5, 5), S('2026-12-23', 1, 1, 4)], dias, hoy);
  assert.deepEqual(w.dias, [1, 0.25, 0], 'el domingo es de la semana anterior; el día repetido cuenta una vez');
  assert.equal(w.numero, 2); assert.equal(w.entrenos, 2); assert.equal(w.cimas, 1); assert.equal(w.completa, false);
  assert.equal(C.semana([], dias, hoy).numero, 1);
  assert.deepEqual(C.semana([S('2026-12-22', 0, 5, 5, { dayName: 'otro plan' })], dias, hoy).dias, [0, 0, 0], 'una sesión de otro plan no marca los días de este');
  assert.equal(C.semana(dias.map((_, i) => S('2026-12-22', i, 1, 5)), dias, hoy).completa, true, 'a medias también es entrenar');
  assert.deepEqual(C.ultimasSemanas([S('2026-12-08', 0, 2, 4), S('2026-12-22', 0, 5, 5)], hoy, 8).map(x => x.partes), [[0.5], [], [1]]);
});

test('la marca de cima manda sobre la cuenta de series, y no sale en el export porque delataría dolor (DEC-009)', () => {
  assert.equal(C.parteDe(S('2026-12-22', 0, 3, 6, { cima: true })), 1); assert.equal(C.parteDe(S('2026-12-22', 0, 3, 6)), 0.5);
  const exp = ENGINE.exportProfile({ data: { name: 'x' }, workouts: [], sessions: [S('2026-12-22', 0, 3, 6, { cima: true })] });
  assert.ok(!('cima' in exp.sessions[0])); assert.equal(exp.sessions[0].setsDone, 3);
  const SS = require('../js/sessionStore.js'), filas = [0, 1].map(k => ({ setKey: 'a:' + k, sessionId: 'a' })), metas = [{ sessionId: 'a', setsDone: 2, setsTotal: 2, cima: true }];
  SS.deleteRow(filas, metas, 'a:0', 1); assert.equal(C.parteDe(metas[0]), 0.5, 'borrar una serie en Progreso quita la cima');
});
