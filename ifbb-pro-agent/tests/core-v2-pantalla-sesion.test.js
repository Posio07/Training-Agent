/* Tests de la pantalla de sesión del núcleo v2, paso 3.7: la preparación de la sesión y el HTML como funciones puras. El recorrido en el
 * navegador está en tests/e2e-sesion.js. */
const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../js/core-v2/pantallas/sesion.js');
const PLAN = require('../js/core-v2/plan.js');
const DOLOR = require('../js/core-v2/dolor.js');
const SS = require('../js/sessionStore.js');

const datos = { sex: 'F', level: 'intermediate', daysPerWeek: 4, division: 'bikini_w', goal: 'cut', tiempoDisponibleMin: 90 };
const perfil = (o) => Object.assign({ id: 'p1', data: datos, planGuardado: PLAN.crearPlan(datos, { id: 'a', ahora: '2026-11-09' }), workouts: [], painFlags: {} }, o);
const hoy = '2026-11-09';
const DIA_SENTADILLA = 1;
const CIERRE = require('../js/core-v2/cierre.js');
const resumen = (sm, p) => S.htmlResumen(sm, p, 60000, CIERRE.evaluar(sm, {}), CIERRE.semana([], ['Día 1', 'Día 2'], hoy));

test('la sesión sale del plan guardado con el id de la variante en cada ejercicio y la zona de dolor por defecto', () => {
  const r = S.prepararSesion(perfil(), DIA_SENTADILLA, { hoy });
  assert.equal(r.ejercicios[0].exerciseId, 'quads.squat_back');
  const tipos = r.ejercicios[0].sets.map(x => x.setType);
  assert.equal(tipos[0], 'top'); assert.ok(tipos.length >= 3 && tipos.slice(1).every(t => t === 'backoff'), tipos.join());
  assert.equal(r.ejercicios[0].zonaDolor, null, 'no se supone una zona de dolor');
  r.ejercicios.forEach(e => assert.ok(e.muscleLabel && e.sets.length > 0));
});

test('por defecto entra la última variante que usó el usuario, si sigue habilitada, en lugar de la planificada', () => {
  // Un día con un solo curl femoral: el día de pierna puede llevar los dos por el traspaso del tope (DEC-031) y entonces la otra variante ya está en la sesión.
  const CURLS = ['hamstrings.leg_curl_seated', 'hamstrings.leg_curl_lying'];
  const dia = [0, 1, 2, 3].find(i => S.prepararSesion(perfil(), i, { hoy }).ejercicios.filter(e => CURLS.includes(e.exerciseId)).length === 1);
  assert.notEqual(dia, undefined, 'algún día lleva un solo curl femoral');
  const plan = S.prepararSesion(perfil(), dia, { hoy });
  const planificada = plan.ejercicios.find(e => CURLS.includes(e.exerciseId));
  const otra = CURLS.find(id => id !== planificada.exerciseId);
  const filas = [{ exerciseId: otra, date: '2026-11-01', savedAt: 1, sessionId: 's0', setType: 'normal', weight: 40, reps: 10, setNumber: 1 }];
  const r = S.prepararSesion(perfil({ workouts: filas }), dia, { hoy });
  assert.ok(r.ejercicios.some(e => e.exerciseId === otra) && !r.ejercicios.some(e => e.exerciseId === planificada.exerciseId));
  assert.equal(r.ejercicios.find(e => e.exerciseId === otra).cambiadaDe, planificada.name);
  assert.equal(r.elecciones[r.ejercicios.findIndex(e => e.exerciseId === otra)], otra);
});

test('"hoy tengo X min": menos ejercicios, dentro del tiempo, y no toca el plan guardado', () => {
  const p = perfil(), antes = JSON.stringify(p.planGuardado);
  const larga = S.prepararSesion(p, DIA_SENTADILLA, { hoy }), corta = S.prepararSesion(p, DIA_SENTADILLA, { hoy, minutos: 20 });
  assert.ok(corta.ejercicios.length < larga.ejercicios.length);
  assert.ok(corta.planSesion.minutos <= 20 + 1e-9 && corta.planSesion.rutinaCorta);
  assert.equal(JSON.stringify(p.planGuardado), antes);
  assert.throws(() => S.prepararSesion(p, 9, { hoy }), /inexistente/);
});

