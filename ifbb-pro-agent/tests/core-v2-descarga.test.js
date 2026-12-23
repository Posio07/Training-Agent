/* Aviso de descarga (DEC-057): por semanas seguidas de entrenamiento o antes si baja el rendimiento. Recomienda, no obliga. */
const test = require('node:test');
const assert = require('node:assert/strict');
const D = require('../js/core-v2/descarga.js');
const P = require('../js/core-v2/progresion.js');
const S = require('../js/core-v2/sesion.js');
const E = require('../js/engine.js');
const ALM = require('../js/core-v2/almacen.js');
const ENTRENO = require('../js/core-v2/pantallas/entreno.js');
const PLAN = require('../js/core-v2/plan.js');

const HOY = '2026-12-20';
const fecha = atras => new Date(Date.parse(HOY) - atras * 86400000).toISOString().slice(0, 10);
const IDS = ['quads.squat_back', 'chest.bench_press_barbell', 'back.row_machine', 'biceps.curl_barbell'];
// Una sesión hace `atras` días con los ejercicios de `cargas`: { id: [peso, reps, dolor?] }.
const sesion = (atras, cargas) => Object.entries(cargas).map(([exerciseId, [weight, reps, pain]], i) => ({ sessionId: 's' + atras, date: fecha(atras), savedAt: i, exerciseId, setType: 'normal', setNumber: 1, weight, reps, pain: pain == null ? null : pain }));
const todos = (peso, reps) => Object.fromEntries(IDS.map(id => [id, [peso, reps]]));
// Entrena cada 3 días, desde hace `desde` días hasta hace `hasta`, siempre igual.
const parejo = (desde, hasta = 0) => { const out = []; for (let a = desde; a >= hasta; a -= 3) out.push(...sesion(a, todos(50, 10))); return out; };
const aviso = (workouts, descarga) => D.avisoDeDescarga({ data: {}, workouts, descarga }, HOY);

test('por tiempo: nada antes de 4 semanas; de 4 a 5 "ya puedes"; desde 6, más firme', () => {
  assert.equal(aviso([]), null);
  assert.equal(aviso(parejo(27)), null);
  assert.deepEqual(aviso(parejo(28, 1)), { tipo: 'toca', semanas: 4, firme: false });
  assert.deepEqual(aviso(parejo(41, 2)), { tipo: 'toca', semanas: 5, firme: false });
  assert.deepEqual(aviso(parejo(42)), { tipo: 'toca', semanas: 6, firme: true });
});

test('una pausa de más de una semana reinicia la cuenta; descansar una semana o menos no; si ahora está parado, no avisa', () => {
  assert.equal(aviso(parejo(60, 30).concat(parejo(21))), null, '9 días sin entrenar');
  assert.equal(aviso(parejo(60, 27).concat(parejo(20, 2))).tipo, 'toca', '7 días sin entrenar no es una pausa');
  assert.equal(aviso(parejo(60, 9)), null, 'lleva 9 días sin entrenar');
});

test('empezarla: se ve en curso 7 días y la cuenta arranca al terminar; "Ahora no" calla una semana', () => {
  const p = { data: {}, workouts: parejo(42) };
  D.empezar(p, HOY); assert.deepEqual(D.avisoDeDescarga(p, HOY), { tipo: 'en-descarga', hasta: '2026-12-26' });
  assert.equal(aviso(parejo(42), { inicio: fecha(6) }).tipo, 'en-descarga'); assert.equal(aviso(parejo(42), { inicio: fecha(7) }), null);
  assert.equal(aviso(parejo(60), { inicio: fecha(34) }), null, '27 días desde que terminó');
  assert.equal(aviso(parejo(60), { inicio: fecha(37) }).semanas, 4);
  const q = { data: {}, workouts: parejo(42), descarga: { inicio: '2026-01-01' } };
  D.ahoraNo(q, HOY); assert.equal(D.avisoDeDescarga(q, HOY), null); assert.equal(q.descarga.inicio, '2026-01-01', 'no olvida la última descarga');
  q.descarga.ahoraNo = fecha(7); assert.equal(D.avisoDeDescarga(q, HOY).tipo, 'toca');
  D.deshacer(p); assert.equal(D.avisoDeDescarga(p, HOY).tipo, 'toca');
  // Cancelar no olvida la descarga anterior: la cuenta sigue desde ella.
  const r = { data: {}, workouts: parejo(90), descarga: { inicio: fecha(45) } }, semanas = D.avisoDeDescarga(r, HOY).semanas;
  D.empezar(r, HOY); D.deshacer(r); assert.equal(D.avisoDeDescarga(r, HOY).semanas, semanas); assert.equal(semanas, 5);
});

