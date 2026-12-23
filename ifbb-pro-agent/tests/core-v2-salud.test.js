/* Tests del núcleo v2, paso 3.2b: bandera salud/funcional (B-049, DEC-035). */
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../js/core-v2/reparto.js');
const C = require('../js/core-v2/cardio.js');
const CAT = require('../js/core-v2/catalogo.js');

const base = (o) => Object.assign({ sex: 'F', level: 'intermediate', daysPerWeek: 4, division: 'bikini_w', goal: 'cut', tiempoDisponibleMin: 75 }, o);
const FUNC = ['functional.bulgarian_db', 'functional.step_up', 'functional.farmer_carry'];
const funcionales = ses => ses.ejercicios.filter(e => FUNC.includes(e.varianteId));

test('sin la bandera no entra ningún funcional y el plan es el mismo que con la bandera en falso', () => {
  const a = R.generarPlan(base()), b = R.generarPlan(base({ healthGoal: false }));
  assert.deepEqual(a, b);
  a.sesiones.forEach(s => assert.equal(funcionales(s).length, 0));
  assert.deepEqual(a.avisos.funcionalesSinLugar, []);
});

test('con la bandera, cada día de cuádriceps lleva un funcional fijo; el paseo del granjero va el último día, con 2 series', () => {
  [3, 4, 5, 6].forEach(d => {
    const p = R.generarPlan(base({ daysPerWeek: d, healthGoal: true }));
    const dias = p.sesiones.filter(s => R.SPLITS[d].some(([nombre, clave]) => nombre === s.nombre && R.TIPOS[clave].grupos.includes('quads')));
    assert.ok(dias.length >= 2, `${d} días`);
    dias.forEach(s => assert.equal(funcionales(s).length, 1, `${d} días, ${s.nombre}`));
    const ultimo = dias[dias.length - 1];
    assert.equal(funcionales(ultimo)[0].varianteId, 'functional.farmer_carry');
    assert.equal(funcionales(ultimo)[0].series, 2);
    dias.slice(0, -1).forEach(s => assert.notEqual(funcionales(s)[0].varianteId, 'functional.farmer_carry'));
  });
});

test('en 3 días de cuerpo completo rotan búlgara, step-up y paseo; búlgara y step-up cuentan como volumen y el paseo no', () => {
  const p = R.generarPlan(base({ daysPerWeek: 3, healthGoal: true }));
  assert.deepEqual(p.sesiones.map(s => funcionales(s)[0].varianteId), FUNC);
  // el fraccionado de cada sesión es la suma de lo que aporta cada ejercicio según el catálogo: la búlgara y el step-up suman, el paseo no
  p.sesiones.forEach(ses => {
    const fr = {};
    ses.ejercicios.forEach(e => { const w = R.pesosDe(CAT, e.varianteId); Object.keys(w).forEach(m => { fr[m] = (fr[m] || 0) + w[m] * e.series; }); });
    Object.keys(fr).forEach(m => assert.ok(Math.abs((ses.fraccionado[m] || 0) - fr[m]) < 0.011, `${ses.nombre} ${m}`));
  });
  assert.deepEqual(R.pesosDe(CAT, 'functional.farmer_carry'), {});
  assert.ok((R.pesosDe(CAT, 'functional.bulgarian_db').quads || 0) > 0);
  assert.ok(p.sesiones[0].ejercicios.find(e => e.varianteId === 'functional.bulgarian_db').series >= 2);
});

test('DEC-005: el día de sentadilla incluye la sentadilla trasera y la búlgara, con la búlgara después', () => {
  const p = R.generarPlan(base({ healthGoal: true }));
  const dia = p.sesiones.find(s => /sentadilla/.test(s.nombre));
  const ids = dia.ejercicios.map(e => e.varianteId);
  assert.ok(ids.includes('quads.squat_back') && ids.includes('functional.bulgarian_db'));
  assert.ok(ids.indexOf('functional.bulgarian_db') > ids.indexOf('quads.squat_back'));
});

test('los funcionales no ocupan los lugares de los prioritarios: los 3 prioritarios siguen en el plan y sin aviso', () => {
  const prior = ['quads.squat_back', 'glutes.hip_thrust', 'quads.leg_press'];
  const p = R.generarPlan(base({ healthGoal: true, prioritarios: prior }));
  const q = R.generarPlan(base({ prioritarios: prior }));
  assert.deepEqual(p.avisos.prioritariosSinLugar, q.avisos.prioritariosSinLugar);
  const ids = p.sesiones.flatMap(s => s.ejercicios.map(e => e.varianteId));
  prior.forEach(id => { if (!q.avisos.prioritariosSinLugar.includes(id)) assert.ok(ids.includes(id), id); });
  assert.ok(ids.some(id => FUNC.includes(id)));
});