test('A6: con la zona lumbar marcada, la sentadilla trasera pierde el top set y trae variantes más suaves; el aviso de profesional con 2 sesiones', () => {
  let b = DOLOR.registrarDolor({}, { zona: 'lumbar', dolor: 8 }, 's1', '2026-11-01');
  const r = S.prepararSesion(perfil({ painFlags: b }), DIA_SENTADILLA, { hoy });
  const e = r.ejercicios[0];
  assert.ok(e.sets.every(x => x.setType !== 'top'));
  assert.equal(e.restriccion.zona, 'lumbar'); assert.match(e.restriccion.texto, /zona lumbar/);
  const enSesion = r.ejercicios.map(x => x.exerciseId);
  assert.deepEqual(e.restriccion.sustituciones.map(x => x.varianteId), ['quads.squat_hack'], 'propone la variante más suave');
  e.restriccion.sustituciones.forEach(x => assert.ok(!enSesion.includes(x.varianteId), 'y no una que ya esté en la sesión'));
  assert.equal(e.painAdvice, null);
  b = DOLOR.registrarDolor(b, { zona: 'lumbar', dolor: 7 }, 's2', '2026-11-05');
  assert.equal(S.prepararSesion(perfil({ painFlags: b }), DIA_SENTADILLA, { hoy }).ejercicios[0].painAdvice.sesiones, 2);
  // sin marca, con top set
  assert.ok(S.prepararSesion(perfil(), DIA_SENTADILLA, { hoy }).ejercicios[0].sets.some(x => x.setType === 'top'));
});

test('A5: un back-off que pesa lo mismo o más que el top set ya registrado pasa a serie de trabajo; sin top registrado no hay con qué comparar', () => {
  const ex = { sets: [{ setType: 'top', setNumber: 1 }, { setType: 'backoff', setNumber: 1 }, { setType: 'backoff', setNumber: 2 }] };
  const vals = [{ done: true, weight: '100' }, { done: false }, { done: false }];
  assert.equal(S.tipoDeSerie(ex, vals, 1, 100).tipo, 'normal');
  assert.match(S.tipoDeSerie(ex, vals, 1, 100).aviso, /menos peso que el top set/);
  assert.equal(S.tipoDeSerie(ex, vals, 2, 97.5).tipo, 'backoff');
  assert.equal(S.tipoDeSerie(ex, [{ done: false, weight: '' }, { done: false }, { done: false }], 1, 200).tipo, 'backoff');
  assert.equal(S.tipoDeSerie({ sets: [{ setType: 'normal', setNumber: 1 }] }, [{ done: false }], 0, 50).tipo, 'normal');
});

test('el HTML de una serie escapa los valores y la barra cargada reparte los discos', () => {
  const mala = '"><img src=x onerror=alert(1)>';
  const sm = { exIndex: 0, exercises: [{ name: mala, exerciseId: 'quads.squat_back', sets: [{ setType: 'normal', setNumber: 1, repsLabel: '8-12' }, { setType: 'normal', setNumber: 2, repsLabel: '8-12' }] }], values: [[{ weight: mala, reps: mala, done: true }, { weight: mala, reps: mala, done: false }]] };
  const h = S.htmlEjercicioSesion(sm, perfil(), null);
  assert.ok(!h.includes('<img src=x') && h.includes('&lt;img'));
  assert.match(h, /data-sm-weight="1"/); assert.match(h, /data-sm-edit="0"/, 'la serie hecha se toca para corregirla');
  assert.deepEqual(S.platesForWeight(100, 20, [25, 20, 15, 10, 5, 2.5, 1.25]).plates, [25, 15]);
  assert.equal(S.parseRestSeconds('2,5 min'), 150); assert.equal(S.parseRestSeconds('90 s'), 90);
});

test('el resumen compara el top set con el de la última vez de la misma variante', () => {
  const p = perfil();
  const prep = S.prepararSesion(p, DIA_SENTADILLA, { hoy });
  const sm = SS.newSession({ profileId: 'p1', sessionId: 'nueva', dayIndex: 1, dayName: 'Día 2', short: false, exercises: prep.ejercicios, now: 0 });
  sm.values[0][0] = { weight: '110', reps: '5', done: true };
  p.workouts = [{ exerciseId: 'quads.squat_back', setType: 'top', weight: 100, reps: 5, sessionId: 'vieja', date: '2026-11-01', savedAt: 1, setNumber: 1 }];
  const h = resumen(sm, p);
  assert.match(h, /Top sets del día/); assert.match(h, /cmp-up/); assert.match(h, /1 de \d+/);
});

