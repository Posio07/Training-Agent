/* Ritmo de peso con promedios semanales (DEC-055). */
const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../js/peso.js');

const fecha = n => new Date(Date.UTC(2026, 10, 1 + n)).toISOString().slice(0, 10);
// Un pesaje por cada día de `dias`, con el peso que da `f`.
const log = (dias, f) => dias.map(n => ({ date: fecha(n), weightKg: f(n) }));
const rango = (a, b) => Array.from({ length: b - a }, (_, i) => a + i);
const cerca = (a, b, tol = 0.001) => assert.ok(Math.abs(a - b) <= tol, `${a} ≈ ${b}`);

test('una bajada pareja de 0,7 kg por semana se mide como 0,7, con pesajes diarios o salteados y en cualquier orden', () => {
  const baja = n => 100 - 0.1 * n;
  cerca(P.ritmo(log(rango(0, 28), baja)).ritmoKg, -0.7);
  cerca(P.ritmo(log([0, 2, 5, 8, 9, 13, 14, 18, 20, 21, 25, 27], baja)).ritmoKg, -0.7);
  cerca(P.ritmo(log(rango(0, 14).reverse(), baja)).ritmoKg, -0.7);
});

test('un pesaje suelto raro casi no mueve el ritmo; con el primero contra el último lo daba vuelta', () => {
  const l = log(rango(0, 28), n => (n === 27 ? 101 : 100 - 0.1 * n));
  assert.ok((l[27].weightKg - l[0].weightKg) > 0, 'primero contra último diría que subió');
  assert.ok(P.ritmo(l).ritmoKg < -0.4);
});

test('faltan datos: menos de 3 días en la semana, una sola semana, o la semana reciente incompleta → sin ritmo', () => {
  const f = () => 100;
  assert.equal(P.ritmo([]).ritmoKg, null);
  assert.equal(P.ritmo(log(rango(0, 7), f)).ritmoKg, null);
  assert.equal(P.ritmo(log([0, 7, 14, 21], f)).ritmoKg, null, 'un pesaje por semana no alcanza');
  assert.equal(P.ritmo(log([0, 1, 2, 3, 20, 21], f)).ritmoKg, null, 'la semana reciente tiene 2');
  assert.equal(P.ritmo(log([0, 1, 7, 8, 9], f)).ritmoKg, null, 'la semana vieja tiene 2');
  cerca(P.ritmo(log([0, 1, 2, 7, 8, 9], f)).ritmoKg, 0);
  assert.equal(P.ritmo(log(rango(0, 14).concat(20), f)).ritmoKg, null, 'dos semanas viejas completas no reemplazan a la reciente');
  // Tres pesajes el mismo día son un día, no tres.
  assert.equal(P.ritmo(log([0, 0, 0, 7, 7, 7], f)).ritmoKg, null);
});

test('solo cuentan las últimas 4 semanas, y una semana saltada no estira ni encoge el ritmo', () => {
  // Bajó rápido hace meses y ahora está quieto: el ritmo es el de ahora.
  cerca(P.ritmo(log(rango(0, 70), n => (n < 40 ? 110 - 0.2 * n : 102))).ritmoKg, 0);
  assert.equal(P.semanas(log(rango(0, 70), () => 100)).length, 4);
  cerca(P.ritmo(log(rango(0, 7).concat(rango(14, 21)), n => 100 - 0.1 * n)).ritmoKg, -0.7);
});

test('`desde` ignora los pesajes anteriores a esa fecha', () => {
  const l = log(rango(0, 28), n => (n < 14 ? 105 : 100 - 0.05 * (n - 14)));
  cerca(P.ritmo(l, fecha(14)).ritmoKg, -0.35);
  assert.ok(P.ritmo(l).ritmoKg < -1);
  assert.equal(P.ritmo(l, fecha(20)).ritmoKg, null);
});

test('mediciones sin peso o con fecha rota no rompen nada', () => {
  const l = log(rango(0, 14), n => 100 - 0.1 * n).concat([{ date: 'x', weightKg: 90 }, { date: fecha(3), weightKg: null }, null]);
  cerca(P.ritmo(l).ritmoKg, -0.7);
});

test('el peso reciente es el promedio de los 7 días que terminan en el último pesaje (DEC-062)', () => {
  const P = require('../js/peso.js');
  assert.equal(P.reciente([]), null); assert.equal(P.reciente(null), null);
  assert.equal(P.reciente([{ date: '2026-12-01', weightKg: 90 }, { date: '2026-12-14', weightKg: 80 }, { date: '2026-12-20', weightKg: 82 }]), 81);
  assert.equal(P.reciente([{ date: '2026-12-13', weightKg: 90 }, { date: '2026-12-20', weightKg: 82 }]), 82);
  assert.equal(P.reciente([{ date: '2026-12-20', weightKg: 58 }, { date: '2027-12-20', weightKg: 75 }], '2026-12-21'), 58, 'una fecha futura no cuenta');
});
