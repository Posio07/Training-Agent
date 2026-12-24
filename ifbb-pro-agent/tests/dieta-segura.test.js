/* Límites de seguridad de la dieta (DEC-061): menores de edad, piso de 1200 kcal y condiciones con las que la app no arma dieta. */
const test = require('node:test');
const assert = require('node:assert/strict');
const A = require('../js/ajusteDieta.js');
const E = require('../js/engine.js');
const K = require('../js/knowledge.js');

const HOY = '2026-12-23';
const ADULTO = { name: 'X', sex: 'M', age: 30, heightCm: 175, weightKg: 80, bodyFatPct: 22, activity: 'moderate', level: 'novice', division: 'general_m', goal: 'cut' };
const plan = (datos, ajuste) => E.buildPlan(Object.assign({}, ADULTO, datos), HOY, ajuste);
const MENOR = { age: 16, heightCm: 172, weightKg: 70, targetBf: 8, targetDate: '2027-03-01' };

test('a un menor no se le quitan calorías, ni con un ajuste guardado, y a los 18 sí aplica el plan de adulto', () => {
  [14, 16, 17].forEach(age => ['cut', 'maintain', 'bulk'].forEach(goal => [0, -300].forEach(ajuste => {
    const n = plan(Object.assign({}, MENOR, { age, goal }), ajuste).nutrition;
    assert.ok(n.calories >= n.tdee, `${age} ${goal} ${ajuste}: ${n.calories} < ${n.tdee}`);
  })));
  assert.ok(plan(Object.assign({}, MENOR, { age: 18 })).nutrition.delta < 0);
});

test('un menor no recibe % de grasa, metas ni ritmo, aunque los escriba, y el gasto no depende de esa grasa', () => {
  const con = plan(MENOR), sin = plan(Object.assign({}, MENOR, { bodyFatPct: 0 })), cinta = plan(Object.assign({}, MENOR, { bodyFatPct: 0, neckCm: 36, waistCm: 80 }));
  [con, sin, cinta].forEach(p => {
    assert.equal(p.targets, null);
    ['bodyFat', 'lbm', 'fatMass', 'bmrKatch', 'ffmi', 'ffmiNormalized'].forEach(k => assert.equal(p.metrics[k], null, k));
    assert.equal(p.metrics.bmrMethod, 'MIFFLIN'); assert.equal(p.nutrition.calories, con.nutrition.calories);
    assert.ok(!p.warnings.some(w => /% de grasa/.test(w.text)), 'no se le pide medirse la grasa');
    assert.ok(p.warnings.some(w => w.level === 'danger' && /Menor de 18/.test(w.text)));
    assert.doesNotMatch(JSON.stringify(p.nutrition), /NaN|Pésate|calorías de mantenimiento y más/);
    p.sourcesUsed.forEach(id => assert.ok(K.SOURCES[id], id));
  });
  assert.ok(con.sourcesUsed.includes('IOC_REDS'));
});

test('nadie baja de 1200 kcal, con cualquier objetivo, nivel, actividad o ajuste', () => {
  const chica = { sex: 'F', division: 'general_w', heightCm: 150, bodyFatPct: 30 };
  let enPiso = 0;
  [36, 42, 50, 58].forEach(weightKg => ['cut', 'maintain', 'bulk'].forEach(goal => ['novice', 'advanced'].forEach(level => ['sedentary', 'moderate'].forEach(activity => [0, -400].forEach(ajuste => {
    const p = plan(Object.assign({}, chica, { weightKg, goal, level, activity }), ajuste), n = p.nutrition;
    assert.ok(n.calories >= E.PISO_KCAL && n.calories >= Math.floor(p.metrics.bmr), `${weightKg} ${goal} ${activity}: ${n.calories}`);
    if (n.calories === E.PISO_KCAL) enPiso++;
  })))));
  assert.ok(enPiso > 0, 'el barrido llega al piso');
  const n = plan(Object.assign({}, chica, { weightKg: 50, activity: 'sedentary' })).nutrition;
  assert.equal(n.calories, 1200); assert.ok(n.warnings.some(w => /1200 kcal/.test(w.text))); assert.ok(n.sources.includes('ISSN_2026'));
  // Con un gasto en reposo por encima de 1200, manda el gasto en reposo, como antes.
  const grande = plan({ activity: 'sedentary', weightKg: 110, bodyFatPct: 38 });
  assert.equal(grande.nutrition.calories, Math.round(grande.metrics.bmr)); assert.ok(grande.nutrition.warnings.some(w => /gasto en reposo/.test(w.text)));
});

