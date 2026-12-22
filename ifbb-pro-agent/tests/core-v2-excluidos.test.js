/* DEC-046 (B-072): un plan guardado anterior a una exclusión por lesión. Al entrenar se cambia solo ese ejercicio, el plan guardado no se toca,
 * la app pregunta si regenerar y, al declarar una lesión, avisa qué cambió. El recorrido en el navegador está en tests/e2e-excluidos.js. */
const test = require('node:test');
const assert = require('node:assert/strict');
const PLAN = require('../js/core-v2/plan.js');
const ALMACEN = require('../js/core-v2/almacen.js');
const SESION = require('../js/core-v2/sesion.js');
const PANTALLA = require('../js/core-v2/pantallas/sesion.js');
const ENTRENO = require('../js/core-v2/pantallas/entreno.js');
const CATALOGO = require('../js/core-v2/catalogo.js');
const DOLOR = require('../js/core-v2/dolor.js');
const SS = require('../js/sessionStore.js');

const datos = { sex: 'M', age: 30, level: 'intermediate', daysPerWeek: 4, division: 'general_m', goal: 'cut', tiempoDisponibleMin: 75 };
const conLesion = zona => Object.assign({}, datos, { injuryZones: [zona] });
// El plan de antes de la regla: los ejercicios de un perfil sin lesión, con la firma de uno que la tiene (así no se regenera solo).
const planViejo = zona => Object.assign(PLAN.crearPlan(conLesion(zona), { id: 'v', ahora: '2026-12-01' }), { plan: PLAN.crearPlan(datos, { id: 'x' }).plan, versionMotor: 'core-v2.7' });
const perfil = (zona, o) => Object.assign({ id: 'p1', data: conLesion(zona), planGuardado: planViejo(zona), workouts: [], painFlags: {} }, o);
const dia = (p, id) => p.planGuardado.plan.sesiones.findIndex(s => s.ejercicios.some(e => e.varianteId === id));
const BANCA = 'chest.bench_press_barbell', INCLINADO = 'chest.incline_press_db';

test('la sesión cambia solo el ejercicio excluido, sin top set, con las mismas series y sin tocar el plan guardado', () => {
  const p = perfil('shoulder'), i = dia(p, BANCA), antes = JSON.stringify(p.planGuardado);
  const original = p.planGuardado.plan.sesiones[i].ejercicios;
  const j = original.findIndex(e => e.varianteId === BANCA);
  assert.ok(original[j].topSet, 'el plan viejo traía top set');
  const r = PANTALLA.prepararSesion(p, i, { hoy: '2026-12-22' });
  assert.equal(r.ejercicios[j].exerciseId, INCLINADO);
  assert.equal(r.ejercicios[j].reemplazaA, original[j].nombre);
  assert.deepEqual(r.ejercicios[j].sets.map(s => s.setType), Array(original[j].series).fill('normal'));
  assert.deepEqual(r.ejercicios.filter((e, k) => k !== j).map(e => e.exerciseId), original.filter((e, k) => k !== j).map(e => e.varianteId));
  assert.equal(SESION.sustituirExcluidos(p.planGuardado.plan.sesiones[i], p.data, []).planSesion.ejercicios[j].topSet, null, 'la variante que entra nunca hereda el top set, aunque fuera elegible');
  assert.equal(JSON.stringify(p.planGuardado), antes);
});

test('sin otra variante del mismo patrón el ejercicio se omite y se avisa; sin lesión no cambia nada', () => {
  const p = perfil('lower_back'), i = dia(p, 'quads.squat_back');
  const r = PANTALLA.prepararSesion(p, i, { hoy: '2026-12-22' });
  assert.ok(!r.ejercicios.some(e => e.pattern === 'sentadilla'));
  assert.ok(r.avisos.some(a => a.regla === 'lesion' && /Sentadilla/.test(a.texto)));
  const s = planViejo('lower_back').plan.sesiones[i];
  assert.equal(SESION.sustituirExcluidos(s, datos, []).planSesion, s);
});

test('nunca repite una variante de la sesión y prefiere la última usada', () => {
  const s = { ejercicios: [{ varianteId: 'back.row_barbell', patron: 'tiron_horizontal', nombre: 'a' }, { varianteId: 'back.row_chest_supported_machine', patron: 'tiron_horizontal', nombre: 'b' }] };
  const d = conLesion('lower_back');
  const libre = SESION.sustituirExcluidos(s, d, []).planSesion.ejercicios[0].varianteId;
  assert.notEqual(libre, 'back.row_chest_supported_machine');
  const usada = SESION.sustituirExcluidos(s, d, [{ exerciseId: 'back.row_machine', date: '2026-12-01' }]).planSesion.ejercicios[0].varianteId;
  assert.equal(usada, 'back.row_machine');
});

// Una sesión en curso empezada con el plan viejo y el perfil todavía sin la regla.
function enCurso(zona, id) {
  const p = perfil(zona), i = dia(p, id);
  const prep = PANTALLA.prepararSesion(Object.assign({}, p, { data: datos }), i, { hoy: '2026-12-22' });
  const rec = SS.newSession({ profileId: 'p1', sessionId: 's', dayIndex: i, dayName: 'd', exercises: prep.ejercicios, now: 1 });
  rec.planSesion = JSON.parse(JSON.stringify(prep.planSesion)); rec.elecciones = {};
  return { p, rec, j: rec.exercises.findIndex(e => e.exerciseId === id) };
}