test('con poco tiempo el funcional no entra y el aviso lo dice, y la sesión nunca pasa de su capacidad', () => {
  const justo = R.generarPlan(base({ healthGoal: true, tiempoDisponibleMin: 10 }));
  assert.ok(justo.avisos.funcionalesSinLugar.length > 0);
  justo.avisos.funcionalesSinLugar.forEach(a => { assert.ok(FUNC.includes(a.varianteId)); assert.match(a.motivo, /tiempo|tope/); });
  justo.sesiones.forEach(s => assert.ok(s.minutos <= s.capacidadMin + 1e-9));
});

test('los funcionales respetan las lesiones: con cadera, rodilla o tobillo no entra la búlgara con mancuernas; el step-up y el paseo siguen', () => {
  const ids = z => R.generarPlan(base({ healthGoal: true, injuryZones: z })).sesiones.flatMap(s => s.ejercicios.map(e => e.varianteId));
  assert.ok(ids([]).includes('functional.bulgarian_db'));
  ['hip', 'knee', 'ankle'].forEach(z => {
    const x = ids([z]);
    assert.ok(!x.includes('functional.bulgarian_db'), z);
    assert.ok(x.includes('functional.step_up') || x.includes('functional.farmer_carry'), z);
  });
});

test('con tobillo lesionado en 3 días de cuerpo completo no hay búlgara y el paseo del granjero sigue', () => {
  const x = R.generarPlan(base({ daysPerWeek: 3, healthGoal: true, injuryZones: ['ankle'] })).sesiones.flatMap(s => s.ejercicios.map(e => e.varianteId));
  assert.ok(x.includes('functional.farmer_carry') && !x.includes('functional.bulgarian_db'));
});

/* ---------- Cardio ---------- */

const APTO = { screening: { regularExercise: true } };

test('DEC-050: la meta de cardio es la misma en toda fase, nivel y bandera: 150 min por semana en 3 sesiones o más', () => {
  ['cut', 'maintain', 'bulk'].forEach(goal => ['novice', 'intermediate', 'advanced'].forEach(level => [false, true].forEach(healthGoal => {
    const n = C.prescribirCardio(base({ goal, level, healthGoal, health: APTO }));
    assert.deepEqual([n.minutosSemana, n.sesiones, n.minutos], [150, 3, 50], `${goal}/${level}/${healthGoal}`);
    assert.deepEqual(n.fuentes, ['WHO_PA', 'NSCA_5', 'SCHUMANN_2022']);
  })));
});

test('DEC-050: la intensidad sube a 72-82 % solo con ejercicio regular y sin condición, diabetes ni síntomas; en lo demás se queda en 60-70 % con el aviso de consultar', () => {
  const c = health => C.prescribirCardio(base({ health }));
  const apto = c(APTO);
  assert.match(apto.tipo, /72-82 %/); assert.equal(apto.aviso, null);
  assert.match(apto.tipo, /conversar/, 'manda el ritmo de conversación');
  const con = extra => ({ screening: Object.assign({ regularExercise: true }, extra) });
  [con({ cvMetabolicRenal: true }), con({ symptoms: true }), { screening: { regularExercise: true }, diabetes: { type: 'type2' } }, { screening: { regularExercise: true }, diabetes: { type: 'none', medication: true } }].forEach(h => {
    const x = c(h);
    assert.match(x.tipo, /60-70 %/, JSON.stringify(h)); assert.match(x.aviso, /consulta a un médico antes de subir/, JSON.stringify(h));
  });
  // Sin tamizaje respondido no se supone que la persona está apta.
  [undefined, {}, { screening: {} }, { screening: { regularExercise: false } }].forEach(h => {
    const x = c(h);
    assert.match(x.tipo, /60-70 %/, JSON.stringify(h)); assert.match(x.aviso, /presión alta/, JSON.stringify(h));
  });
  assert.equal(c({ screening: { regularExercise: true }, diabetes: { type: 'none' } }).aviso, null);
});

test('DEC-050: el texto no repite las dos frases sin respaldo y separa la fuerza explosiva del músculo', () => {
  const t = C.prescribirCardio(base()).regla;
  assert.doesNotMatch(t, /capacidad aeróbica|No interfiere/);
  assert.match(t, /fuerza explosiva/); assert.match(t, /al menos 3 horas/);
});