test('el consejo para los días de descanso no lleva por debajo del piso, y si el piso se come el déficit no se promete ritmo ni fecha', () => {
  let con = 0, sin = 0;
  [40, 50, 60, 80, 110].forEach(weightKg => ['sedentary', 'moderate', 'veryhigh'].forEach(activity => ['novice', 'advanced'].forEach(level => {
    const p = plan({ sex: 'F', division: 'general_w', heightCm: 155, bodyFatPct: 32, weightKg, activity, level }), n = p.nutrition;
    const sugiere = n.timing.some(t => /20-30 %/.test(t)); sugiere ? con++ : sin++;
    if (sugiere) assert.ok(n.calories - 0.3 * n.carbs * 4 >= Math.max(1200, p.metrics.bmr) - 2, `${weightKg} ${activity}`);
    assert.equal(p.targets.sinDeficit, n.delta >= 0);
  })));
  assert.ok(con > 0 && sin > 0, `${con} ${sin}`);
  assert.equal(plan({ sex: 'F', division: 'general_w', heightCm: 145, bodyFatPct: 35, weightKg: 40, activity: 'sedentary' }).targets.sinDeficit, true);
});

test('la propuesta de comer menos se detiene en 1200 kcal', () => {
  const fecha = i => new Date(Date.parse(HOY) - i * 86400000).toISOString().slice(0, 10);
  const datos = E.normalizeProfile(Object.assign({}, ADULTO, { sex: 'F', division: 'general_w', heightCm: 150, weightKg: 52, bodyFatPct: 30, activity: 'light', goal: 'maintain' }));
  const p = { id: 'p', createdAt: '2026-01-01', data: datos, log: Array.from({ length: 21 }, (_, i) => ({ date: fecha(i), weightKg: 52 - 0.6 * i / 7 })) };
  let r, vueltas = 0;
  while ((r = A.proponer(p, HOY)).tipo === 'propuesta' && vueltas++ < 30) { assert.ok(r.a >= 1200, String(r.a)); A.aplicar(p, r, HOY); p.ajusteDieta.desde = '2026-01-01'; }
  assert.equal(r.tipo, 'tope'); assert.ok(vueltas > 0); assert.equal(r.de, 1200);
});

const CONDICIONES = {
  diabetes: { diabetesType: 'type1' }, 'diabetes tipo 2 sin fármacos': { diabetesType: 'type2' }, 'solo el fármaco': { healthDiabetesMed: 'on' },
  renal: { healthRenal: 'on' }, embarazo: { sex: 'F', division: 'general_w', healthPregnancy: 'on' }, 'trastorno alimentario': { healthEatingDisorder: 'on' },
};
test('con diabetes, enfermedad renal, embarazo o trastorno alimentario no hay dieta, metas ni suplementos, y la autorización médica no lo desbloquea', () => {
  Object.keys(CONDICIONES).forEach(c => ['cut', 'maintain', 'bulk'].forEach(goal => {
    const p = plan(Object.assign({ goal, healthMedicalClearance: 'on', healthRegularExercise: 'on' }, CONDICIONES[c]));
    assert.equal(p.nutrition, null, c); assert.equal(p.targets, null, c); assert.deepEqual(p.supplements, [], c);
    assert.ok(p.health.dietBlock.texto.includes('profesional'), c); assert.ok(p.health.anyCondition && p.health.disclaimer, c);
    assert.equal(p.health.blocked, false, `${c}: el entrenamiento sigue con sus propias reglas`);
  }));
  // Sin ninguna, y con una condición del corazón sola, la dieta sigue.
  [{}, { healthCvMetabolicRenal: 'on', healthRegularExercise: 'on' }].forEach(d => { const p = plan(d); assert.ok(p.nutrition && p.targets); assert.equal(p.health.dietBlock, null); });
  assert.ok(plan({ healthCvMetabolicRenal: 'on', healthRegularExercise: 'on' }).nutrition.warnings.some(w => /Si es diabetes o de los riñones/.test(w.text)), 'pide precisar cuál es');
  assert.equal(plan({ healthPregnancy: 'on' }).health.dietBlock, null, 'la casilla de embarazo no vale si el perfil es de un hombre');
});

