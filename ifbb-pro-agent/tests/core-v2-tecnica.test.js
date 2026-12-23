/* DEC-047: indicación de técnica al entrenar con lesión de hombro. No cambia planes; sale en la pantalla de sesión según la variante puesta. */
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../js/core-v2/registro.js');
const SESION = require('../js/core-v2/sesion.js');
const PLAN = require('../js/core-v2/plan.js');
const PANTALLA = require('../js/core-v2/pantallas/sesion.js');
const SS = require('../js/sessionStore.js');

const datos = { sex: 'M', age: 30, level: 'intermediate', daysPerWeek: 4, division: 'general_m', goal: 'cut', tiempoDisponibleMin: 75 };
const hombro = Object.assign({}, datos, { injuryZones: ['shoulder'] });
const APERTURAS = 'Mantén los codos un poco por delante de los hombros y por debajo de su altura.';
const INCLINADO = 'No bajes los codos por detrás del cuerpo ni los abras en línea con los hombros.';

test('las dos indicaciones, solo en su variante y solo con lesión de hombro', () => {
  assert.equal(SESION.indicacionTecnica('chest.fly_cable', hombro), APERTURAS);
  assert.equal(SESION.indicacionTecnica('chest.fly_pecdeck', hombro), APERTURAS);
  assert.equal(SESION.indicacionTecnica('chest.incline_press_db', hombro), INCLINADO);
  assert.equal(SESION.indicacionTecnica('chest.bench_press_barbell', hombro), null);
  ['chest.fly_cable', 'chest.incline_press_db'].forEach(id => {
    assert.equal(SESION.indicacionTecnica(id, datos), null);
    assert.equal(SESION.indicacionTecnica(id, Object.assign({}, datos, { injuryZones: ['knee'] })), null);
  });
  // La forma real del perfil (tamizaje) también cuenta.
  assert.equal(SESION.indicacionTecnica('chest.fly_cable', Object.assign({}, datos, { health: { injuries: [{ zone: 'shoulder' }] } })), APERTURAS);
});

test('son E4, sin frase sobre el dolor, y la nota dice que no está probado', () => {
  ['TECNICA_HOMBRO_APERTURAS', 'TECNICA_HOMBRO_PRESS_INCLINADO'].forEach(id => {
    const r = R.regla(id);
    assert.equal(r.nivel, 'E4');
    assert.match(r.fuente, /Durall/);
    assert.match(r.nota, /No está probado/);
    assert.doesNotMatch(r.valor.texto, /dol|lesi|para\b|consulta/i);
  });
});

test('la pantalla de sesión la muestra también cuando el ejercicio entró como sustituto (DEC-046)', () => {
  const viejo = Object.assign(PLAN.crearPlan(hombro, { id: 'v' }), { plan: PLAN.crearPlan(datos, { id: 'x' }).plan, versionMotor: 'core-v2.7' });
  const p = { id: 'p', data: hombro, planGuardado: viejo, workouts: [], painFlags: {} };
  const dia = viejo.plan.sesiones.findIndex(s => s.ejercicios.some(e => e.varianteId === 'chest.bench_press_barbell'));
  const r = PANTALLA.prepararSesion(p, dia, { hoy: '2026-12-23' });
  const i = r.ejercicios.findIndex(e => e.reemplazaA);
  const sm = SS.newSession({ profileId: 'p', sessionId: 's', dayIndex: dia, dayName: 'd', exercises: r.ejercicios, now: 1 });
  sm.exIndex = i;
  assert.match(PANTALLA.htmlEjercicioSesion(sm, p, null, [], null), new RegExp(INCLINADO + ' <span class="ev-tag">E4 · heurística</span>'));
  assert.doesNotMatch(PANTALLA.htmlEjercicioSesion(sm, Object.assign({}, p, { data: datos }), null, [], null), /sm-tecnica/);
});
