/* Tests de lo logrado (DEC-060): las series por músculo cuentan como el plan, y las medallas premian constancia y progresión, nunca más series ni dolor. */
const test = require('node:test');
const assert = require('node:assert/strict');
const LOGROS = require('../js/logros.js');
const PANTALLA = require('../js/core-v2/pantallas/logros.js');
const ALMACEN = require('../js/core-v2/almacen.js');
const ENGINE = require('../js/engine.js');
const REPARTO = require('../js/core-v2/reparto.js');
const CAT = require('../js/core-v2/catalogo.js');
const CUERPO = require('../js/cumbre/cuerpo.js');

const LUNES = '2026-11-02'; // un lunes
const mas = n => new Date(Date.parse(LUNES + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);
const datos = { name: 'Ana', sex: 'M', age: 30, heightCm: 178, weightKg: 85, bodyFatPct: 15, activity: 'moderate', level: 'intermediate', daysPerWeek: 4, division: 'general_m', goal: 'cut' };
const perfil = extra => Object.assign(ALMACEN.crearPerfil(datos, { id: 'p1', planId: 'pl1', ahora: LUNES }), { workouts: [], sessions: [] }, extra);
const DIAS = perfil().planGuardado.plan.sesiones.length;
const serie = (id, peso, dia, o) => Object.assign({ sessionId: 's' + dia, date: mas(dia), exerciseId: id, setType: 'normal', setNumber: 1, weight: peso, reps: 8, pain: null, savedAt: dia }, o);
const sesion = (dia, i, o) => Object.assign({ sessionId: `x${dia}-${i}`, date: mas(dia), dayIndex: i, dayName: 'Día ' + i, setsDone: 5, setsTotal: 10, finishedAt: dia, diasPlan: DIAS }, o);
const semana = n => Array.from({ length: DIAS }, (_, i) => sesion(n * 7 + i, i));
const tiene = (p, id) => !!LOGROS.medallas(p).find(m => m.id === id).fecha;

test('hacer el plan completo llena cada músculo justo hasta su meta', () => {
  const p = perfil(), workouts = [];
  p.planGuardado.plan.sesiones.forEach((s, d) => s.ejercicios.forEach(e => { for (let k = 0; k < e.series; k++) workouts.push(serie(e.varianteId, 20, d)); }));
  const l = LOGROS.musculosDeLaSemana(Object.assign(p, { workouts }), mas(5));
  assert.equal(l.length, 10); l.forEach(m => { assert.ok(Math.abs(m.hechas - m.meta) < 0.06, `${m.id}: ${m.hechas} de ${m.meta}`); if (m.meta) assert.ok(m.parte > 0.99, m.id); });
  // Más series que las del plan no llenan más, y la semana siguiente empieza de cero.
  LOGROS.musculosDeLaSemana(Object.assign(p, { workouts: workouts.concat(workouts) }), mas(5)).forEach(m => assert.ok(m.parte <= 1));
  LOGROS.musculosDeLaSemana(p, mas(7)).forEach(m => assert.equal(m.hechas, 0));
});

test('directa 1, indirecta 0,5; una serie de otra semana o de un ejercicio que ya no existe no suma', () => {
  const l = LOGROS.musculosDeLaSemana(perfil({ workouts: [serie('chest.bench_press_barbell', 60, 0), serie('chest.bench_press_barbell', 60, -1), serie('no.existe', 60, 0)] }), mas(2)), de = id => l.find(m => m.id === id).hechas;
  assert.deepEqual(['chest', 'triceps', 'shoulders', 'back'].map(de), [1, 0.5, 0.5, 0]);
  CAT.VARIANTES.forEach(v => { const x = LOGROS.musculosDeLaSemana(perfil({ workouts: [serie(v.id, 10, 0)] }), LUNES), w = REPARTO.pesosDe(CAT, v.id); x.forEach(m => assert.equal(m.hechas, w[m.id] || 0, `${v.id} ${m.id}`)); });
});

test('en la semana de descarga la meta baja a la mitad', () => {
  const normal = LOGROS.musculosDeLaSemana(perfil(), LUNES), p = perfil(); require('../js/core-v2/descarga.js').empezar(p, LUNES);
  LOGROS.musculosDeLaSemana(p, LUNES).forEach((m, i) => assert.ok(Math.abs(m.meta - normal[i].meta / 2) < 0.06, m.id));
});

test('constancia: 2, 4, 6 y 8 semanas completas, sin que sean seguidas; una sesión a medias cuenta y un día que falta no', () => {
  const p = n => perfil({ sessions: [].concat(...n.map(semana)) });
  assert.deepEqual(['bosque', 'roca'].map(id => tiene(p([0]), id)), [false, false]);
  assert.ok(tiene(p([0, 5]), 'bosque') && !tiene(p([0, 5]), 'roca')); assert.ok(tiene(p([0, 1, 4, 9]), 'roca')); assert.ok(tiene(p([0, 1, 2, 3, 4, 5]), 'nubes')); assert.ok(tiene(p([0, 1, 2, 3, 4, 5, 6, 7]), 'nieve') && !tiene(p([0, 1, 2, 3, 4, 5, 6]), 'nieve'));
  assert.ok(!tiene(perfil({ sessions: semana(0).concat(semana(1).slice(1)) }), 'bosque')); // le faltó un día
  assert.ok(!tiene(perfil({ sessions: semana(0).concat(Array.from({ length: DIAS + 3 }, (_, i) => sesion(7 + (i % 7), 0))) }), 'bosque')); // repetir un día no reemplaza a los demás
  assert.ok(!tiene(perfil({ sessions: semana(0).concat(semana(1).map(s => Object.assign(s, { setsDone: 0 }))) }), 'bosque')); // sin series no hay sesión
});

test('cambiar el plan no quita una medalla ganada: cada sesión recuerda cuántos días tenía el plan', () => {
  const s = [0, 1].flatMap(semana).map(x => Object.assign(x, { diasPlan: 2 })).filter(x => x.dayIndex < 2);
  assert.ok(tiene(perfil({ sessions: s }), 'bosque'));
  assert.ok(!tiene(perfil({ sessions: s.map(x => { const c = Object.assign({}, x); delete c.diasPlan; return c; }) }), 'bosque'));
  // Y vuelve con la copia de seguridad.
  const ida = ENGINE.prepareImportedProfile(JSON.parse(JSON.stringify(ENGINE.exportProfile(perfil({ sessions: s })))), LUNES, 'otro');
  assert.ok(tiene(perfil({ sessions: ida.sessions }), 'bosque'));
});

test('progresión: subir de peso, récord de top set y 10 kilos; nunca con dolor, con más series ni con peso corporal', () => {
  const b = 'chest.bench_press_barbell', con = w => perfil({ workouts: w });
  assert.ok(!tiene(con([serie(b, 60, 0)]), 'escalon')); assert.ok(tiene(con([serie(b, 60, 0), serie(b, 62.5, 7)]), 'escalon'));
  assert.ok(!tiene(con([serie(b, 60, 0), ...Array.from({ length: 30 }, () => serie(b, 60, 7))]), 'escalon'), 'más series no');
  assert.ok(!tiene(con([serie(b, 60, 0), serie(b, 70, 7, { pain: 3 })]), 'escalon') && !tiene(con([serie(b, 60, 0), serie(b, 70, 7, { pain: 3 })]), 'mas10'), 'con dolor no');
  // El dolor vale para toda la sesión, también si fue en otra serie o en una que no se registró; y no sube la vara: se gana al repetir el peso sin dolor.
  const l = [serie(b, 60, 0), serie(b, 70, 7), serie(b, 70, 7, { pain: 7 })]; assert.ok(!tiene(con(l), 'escalon') && !tiene(con(l), 'mas10'));
  assert.ok(!tiene(perfil({ workouts: l.slice(0, 2), sessions: [sesion(7, 0, { sessionId: 's7', conDolor: true })] }), 'escalon'));
  assert.equal(LOGROS.medallas(con(l.concat(serie(b, 70, 14)))).find(m => m.id === 'mas10').fecha, mas(14));
  assert.ok(tiene(con([serie(b, 60, 0), serie(b, 70, 7)]), 'mas10') && !tiene(con([serie(b, 60, 0), serie(b, 69, 7)]), 'mas10'));
  assert.ok(!tiene(con([serie(b, 60, 0), serie('back.row_cable', 80, 7)]), 'mas10'), 'cada ejercicio se compara consigo mismo');
  const pc = CAT.VARIANTES.find(v => v.pesoCorporal).id; assert.ok(!tiene(con([serie(pc, 5, 0), serie(pc, 30, 7)]), 'escalon'));
  const top = (k, d, o) => serie(b, k, d, Object.assign({ setType: 'top', reps: 5 }, o));
  assert.ok(!tiene(con([top(80, 0)]), 'record')); assert.ok(tiene(con([top(80, 0), top(80, 7, { reps: 6 })]), 'record')); assert.ok(!tiene(con([top(80, 0), top(80, 7, { reps: 6, pain: 2 })]), 'record')); assert.ok(!tiene(con([top(80, 0), serie(b, 90, 7)]), 'record'));
  const lb = perfil({ workouts: [serie(b, 100, 0), serie(b, 115, 7)] }); lb.data = Object.assign({}, lb.data, { plateUnit: 'lb' }); assert.ok(!tiene(lb, 'mas10')); lb.workouts[1].weight = 120; assert.ok(tiene(lb, 'mas10'));
});

test('el cierre anuncia una medalla solo en la sesión que la trajo, y corregir el número la quita', () => {
  const b = 'chest.bench_press_barbell', p = perfil({ workouts: [serie(b, 60, 0), serie(b, 70, 7), serie(b, 72.5, 14)] });
  assert.deepEqual(LOGROS.nuevasDe(p, 's7').map(m => m.id), []); // la de 14 también la daría
  assert.deepEqual(LOGROS.nuevasDe(Object.assign({}, p, { workouts: p.workouts.slice(0, 2) }), 's7').map(m => m.id), ['escalon', 'mas10']);
  assert.deepEqual(LOGROS.nuevasDe(p, 's14'), []); p.workouts[1].weight = p.workouts[2].weight = 60; assert.ok(!tiene(p, 'mas10'));
});

test('la marca de dolor de una sesión no sale en el export', () => {
  const x = JSON.stringify(ENGINE.exportProfile(perfil({ sessions: [sesion(0, 0, { conDolor: true, cima: false })] }))); assert.ok(x.includes('diasPlan') && !/conDolor|"cima"/.test(x));
  const archivo = Object.assign(JSON.parse(x), { sessions: [sesion(0, 0, { conDolor: true, cima: true })] }); assert.ok(!/conDolor|"cima"/.test(JSON.stringify(ENGINE.prepareImportedProfile(archivo, LUNES, 'otro').sessions)), 'ni entra');
});

test('datos raros de un archivo importado no rompen nada', () => {
  const b = 'chest.bench_press_barbell', raro = perfil({ workouts: [serie(b, 60, 0, { date: 20261102 }), serie(b, 60, 0, { date: 'ayer' }), serie(b, 60, 0, { date: null }), serie(b, 80, 0, { setType: 'top', reps: undefined }), serie(b, 80, 7, { setType: 'top' }), serie(b, 85, 14, { setType: 'top' })], sessions: [sesion(0, 0, { date: 5 }), sesion(0, 1, { date: undefined })] });
  assert.ok(tiene(raro, 'record')); assert.equal(LOGROS.musculosDeLaSemana(raro, LUNES).find(m => m.id === 'chest').hechas, 1);
  // Y si el cálculo fallara, Progreso y el cierre siguen, sin el adorno.
  const roto = new Proxy({}, { get() { throw new Error('dato roto'); } }), w = console.warn; console.warn = () => {};
  try { assert.equal(PANTALLA.htmlDeSemana(roto, LUNES), ''); assert.equal(PANTALLA.htmlDeMedallas(roto), ''); assert.equal(PANTALLA.premiosDe(roto, 'x'), ''); PANTALLA.conectar(null, roto, LUNES); } finally { console.warn = w; }
});

test('«Te toca» señala un día que falta, no uno ya hecho', () => {
  const p = perfil(), dias = p.planGuardado.plan.sesiones, l = LOGROS.musculosDeLaSemana(p, LUNES), m = l.find(x => x.toca === dias[0].nombre);
  p.sessions = [sesion(0, 0, { dayName: dias[0].nombre })]; assert.notEqual(LOGROS.musculosDeLaSemana(p, LUNES).find(x => x.id === m.id).toca, dias[0].nombre);
  p.sessions = dias.map((d, i) => sesion(i, i, { dayName: d.nombre })); LOGROS.musculosDeLaSemana(p, mas(5)).forEach(x => assert.equal(x.toca, null));
});

test('sin 3D queda la lista abierta, y con el plan en pausa no se dice qué toca', () => {
  assert.equal(CUERPO.vivo(), false);
  const h = PANTALLA.htmlDeSemana(perfil(), LUNES, false); assert.ok(h.includes('<details open>') && !h.includes('cuerpo-caja') && h.includes('Te toca en'));
  assert.ok(!PANTALLA.htmlDeSemana(perfil(), LUNES, true).includes('Te toca en')); assert.equal(PANTALLA.htmlDondeDuele(), '');
});