test('la enfermedad renal cuenta para el tamizaje del ejercicio; embarazo y trastorno alimentario derivan antes de entrenar', () => {
  assert.equal(plan({ healthRenal: 'on' }).health.blocked, true, 'sin ejercicio regular hace falta autorización (DEC-009)');
  assert.equal(plan({ healthRenal: 'on' }).input.health.screening.cvMetabolicRenal, false, 'no marca por su cuenta la casilla general');
  assert.equal(require('../js/core-v2/cardio.js').prescribirCardio(plan({ healthRenal: 'on', healthRegularExercise: 'on' }).input).salud, 'condicion');
  ['embarazo', 'trastorno alimentario'].forEach(c => assert.ok(plan(CONDICIONES[c]).health.warnings.some(w => /entrenamiento no está adaptado/.test(w.text)), c));
});

test('sin dieta, el ajuste por pesajes no propone nada; al cambiar de condición la cuenta empieza de nuevo', () => {
  const sano = E.normalizeProfile(ADULTO), renal = E.normalizeProfile(Object.assign({}, ADULTO, { healthRenal: 'on' }));
  const p = { id: 'p', createdAt: '2026-01-01', data: renal, log: [], ajusteDieta: { kcal: -100, desde: '2026-10-01' } };
  assert.equal(A.proponer(p, HOY).tipo, 'sin-dieta');
  A.alCambiarDatos(p, sano, HOY); assert.equal(p.ajusteDieta.desde, HOY);
  p.ajusteDieta.desde = '2026-10-01'; p.data = sano; A.alCambiarDatos(p, renal, HOY); assert.equal(p.ajusteDieta.desde, HOY);
});

test('las respuestas nuevas no salen en el export ni entran por un archivo (DEC-009)', () => {
  const datos = E.normalizeProfile(Object.assign({}, ADULTO, { sex: 'F', division: 'general_w', healthRenal: 'on', healthPregnancy: 'on', healthEatingDisorder: 'on' }));
  assert.deepEqual(datos.health.diet, { renal: true, pregnancy: true, eatingDisorder: true });
  assert.deepEqual(E.normalizeProfile(datos).health, datos.health, 'normalizar dos veces no las pierde');
  assert.doesNotMatch(JSON.stringify(E.exportProfile({ id: 'p', data: datos })), /renal|pregnan|eatingDisorder/i);
  const plano = Object.assign({}, ADULTO, { sex: 'F', division: 'general_w', healthRenal: 'on', healthPregnancy: 'on', healthEatingDisorder: 'on' });
  [datos, plano].forEach(data => {
    const r = E.prepareImportedProfile({ data }, HOY, 'n');
    assert.equal(r.droppedHealth, true); assert.deepEqual(r.data.health.diet, { renal: false, pregnancy: false, eatingDisorder: false });
  });
  ['healthRenal', 'healthPregnancy', 'healthEatingDisorder'].forEach(k => assert.equal(E.prepareImportedProfile({ data: Object.assign({}, ADULTO, { sex: 'F', [k]: 'on' }) }, HOY, 'n').droppedHealth, true, k));
});