test('los descansos de la sesión se leen con los segundos del registro (también los decimales: 2,5 min = 150 s)', () => {
  const R = require('../js/core-v2/registro.js');
  const r = S.prepararSesion(perfil(), DIA_SENTADILLA, { hoy });
  const esperado = { top: R.valor('DESCANSO_TOP_SET_S'), backoff: R.valor('DESCANSO_MULTIARTICULAR_S') };
  const e = r.ejercicios[0];
  assert.equal(S.parseRestSeconds(e.sets[0].restLabel), esperado.top);
  assert.equal(S.parseRestSeconds(e.sets[1].restLabel), esperado.backoff);
  r.ejercicios.slice(1).forEach(x => assert.equal(S.parseRestSeconds(x.sets[0].restLabel), R.valor(x.type === 'compound' ? 'DESCANSO_MULTIARTICULAR_S' : 'DESCANSO_AISLAMIENTO_S')));
});

test('el selector de variante: sin series registradas ofrece las opciones; con series hechas ya no deja cambiar; con una sola opción no aparece', () => {
  const op = [{ varianteId: 'a', nombre: 'A', planificada: true, ultimaUsada: false }, { varianteId: 'b', nombre: 'B', planificada: false, ultimaUsada: true }];
  const libre = S.htmlVariantes(op, false, 'a');
  assert.match(libre, /data-sm-variante="a"/); assert.match(libre, /data-sm-variante="b"/); assert.match(libre, /La última vez/);
  assert.ok(!/data-sm-variante/.test(S.htmlVariantes(op, true)));
  assert.equal(S.htmlVariantes([op[0]], false), '');
});

test('A6 y A4 se evalúan sobre la variante elegida: la hack (más suave) no lleva la restricción de la sentadilla trasera, y al revés', () => {
  const b = DOLOR.registrarDolor({}, { zona: 'lumbar', dolor: 8 }, 's1', '2026-11-01');
  const conHack = S.prepararSesion(perfil({ painFlags: b }), DIA_SENTADILLA, { hoy, elecciones: { 0: 'quads.squat_hack' } });
  assert.equal(conHack.ejercicios[0].exerciseId, 'quads.squat_hack');
  assert.equal(conHack.ejercicios[0].restriccion, null);
  assert.ok(!conHack.restricciones.some(r => r.indice === 0));
  const trasera = S.prepararSesion(perfil({ painFlags: b }), DIA_SENTADILLA, { hoy });
  assert.equal(trasera.ejercicios[0].restriccion.zona, 'lumbar');
});

test('el resumen muestra la diferencia exacta contra el top set anterior de la misma variante', () => {
  const p = perfil();
  const prep = S.prepararSesion(p, DIA_SENTADILLA, { hoy });
  const sm = SS.newSession({ profileId: 'p1', sessionId: 'nueva', dayIndex: 1, dayName: 'Día 2', short: false, exercises: prep.ejercicios, now: 0 });
  sm.values[0][0] = { weight: '110', reps: '5', done: true };
  p.workouts = [{ exerciseId: 'quads.squat_back', setType: 'top', weight: 100, reps: 5, sessionId: 'vieja', date: '2026-11-01', savedAt: 1, setNumber: 1 }];
  assert.match(resumen(sm, p), /\+10 kg/);
  // Con discos en libras, el resumen dice libras.
  assert.match(resumen(sm, Object.assign({}, p, { data: Object.assign({}, p.data, { plateUnit: 'lb' }) })), /110 lb × 5[\s\S]*\+10 lb/);
  p.workouts[0].weight = 115;
  assert.match(resumen(sm, p), /cmp-down/);
  assert.ok(!/<img/.test(S.htmlHojaDetalle(Object.assign(sm, { exIndex: 0 }), p, [], { date: '"><img src=x>', sets: [{ setType: 'normal', weight: 1, reps: '<img src=y>' }] })));
});

