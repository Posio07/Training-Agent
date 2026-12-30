/* Pesos claros y guías de uso (DEC-074). */
const test = require('node:test');
const assert = require('node:assert/strict');
const CATALOGO = require('../js/core-v2/catalogo.js');
const COMUN = require('../js/core-v2/pantallas/comun.js');
const SESION = require('../js/core-v2/pantallas/sesion.js');
const TUTORIAL = require('../js/core-v2/pantallas/tutorial.js');
const LOGROS = require('../js/logros.js');
const ALMACEN = require('../js/core-v2/almacen.js');
const ENGINE = require('../js/engine.js');
const GUIAS = require('../js/guias.js').GUIAS;

const anota = id => CATALOGO.variantePorId(id).anota;

test('cada ejercicio del catálogo dice qué peso se anota', () => {
  CATALOGO.VARIANTES.forEach(v => assert.ok(COMUN.queAnotar(v), v.id));
  // La lista completa: mover un ejercicio de grupo cambia lo que se le pide al usuario.
  const grupo = t => CATALOGO.VARIANTES.filter(v => v.anota === t).map(v => v.id).sort();
  assert.deepEqual(grupo('libre'), ['functional.step_up', 'glutes.bulgarian_hip', 'quads.bulgarian_split_squat', 'quads.lunge']);
  assert.deepEqual(grupo('discos'), ['calves.calf_raise_seated', 'calves.calf_raise_standing', 'quads.leg_press', 'quads.squat_hack', 'shoulders.press_landmine']);
  assert.deepEqual(grupo('barra'), ['back.row_barbell', 'back.row_pendlay', 'biceps.curl_barbell', 'biceps.curl_ez', 'chest.bench_press_barbell', 'glutes.hip_thrust', 'hamstrings.rdl', 'quads.squat_back', 'shoulders.press_overhead_barbell', 'triceps.close_grip_press']);
  assert.equal(grupo('mancuerna').length, 10); assert.equal(grupo('propio').length, 8); assert.deepEqual(grupo('lado'), ['chest.fly_cable']);
  const casos = { 'chest.bench_press_barbell': 'barra', 'biceps.curl_ez': 'barra', 'shoulders.lateral_raise_db': 'mancuerna', 'quads.leg_press': 'discos', 'back.lat_pulldown': 'maquina', 'chest.fly_cable': 'lado', 'back.pull_up': 'propio', 'quads.lunge': 'libre' };
  Object.keys(casos).forEach(id => assert.equal(anota(id), casos[id], id));
  // Lo que en el catálogo dice mancuerna, o en su guía dice mancuernas, no puede pedir otra cosa.
  CATALOGO.VARIANTES.filter(v => /mancuerna/i.test(v.nombre) || /mancuerna/i.test((((GUIAS[v.id] || {}).pasos) || []).join(' '))).forEach(v => assert.ok(['mancuerna', 'libre'].includes(v.anota), v.id));
  assert.match(COMUN.queAnotar(CATALOGO.variantePorId('shoulders.lateral_raise_db')), /una sola mancuerna/);
  assert.match(COMUN.queAnotar(CATALOGO.variantePorId('chest.bench_press_barbell')), /barra incluida/);
});

// Una sesión mínima con un ejercicio; `previas`: pesos de la última vez; `hoy`: los ya hechos.
function caso(id, { previas = [], hoy = [], unidad = 'kg', dolor = '', tipo = 'normal' } = {}) {
  const sets = Array.from({ length: hoy.length + 1 }, (_, i) => ({ setType: tipo, setNumber: i + 1, repsLabel: '8-15' }));
  const sm = { sessionId: 'hoy', exIndex: 0, exercises: [{ exerciseId: id, sets, name: id }], values: [hoy.map(w => ({ weight: String(w), reps: '10', done: true, pain: dolor })).concat({ weight: '', reps: '', done: false, pain: dolor })] };
  const perfil = { data: { plateUnit: unidad }, workouts: previas.map((w, i) => ({ exerciseId: id, sessionId: 'antes', date: '2026-12-20', setType: 'normal', setNumber: i + 1, weight: w, reps: 10, savedAt: i })) };
  return peso => SESION.pesoRaro(sm, 0, hoy.length, peso, perfil);
}
const DB = 'chest.incline_press_db', BARRA = 'chest.bench_press_barbell';