test('por rendimiento: avisa antes de las 4 semanas si baja la mayoría, con 3 ejercicios o más', () => {
  const antes = sesion(5, todos(50, 10));
  const con = cargas => aviso(antes.concat(sesion(1, Object.assign(todos(50, 10), cargas))));
  const baja = { 'quads.squat_back': [50, 8], 'chest.bench_press_barbell': [45, 10], 'back.row_machine': [50, 9] };
  assert.deepEqual(con(baja), { tipo: 'rendimiento', bajaron: 3, comparados: 4 });
  assert.equal(con({ 'quads.squat_back': [50, 8], 'chest.bench_press_barbell': [45, 10] }), null, '2 de 4 no es la mayoría');
  assert.equal(aviso(sesion(5, { a: [50, 10], b: [50, 10] }).concat(sesion(1, { a: [50, 5], b: [50, 5] }))), null, 'dos ejercicios no alcanzan');
  assert.equal(aviso(antes.concat(sesion(9, todos(50, 8)))), null, 'subir no avisa');
  assert.equal(aviso(sesion(14, todos(50, 10)).concat(sesion(10, todos(50, 8)), sesion(4, { otro: [20, 10] }))), null, 'una caída de hace más de una semana ya no avisa');
});

test('subir el peso con menos repeticiones es progreso, no una caída; con dolor anotado no se compara', () => {
  const antes = sesion(5, todos(50, 12));
  assert.equal(aviso(antes.concat(sesion(1, todos(52.5, 8)))), null);
  assert.equal(aviso(antes.concat(sesion(1, Object.fromEntries(IDS.map(id => [id, [40, 6, 4]]))))), null);
  assert.equal(aviso(antes.concat(sesion(1, todos(50, 8)))).tipo, 'rendimiento');
  const asistidos = kg => Object.fromEntries(['back.pull_up', 'chest.dip_parallel', 'triceps.dips'].map(id => [id, [kg, 8]]));
  assert.equal(aviso(sesion(5, asistidos(20)).concat(sesion(1, asistidos(15)))), null, 'menos ayuda en dominadas y fondos es mejorar');
});

test('en semana de descarga la sugerencia de carga no sube', () => {
  const ej = S.ejerciciosParaSesion({ ejercicios: [{ varianteId: 'back.row_machine', series: 1, topSet: null }] })[0];
  const p = { data: {}, workouts: sesion(5, { 'back.row_machine': [50, 15] }).concat(sesion(1, { 'back.row_machine': [50, 15] })), painFlags: {} };
  assert.equal(P.sugerir(ej, p, null, HOY).estado, 'sube');
  D.empezar(p, HOY);
  assert.equal(P.sugerir(ej, p, null, HOY).estado, 'repite'); assert.match(P.sugerir(ej, p, null, HOY).bloques[0].texto, /semana de descarga/);
});

test('en Entreno se ve como recomendación, con sus fuentes, y el plan no cambia; no se exporta', () => {
  const datos = { sex: 'M', level: 'intermediate', daysPerWeek: 4, division: 'general_m', goal: 'cut' };
  const guardado = PLAN.crearPlan(datos, { id: 'a', ahora: HOY }), antes = JSON.stringify(guardado);
  const html = avisoDescarga => ENTRENO.htmlEntreno({ datos, guardado, avisoDescarga });
  const h = html({ tipo: 'toca', semanas: 6, firme: true });
  assert.match(h, /Te toca una descarga/); assert.match(h, /una semana con la mitad de las series y el mismo peso/); assert.match(h, /Es una recomendación/); assert.match(h, /BELL_2023/);
  assert.match(html({ tipo: 'rendimiento', bajaron: 3, comparados: 4 }), /En 3 de los 4 ejercicios/);
  assert.ok(!/aviso-descarga/.test(html(null)));
  assert.equal(JSON.stringify(guardado), antes);
  const p = { id: 'p', data: E.normalizeProfile(datos), workouts: [], descarga: { inicio: HOY } };
  assert.ok(!('descarga' in E.exportProfile(p))); assert.deepEqual(ALM.leerPerfil(p).descarga, { inicio: HOY });
});