test('sesión en curso: sin series se cambia; con series registradas queda y se avisa; sin variante queda sin series', () => {
  const a = enCurso('shoulder', BANCA);
  PANTALLA.corregirSesionEnCurso(a.rec, a.p);
  assert.equal(a.rec.exercises[a.j].exerciseId, INCLINADO);
  assert.equal(a.rec.planSesion.ejercicios[a.j].varianteId, INCLINADO);
  assert.ok(SS.isValid(a.rec));
  const b = enCurso('shoulder', BANCA);
  SS.markDone(b.rec, b.j, 0, { weight: 60, reps: 5 }, 2);
  PANTALLA.corregirSesionEnCurso(b.rec, b.p);
  assert.equal(b.rec.exercises[b.j].exerciseId, BANCA);
  assert.match(b.rec.exercises[b.j].avisoLesion, /Ya registraste series/);
  const c = enCurso('lower_back', 'quads.squat_back');
  PANTALLA.corregirSesionEnCurso(c.rec, c.p);
  assert.equal(c.rec.exercises[c.j].sets.length, 0);
  // Cambiar de variante otro ejercicio después de omitir uno: cada ejercicio sigue en su lugar.
  const otra = PANTALLA.prepararSesion(c.p, c.rec.dayIndex, { sesion: c.rec.sesionBase || c.rec.planSesion, hoy: '2026-12-22' });
  assert.deepEqual(otra.ejercicios.map(e => e.pattern), c.rec.exercises.map(e => e.pattern));
  assert.ok(SS.isValid(c.rec));
});

test('sesión en curso: el sustituto recuerda a quién reemplaza y lleva el consejo profesional; el omitido no muestra nada para registrar', () => {
  let banderas = DOLOR.registrarDolor({}, { zona: 'hombro', dolor: 8 }, 's1', '2026-12-10');
  banderas = DOLOR.registrarDolor(banderas, { zona: 'hombro', dolor: 8 }, 's2', '2026-12-15');
  const a = enCurso('shoulder', BANCA);
  a.p.painFlags = banderas;
  PANTALLA.corregirSesionEnCurso(a.rec, a.p, '2026-12-22');
  const nombre = CATALOGO.variantePorId(BANCA).nombre;
  assert.equal(a.rec.sesionBase ? a.rec.sesionBase.ejercicios[a.j].reemplazaA : a.rec.planSesion.ejercicios[a.j].reemplazaA, nombre);
  assert.equal(a.rec.exercises[a.j].painAdvice.sesiones, 2);
  const c = enCurso('lower_back', 'quads.squat_back');
  PANTALLA.corregirSesionEnCurso(c.rec, c.p, '2026-12-22');
  c.rec.exIndex = c.j;
  const html = PANTALLA.htmlEjercicioSesion(c.rec, c.p, null, [], null);
  assert.match(html, /no se hace hoy/);
  assert.doesNotMatch(html, /sm-zona|platebar|sm-set/);
});

test('Entreno pregunta si regenerar; con "Ahora no" queda solo el aviso de versión', () => {
  const p = perfil('shoulder');
  const html = () => ENTRENO.htmlEntreno({ datos: p.data, guardado: p.planGuardado, workouts: [] });
  assert.match(html(), /¿Quieres regenerar tu plan\?/);
  assert.match(html(), /Al entrenar se cambia por Press inclinado con mancuernas/);
  assert.doesNotMatch(html(), /Hay una versión nueva/);
  p.planGuardado.ahoraNo = PLAN.VERSION_MOTOR;
  assert.doesNotMatch(html(), /data-ahora-no/);
  assert.match(html(), /Hay una versión nueva/);
  p.planGuardado.ahoraNo = 'core-v2.7';
  assert.match(html(), /data-ahora-no/, 'una versión posterior vuelve a preguntar');
});

test('al declarar una lesión el plan se regenera y guarda qué salió y qué entró; sin lesión nueva, nada', () => {
  const p = { data: datos, planGuardado: PLAN.crearPlan(datos, { id: 'a' }) };
  const nombre = CATALOGO.variantePorId(BANCA).nombre;
  ALMACEN.actualizarDatos(p, conLesion('shoulder'), { planId: 'b', ahora: '2026-12-22' });
  assert.deepEqual(p.planGuardado.cambioPorLesion.zonas, ['shoulder']);
  assert.ok(p.planGuardado.cambioPorLesion.salen.includes(nombre));
  assert.match(ENTRENO.htmlEntreno({ datos: p.data, guardado: p.planGuardado }), /Tu plan cambió por tu lesión de hombro/);
  ALMACEN.actualizarDatos(p, Object.assign(conLesion('shoulder'), { daysPerWeek: 3 }), { planId: 'c', ahora: '2026-12-22' });
  assert.equal(p.planGuardado.cambioPorLesion, undefined);
});