test('A4 con la bandera de hombro se evalúa sobre las variantes elegidas: tres de demanda alta avisan; cambiar una por una más suave quita el aviso', () => {
  const p = perfil(), plan = JSON.parse(JSON.stringify(p.planGuardado));
  const ej = id => ({ varianteId: id, nombre: id, patron: 'empuje_horizontal', grupo: 'chest', tipo: 'multiarticular', series: 3, unilateral: false, topSet: null });
  plan.plan.sesiones[0].ejercicios = ['chest.bench_press_barbell', 'chest.incline_press_db', 'chest.dip_parallel'].map(ej);
  const conPlan = Object.assign({}, p, { planGuardado: plan, painFlags: DOLOR.registrarDolor({}, { zona: 'hombro', dolor: 8 }, 's1', '2026-11-01') });
  const r = S.prepararSesion(conPlan, 0, { hoy });
  assert.ok(r.avisos.some(a => a.regla === 'A4'), 'tres ejercicios de demanda alta de hombro');
  const suave = S.prepararSesion(conPlan, 0, { hoy, elecciones: { 2: 'shoulders.press_landmine' } });
  assert.ok(!suave.avisos.some(a => a.regla === 'A4'), 'con una variante elegida más suave ya no avisa');
  assert.ok(!S.prepararSesion(Object.assign({}, conPlan, { painFlags: {} }), 0, { hoy }).avisos.some(a => a.regla === 'A4'), 'sin la bandera no avisa');
});

/* ---------- DEC-058: lo que queda escrito en la serie que toca ---------- */

const enSesion = (p, dia = DIA_SENTADILLA) => { const prep = S.prepararSesion(p, dia, { hoy }); const sm = SS.newSession({ profileId: 'p1', sessionId: 'nueva', dayIndex: dia, dayName: 'Día 2', short: false, exercises: prep.ejercicios, now: 0 }); sm.planSesion = prep.planSesion; return sm; };
const vez = (n, peso, reps, tipo = 'top', extra) => Object.assign({ exerciseId: 'quads.squat_back', setType: tipo, setNumber: 1, weight: peso, reps, sessionId: 's' + n, date: `2026-11-0${n}`, savedAt: n }, extra);

test('la serie que toca abre con el peso de la sugerencia; sin historial el peso queda vacío, nunca inventado', () => {
  const p = perfil(), sm = enSesion(p);
  assert.equal(S.prellenar(sm, 0, 0, p, hoy).weight, '');
  p.workouts = [vez(1, 100, 5)];
  assert.deepEqual(S.prellenar(sm, 0, 0, p, hoy), { weight: '100', reps: '5' });
  p.workouts = [vez(1, 100, 6), vez(3, 100, 6)];
  assert.deepEqual(S.prellenar(sm, 0, 0, p, hoy), { weight: '102.5', reps: '4' }, 'al subir, el objetivo quita las repeticiones de más de la regla');
  sm.values[0][1] = { weight: 85, reps: 9, done: true };
  assert.deepEqual(S.prellenar(sm, 0, 2, p, hoy), { weight: '85', reps: '9' }, 'después de una serie, repite lo de hoy');
});

test('con dolor, la serie que toca nunca abre con más peso que la última vez', () => {
  const p = perfil({ workouts: [vez(1, 100, 6), vez(3, 100, 6), vez(3, 80, 12, 'backoff')] }), sm = enSesion(p);
  sm.values[0][0].pain = 3;
  assert.equal(S.prellenar(sm, 0, 0, p, hoy).weight, '100');
  const ultima = require('../js/core-v2/sesion.js').ultimaVez(p.workouts, 'quads.squat_back', 'nueva');
  assert.doesNotMatch(S.htmlHojaDetalle(sm, p, [], ultima, hoy), /Sube a/, 'el detalle tampoco dice que subas'); assert.doesNotMatch(S.htmlEjercicioSesion(sm, p, ultima, hoy), /Sube a/);
  sm.values[0][1] = { weight: 95, reps: 8, done: true, pain: '' };
  assert.equal(S.prellenar(sm, 0, 2, p, hoy).weight, '80', 'aunque la serie anterior de hoy fue con más');
});