test('pregunta por el doble, la mitad y kilos por libras, y dice qué se anota', () => {
  const p = caso(DB, { previas: [20, 20] });
  assert.match(p(40), /Pusiste 40 kg y la vez anterior fueron 20 kg\. Aquí anotas el de una sola mancuerna/);
  assert.ok(p(10)); assert.ok(p(44)); assert.ok(p(30)); // 1,5 veces justo
  [18, 20, 21, 22, 22.5, 25, 29].forEach(x => assert.equal(p(x), null, String(x)));
});
test('no molesta: primera vez, saltos chicos, peso corporal, peso vacío y un peso que ya aceptó hoy', () => {
  assert.equal(caso(DB)(80), null);
  assert.equal(caso('shoulders.lateral_raise_db', { previas: [4] })(6), null);
  assert.ok(caso('shoulders.lateral_raise_db', { previas: [4] })(8));
  assert.equal(caso('shoulders.lateral_raise_db', { previas: [8], unidad: 'lb' })(12), null);
  assert.equal(caso('back.pull_up', { previas: [5] })(40), null);
  assert.equal(caso(DB, { previas: [20] })(0), null);
  assert.equal(caso(DB, { previas: [20], hoy: [40] })(40), null);
});
test('quien sube 20, 30 y 40 no recibe la misma pregunta en cada sesión', () => {
  assert.equal(caso(DB, { previas: [20, 30, 40] })(20), null); assert.equal(caso(DB, { previas: [20, 30, 40], hoy: [20] })(30), null);
  assert.equal(caso(DB, { previas: [40], hoy: [40, 20] })(40), null); assert.ok(caso(DB, { previas: [20, 30, 40], hoy: [40] })(80));
});
test('el top set y las demás series se comparan por separado', () => {
  const sm = { sessionId: 'hoy', exIndex: 0, exercises: [{ exerciseId: BARRA, sets: [{ setType: 'top' }, { setType: 'backoff' }] }], values: [[{ weight: '100', reps: '5', done: true, pain: '' }, { weight: '', reps: '', done: false, pain: '' }]] };
  assert.equal(SESION.pesoRaro(sm, 0, 1, 60, { data: {}, workouts: [] }), null);
});
test('con dolor hoy no pregunta por bajar de peso, y sí por subir', () => {
  const p = caso(DB, { previas: [20], hoy: [20], dolor: 3 });
  assert.equal(p(10), null); assert.ok(p(40));
});
test('en barra pregunta por menos que la barra sola, aunque sea la primera vez, y no si ya la usó así', () => {
  assert.match(caso(BARRA)(15), /tu barra sola pesa 20 kg.*barra incluida/);
  assert.equal(caso(BARRA)(20), null); assert.ok(caso('triceps.close_grip_press')(5)); assert.equal(caso('biceps.curl_ez')(8), null); // la barra Z pesa menos
  assert.equal(caso(BARRA, { previas: [15] })(15), null); // una barra más liviana de verdad
});

test('las toneladas cuentan las dos mancuernas; en barra, lo anotado', () => {
  const datos = { name: 'x', sex: 'M', age: 30, heightCm: 178, weightKg: 85, bodyFatPct: 15, activity: 'moderate', level: 'intermediate', daysPerWeek: 4, division: 'general_m', goal: 'cut' };
  const lleva = id => {
    const p = ALMACEN.crearPerfil(datos, { id: 'p', planId: 'q', ahora: '2026-12-01' });
    p.workouts = [{ exerciseId: id, sessionId: 's', date: '2026-12-02', setType: 'normal', setNumber: 1, weight: 100, reps: 10, savedAt: 1 }];
    return LOGROS.medallas(p).filter(m => m.que === 'toneladas').slice(-1)[0].llevas;
  };
  assert.equal(lleva(BARRA), 1); assert.equal(lleva(DB), 2); assert.equal(lleva('quads.lunge'), 1);
});

test('las guías de uso: tres pasos o menos y textos cortos', () => {
  assert.deepEqual(Object.keys(TUTORIAL.TUTORIALES), ['entreno', 'sesion', 'progreso', 'dolor']);
  Object.values(TUTORIAL.TUTORIALES).forEach(t => { assert.ok(t.pasos.length >= 1 && t.pasos.length <= 3); t.pasos.forEach(p => { assert.ok(p.en && p.titulo); assert.ok(p.texto.length <= 100, p.texto); }); });
  const { pasos } = TUTORIAL.TUTORIALES.sesion;
  assert.match(TUTORIAL.htmlPaso(pasos, 0), /1 de 3.*Saltar.*Siguiente/s); assert.match(TUTORIAL.htmlPaso(pasos, 2), /Entendido/); assert.doesNotMatch(TUTORIAL.htmlPaso(pasos, 2), /Saltar/);
});
test('qué guías se vieron se guarda por perfil y no sale en el export', () => {
  const p = ALMACEN.leerPerfil({ id: 'a', data: {}, guiasVistas: { sesion: true } });
  assert.ok(TUTORIAL.vista(p, 'sesion')); assert.ok(!TUTORIAL.vista(p, 'entreno'));
  assert.deepEqual(ALMACEN.leerPerfil({ id: 'a', data: {} }).guiasVistas, {});
  assert.ok(!('guiasVistas' in ENGINE.exportProfile({ id: 'a', data: {}, guiasVistas: { sesion: true } })));
});
