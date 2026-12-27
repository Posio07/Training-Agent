/* DEC-072: lo que se come cada día. El día normal es una plantilla; un día sin anotar no es un día de cero calorías. El recorrido en el navegador está en
 * tests/e2e-diario.js. */
const test = require('node:test');
const assert = require('node:assert/strict');
const D = require('../js/diario.js');
const C = require('../js/comidas.js');
const ALMACEN = require('../js/core-v2/almacen.js');

const HOY = '2026-12-27', AYER = '2026-12-26', nada = C.alergiasDe({});
const it = (id, g) => ({ id, g });
const perfil = o => Object.assign({ platos: [[it('huevo', 150)], [it('arroz_blanco', 200), it('pollo_pechuga', 150)]], diario: {} }, o);

test('cada día guarda lo suyo: anotar hoy no toca ayer ni el día normal, y un día nuevo empieza vacío', () => {
  const p = perfil(), normal = JSON.stringify(p.platos);
  D.poner(p, AYER, 0, null, it('huevo', 100)); D.poner(p, HOY, 1, null, it('corvina', 120));
  assert.deepEqual(p.diario, { [AYER]: [[it('huevo', 100)]], [HOY]: [[], [it('corvina', 120)]] });
  assert.equal(JSON.stringify(p.platos), normal);
  assert.equal(D.tiene(p, '2026-12-28'), false); assert.deepEqual(D.de(p, '2026-12-28'), []);
});

test('sin registro no es cero: vaciar un día lo borra, y la semana lo dice con null', () => {
  const p = perfil(); D.poner(p, HOY, 0, null, it('huevo', 100)); D.poner(p, HOY, 0, 0, null);
  assert.deepEqual(p.diario, {});
  D.poner(p, AYER, 0, null, it('huevo', 100));
  const s = D.semana(p, HOY);
  assert.deepEqual(s.map(d => d.fecha), ['2026-12-27', '2026-12-26', '2026-12-25', '2026-12-24', '2026-12-23', '2026-12-22', '2026-12-21']);
  assert.equal(s[0].suma, null); assert.ok(s[1].suma.kcal > 100); assert.equal(s[2].suma, null);
});

test('cargar el día normal copia: cambiar hoy no cambia la plantilla', () => {
  const p = perfil(); assert.deepEqual(D.cargar(p, HOY, D.NORMAL, nada), { revisar: [], no: [] });
  assert.deepEqual(D.de(p, HOY), p.platos);
  D.poner(p, HOY, 0, 0, it('huevo', 50)); assert.equal(p.platos[0][0].g, 150);
  D.cargar(p, '2026-12-28', HOY, nada); assert.equal(D.de(p, '2026-12-28')[0][0].g, 50, '«Igual que ayer»');
});

test('cargar no se salta las alergias: lo que tiene lo marcado o pide revisar queda fuera y se devuelve para decirlo', () => {
  const al = Object.assign({}, nada, { marcadas: ['huevo'] }), p = perfil({ platos: [[it('huevo', 150), it('avena_seca', 40)], [it('arroz_blanco', 200)]] });
  assert.deepEqual(D.cargar(p, HOY, D.NORMAL, al), { revisar: [it('avena_seca', 40)], no: [it('huevo', 150)] });
  assert.deepEqual(D.de(p, HOY).flat().map(x => x.id), ['arroz_blanco']);
});

test('el recordatorio de pescado mira los últimos 7 días, no solo el que se ve', () => {
  const p = perfil(); assert.equal(D.faltaPescado(p, HOY), true);
  D.poner(p, AYER, 0, null, it('corvina', 100)); D.poner(p, AYER, 1, null, it('corvina', 100)); assert.equal(D.faltaPescado(p, HOY), true, 'dos veces el mismo día es un día');
  D.poner(p, '2026-12-20', 0, null, it('corvina', 100)); assert.equal(D.faltaPescado(p, HOY), true, 'hace 7 días ya no cuenta');
  D.poner(p, '2026-12-21', 0, null, it('corvina', 100)); assert.equal(D.faltaPescado(p, HOY), false);
});

test('«Los que ya usas» trae lo de otros días con la cantidad más reciente, y primero lo de hoy', () => {
  const p = perfil(); D.poner(p, HOY, 1, null, it('corvina', 120)); D.poner(p, AYER, 0, null, it('huevo', 100)); D.poner(p, AYER, 0, null, it('corvina', 90));
  const ya = D.conocidos(p, HOY, HOY);
  assert.deepEqual(C.usados(ya.platos, 0, nada, ya.otros).map(o => [o.a.id, o.g]), [['corvina', 120], ['huevo', 100], ['arroz_blanco', 200], ['pollo_pechuga', 150]]);
});

test('mover cambia de mes y de año sin saltarse días', () => { assert.equal(D.mover('2027-01-01', -1), '2026-12-31'); assert.equal(D.mover('2028-02-28', 1), '2028-02-29'); });

test('al abrir la app se leen los días guardados, sin fechas ni alimentos que no se entienden', () => {
  const p = { id: 'x', data: {}, diario: { [HOY]: [[it('huevo', 100), it('huevo', -1)], 'x'], '2026-02-30': [[it('huevo', 100)]], normal: [[it('huevo', 100)]], [AYER]: [[]] } };
  assert.deepEqual(ALMACEN.leerPerfil(p).diario, { [HOY]: [[it('huevo', 100)], []] });
  assert.deepEqual(ALMACEN.leerPerfil(Object.assign({}, p, { diario: { [HOY]: [[it('ya_no_existe', 100)]] } })).diario, {}, 'sin alimentos conocidos es sin registro, no 0 kcal');
  [null, [], 'x'].forEach(x => assert.deepEqual(ALMACEN.leerPerfil(Object.assign({}, p, { diario: x })).diario, {}));
});