test('los botones + y − cambian de a un par del disco más chico con barra, y sin barra de a medio kilo hasta 20', () => {
  const eq = { unidad: 'kg', barra: 20, discos: [20, 10, 5, 2.5] };
  assert.equal(S.siguienteAjuste('quads.squat_back', '', 1, eq), 20, 'vacío, arranca en la barra');
  assert.equal(S.siguienteAjuste('quads.squat_back', '60', 1, eq), 65); assert.equal(S.siguienteAjuste('quads.squat_back', '60', -1, eq), 55);
  assert.equal(S.siguienteAjuste('shoulders.lateral_raise_db', '10', 1, eq), 10.5); assert.equal(S.siguienteAjuste('shoulders.lateral_raise_db', '20', 1, eq), 21); assert.equal(S.siguienteAjuste('shoulders.lateral_raise_db', '20', -1, eq), 19.5);
  assert.equal(S.siguienteAjuste('quads.squat_back', '0', -1, eq), 0); assert.equal(S.siguienteAjuste('quads.squat_back', '1000', 1, eq), 1000);
});

test('al marcar una zona en plena sesión, lo que más la carga queda sin top set; lo que ya empezó conserva sus series', () => {
  const b = DOLOR.registrarDolor({}, { zona: 'lumbar', dolor: 8 }, 'nueva', hoy);
  const p = perfil({ painFlags: b }), limpio = perfil(), sm = enSesion(limpio), plan = JSON.stringify(p.planGuardado);
  assert.equal(sm.exercises[0].sets[0].setType, 'top');
  sm.values[0][0].pain = 8;
  S.aplicarZonaMarcada(sm, p, hoy);
  assert.ok(sm.exercises[0].sets.every(s => s.setType === 'normal')); assert.equal(sm.values[0].length, sm.exercises[0].sets.length);
  assert.equal(sm.exercises[0].exerciseId, 'quads.squat_back', 'propone, no cambia el ejercicio solo'); assert.ok(sm.exercises[0].restriccion.sustituciones.length > 0);
  assert.equal(sm.values[0][0].pain, 8, 'el dolor anotado no se pierde');
  const empezada = enSesion(limpio); empezada.values[0][0] = { weight: 100, reps: 5, done: true, pain: 8 };
  S.aplicarZonaMarcada(empezada, p, hoy);
  assert.equal(empezada.exercises[0].sets[0].setType, 'top'); assert.ok(empezada.exercises[0].restriccion);
  assert.equal(JSON.stringify(p.planGuardado), plan, 'el plan guardado no se toca');
});

test('el cierre: la cima solo con todo hecho; a medias dice cuánto faltó; con dolor no lista pendientes', () => {
  const p = perfil(), cerrar = f => { const sm = enSesion(p); f(sm); return resumen(sm, p); }, hacer = (sm, n) => sm.values.flat().slice(0, n).forEach(v => Object.assign(v, { weight: 50, reps: 8, done: true }));
  const todo = cerrar(sm => hacer(sm, 99)); assert.match(todo, /¡Cima!/); assert.doesNotMatch(todo, /Quedó pendiente/);
  const medio = cerrar(sm => hacer(sm, 2)); assert.match(medio, /Hoy acampas aquí/); assert.match(medio, /Quedó pendiente/); assert.match(medio, /faltaron \d+ series/); assert.doesNotMatch(medio, /¡Cima!/);
  assert.match(cerrar(sm => hacer(sm, sm.values.flat().length - 1)), /Casi llegas a la cima[\s\S]*Te faltó 1 serie/);
  const dolor = cerrar(sm => { hacer(sm, 2); sm.values[0][0].pain = 7; }); assert.match(dolor, /Paraste a tiempo/); assert.doesNotMatch(dolor, /Quedó pendiente|¡Cima!/);
});

test('salir avisa cuántas series faltan y que una sesión terminada no se reabre (DEC-042); sin series no ofrece guardar', () => {
  const p = perfil(), sm = enSesion(p);
  assert.doesNotMatch(S.htmlHojaSalir(sm, false), /sm-finish/); assert.match(S.htmlHojaSalir(sm, false), /no hay nada que guardar/);
  Object.assign(sm.values[0][0], { weight: 50, reps: 8, done: true });
  const h = S.htmlHojaSalir(sm, false); assert.match(h, /id="sm-finish"/); assert.match(h, /faltan \d+ series/); assert.match(h, /no se puede reabrir/);
});
