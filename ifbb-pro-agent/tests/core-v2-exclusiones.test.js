/* DEC-070: «Ejercicios que no quiero». La preferencia elige el ejercicio; los mínimos de series no se negocian, salvo con una lesión declarada,
 * que nunca obliga a conservar un ejercicio. El recorrido en el navegador está en tests/e2e-exclusiones.js. */
const test = require('node:test');
const assert = require('node:assert/strict');
const EXC = require('../js/core-v2/exclusiones.js');
const PLAN = require('../js/core-v2/plan.js');
const REPARTO = require('../js/core-v2/reparto.js');
const SESION = require('../js/core-v2/sesion.js');
const DOLOR = require('../js/core-v2/dolor.js');
const CATALOGO = require('../js/core-v2/catalogo.js');
const ALMACEN = require('../js/core-v2/almacen.js');
const PERFIL = require('../js/core-v2/pantallas/perfil.js');
const ENTRENO = require('../js/core-v2/pantallas/entreno.js');
const PANTALLA = require('../js/core-v2/pantallas/sesion.js');
const SS = require('../js/sessionStore.js');
const { profiles } = require('../../scripts/perfiles-barrido.js');

const PRENSA = 'quads.leg_press', RUMANO = 'hamstrings.rdl', DIAS = [2, 3, 4, 5, 6];
const datos = { sex: 'M', age: 30, level: 'intermediate', daysPerWeek: 3, division: 'physique_m', goal: 'cut', laggingMuscles: ['quads', 'hamstrings', 'glutes'], tiempoDisponibleMin: 75 }; // 3 días: el plan trae la prensa
const con = (excluidos, o) => Object.assign({}, datos, { excluidos }, o);
const plan = d => PLAN.crearPlan(d, { id: 'x', ahora: '2026-12-27' });
const ids = p => p.sesiones.flatMap(s => s.ejercicios.map(e => e.varianteId));
const campos = o => Object.assign({ name: 'Ana', sex: 'M', age: '30', heightCm: '180', weightKg: '90', level: 'intermediate', daysPerWeek: '5', division: 'physique_m', goal: 'cut', activity: 'moderate', tiempoDisponibleMin: '75', laggingMuscles: ['quads', 'hamstrings', 'glutes'] }, o);

test('lo excluido nunca entra al plan ni a la rutina corta, con y sin lesión, de 2 a 6 días', () => {
  const lesiones = [[], ['knee'], ['lower_back'], ['shoulder'], ['hip'], ['ankle']];
  for (const p of profiles.filter((x, i) => i % 6 === 0)) for (const daysPerWeek of DIAS) for (const injuryZones of lesiones) {
    const d = Object.assign({}, p, { daysPerWeek, injuryZones, excluidos: [PRENSA, RUMANO] });
    assert.ok(!ids(REPARTO.generarPlan(d)).some(id => d.excluidos.includes(id)));
  }
  for (let i = 0; i < datos.daysPerWeek; i++) assert.ok(!SESION.sesionConTiempo(con([PRENSA, RUMANO]), i, 30).ejercicios.some(e => [PRENSA, RUMANO].includes(e.varianteId)));
});

test('sin exclusiones el plan es idéntico: lista vacía, sin campo o con ids que no existen', () => {
  for (const daysPerWeek of DIAS) {
    const base = REPARTO.generarPlan(Object.assign({}, datos, { daysPerWeek }));
    for (const excluidos of [[], undefined, ['no.existe']]) assert.deepEqual(REPARTO.generarPlan(con(excluidos, { daysPerWeek })), base);
  }
});

test('sin lesión, se rechaza si y solo si un músculo cae bajo su mínimo por culpa de la exclusión', () => {
  let rechazos = 0;
  for (const p of profiles.filter((x, i) => i % 5 === 0)) for (const daysPerWeek of DIAS) {
    const d = Object.assign({}, p, { daysPerWeek, tiempoDisponibleMin: 60, excluidos: [PRENSA, 'quads.squat_back', 'quads.squat_hack', 'quads.leg_extension'] });
    const sin = REPARTO.generarPlan(Object.assign({}, d, { excluidos: [] })).semanal, tras = REPARTO.generarPlan(d).semanal;
    const cumple = (s, m) => s[m].cubierto >= s[m].piso - 1e-9 && s[m].faltaReal === 0;
    const caen = REPARTO.MUSCULOS.filter(m => cumple(sin, m) && !cumple(tras, m));
    const r = EXC.revisar(d);
    assert.deepEqual(r.bajoMinimo.map(x => x.musculo), caen);
    assert.equal(r.acepta, caen.length === 0);
    if (caen.length) rechazos++;
  }
  assert.ok(rechazos > 0, 'el barrido tiene rechazos');
});

test('el error dice el músculo, los números y qué volver a permitir, y permitirlo lo resuelve', () => {
  const d = con(['hamstrings.leg_curl_lying', 'hamstrings.leg_curl_seated'], { daysPerWeek: 4 });
  const [x] = EXC.revisar(d).bajoMinimo;
  assert.equal(x.musculo, 'hamstrings'); assert.ok(x.despues < x.minimo && x.alcanzaUno);
  assert.match(EXC.errores(d)[0], /Isquio.* queda con \d.* series por semana y su mínimo es 10\. .*Curl femoral/);
  x.quitar.forEach(id => assert.ok(EXC.revisar(con(d.excluidos.filter(y => y !== id), { daysPerWeek: 4 })).acepta));
});

test('el rumano se puede excluir: isquios conserva su mínimo y el plan avisa qué movimiento se pierde', () => {
  for (const daysPerWeek of DIAS) {
    const d = con([RUMANO], { daysPerWeek }), g = plan(d);
    assert.ok(EXC.revisar(d).acepta);
    assert.ok(g.plan.semanal.hamstrings.cubierto >= 10);
    assert.deepEqual(EXC.avisos(g.plan, d), ['Por lo que excluiste, tu plan no entrena la bisagra de cadera.']);
    // Lo que falta por una elección no entra al aviso único, que ofrece más tiempo o más días: eso no lo arregla.
    const a = g.plan.avisoUnico;
    assert.ok(!a || (!a.obligatoriosSinLugar.length && !a.cuotaSinCubrir.length));
  }
});

test('un día sin su patrón principal se genera igual: abre un multiarticular, sin top set', () => {
  const s = plan(con([RUMANO])).plan.sesiones.find(x => x.principal === 'bisagra');
  assert.ok(s.ejercicios.length > 2);
  assert.equal(s.ejercicios[0].tipo, 'multiarticular');
  assert.ok(s.ejercicios.every(e => !e.topSet));
});

test('3 días sin prensa: el día B pide flexión de rodilla en su lugar, y no avisa que falta un patrón', () => {
  const dia = d => plan(d).plan.sesiones[1], conPrensa = Object.assign({}, datos, { daysPerWeek: 3 });
  assert.ok(dia(conPrensa).ejercicios.some(e => e.patron === 'prensa'));
  const g = plan(con([PRENSA], { daysPerWeek: 3 }));
  assert.ok(g.plan.sesiones[1].ejercicios.some(e => e.patron === 'flexion_rodilla'));
  assert.deepEqual(g.plan.avisos.obligatoriosSinLugar, []); assert.deepEqual(g.plan.avisos.porExclusion, []);
  // Aunque el tiempo solo alcance para la estructura.
  assert.ok(plan(con([PRENSA], { daysPerWeek: 3, tiempoDisponibleMin: 25 })).plan.sesiones[1].ejercicios.some(e => e.patron === 'flexion_rodilla'));
});

test('con una lesión declarada nunca se rechaza, en los dos órdenes, y el aviso no propone volver al ejercicio', () => {
  const d = con([PRENSA], { injuryZones: ['knee'] });
  const r = EXC.revisar(d);
  assert.ok(r.acepta); assert.equal(r.bajoMinimo[0].musculo, 'quads');
  const avisos = EXC.avisos(plan(d).plan, d).join(' ');
  assert.match(avisos, /Cuádriceps: queda con .* mínimo es 10/); assert.match(avisos, /profesional/); assert.doesNotMatch(avisos, /[Vv]uelve a permitir/);
  // Primero la exclusión y después la lesión, y al revés: el formulario acepta los dos.
  const excluye = PERFIL.leerPerfil(campos({ excluidos: [PRENSA] }));
  assert.deepEqual(excluye.errores, []);
  const luegoLesion = PERFIL.leerPerfil(campos({ excluidos: [PRENSA], injuryZones: ['knee'] }), excluye.datos);
  const lesion = PERFIL.leerPerfil(campos({ injuryZones: ['knee'] }));
  const luegoExcluye = PERFIL.leerPerfil(campos({ injuryZones: ['knee'], excluidos: [PRENSA] }), lesion.datos);
  assert.deepEqual(luegoLesion.errores, []); assert.deepEqual(luegoExcluye.errores, []);
  assert.deepEqual(luegoLesion.datos.excluidos, luegoExcluye.datos.excluidos);
});

test('formulario: guarda, muestra y vacía; prioritario y excluido a la vez es un error; bajo el mínimo no se guarda', () => {
  const r = PERFIL.leerPerfil(campos({ excluidos: [PRENSA, PRENSA, 'x'] }));
  assert.deepEqual(r.datos.excluidos, [PRENSA]);
  const h = PERFIL.htmlPerfil({ data: r.datos });
  assert.match(h, /name="excluidos" value="quads.leg_press" checked/); assert.match(h, /no quiero \(opcional\): 1/);
  assert.equal((h.match(/name="excluidos"/g) || []).length, CATALOGO.VARIANTES.length, 'todo el catálogo, funcionales incluidos');
  assert.equal(PERFIL.leerPerfil(campos({})).datos.excluidos, undefined);
  const dos = PERFIL.leerPerfil(campos({ excluidos: [PRENSA], prioritarios: [PRENSA] }));
  assert.equal(dos.datos, null); assert.match(dos.errores.join(), /Prensa de piernas está como prioritario/);
  const baja = PERFIL.leerPerfil(campos({ daysPerWeek: '4', excluidos: ['hamstrings.leg_curl_lying', 'hamstrings.leg_curl_seated'] }));
  assert.equal(baja.datos, null); assert.match(baja.errores.join(), /su mínimo es 10/);
});

test('cambiar las exclusiones no regenera solo: pregunta, y "Ahora no" calla hasta que la lista cambie', () => {
  const p = ALMACEN.crearPerfil(datos, { id: 'p', planId: 'a', ahora: '2026-12-27' });
  const html = () => ENTRENO.htmlEntreno({ datos: p.data, guardado: p.planGuardado, workouts: [] });
  assert.ok(ids(p.planGuardado.plan).includes(PRENSA)); assert.doesNotMatch(html(), /data-ahora-no/);
  assert.equal(ALMACEN.actualizarDatos(p, con([PRENSA]), { planId: 'b', ahora: '2026-12-27' }), false);
  assert.equal(p.planGuardado.id, 'a');
  assert.match(html(), /ejercicios que excluiste: Prensa de piernas/); assert.match(html(), /Lo excluiste\. Al entrenar no se hace/);
  assert.doesNotMatch(html(), /por tu lesión/);
  p.planGuardado.ahoraNoExcluidos = PLAN.claveExcluidos(p.data);
  assert.doesNotMatch(html(), /data-ahora-no/);
  p.data = con([PRENSA, RUMANO]);
  assert.match(html(), /data-ahora-no/);
  // Volver a permitir también pregunta: el plan se hizo sin ese ejercicio.
  p.planGuardado = plan(con([PRENSA])); p.data = datos;
  assert.match(html(), /Volviste a permitir: Prensa de piernas/);
  // Un excluido que el plan no trae no cambia nada, así que no pregunta.
  p.planGuardado = plan(datos); p.data = con(['quads.lunge']);
  assert.doesNotMatch(html(), /data-ahora-no/);
});

test('sesión: lo excluido no es variante ni sustituto por dolor; sin otra variante se omite, y el plan guardado no se toca', () => {
  const guardado = plan(datos), i = guardado.plan.sesiones.findIndex(s => s.ejercicios.some(e => e.varianteId === PRENSA)), antes = JSON.stringify(guardado);
  const p = { id: 'p', data: con([PRENSA]), planGuardado: guardado, workouts: [], painFlags: {} };
  const r = PANTALLA.prepararSesion(p, i, { hoy: '2026-12-27' });
  assert.ok(!r.ejercicios.some(e => e.exerciseId === PRENSA));
  assert.deepEqual(r.avisos.filter(a => a.regla === 'preferencia').map(a => a.texto), ['"Prensa de piernas" no se hace hoy: lo excluiste y no hay otra variante para cambiarlo.']);
  assert.equal(JSON.stringify(guardado), antes);
  const s = { ejercicios: [{ varianteId: 'quads.squat_back', patron: 'sentadilla', nombre: 'a', series: 3 }] };
  assert.ok(SESION.variantesDelEjercicio(s, 0, datos, []).some(v => v.varianteId === 'quads.squat_hack'));
  assert.ok(!SESION.variantesDelEjercicio(s, 0, con(['quads.squat_hack']), []).some(v => v.varianteId === 'quads.squat_hack'));
  const cambio = SESION.sustituirExcluidos(s, con(['quads.squat_back']), []);
  assert.equal(cambio.cambios[0].aId, 'quads.squat_hack'); assert.equal(cambio.cambios[0].motivo, 'preferencia');
  assert.equal(SESION.sustituirExcluidos(s, con(['quads.squat_back'], { injuryZones: ['lower_back'] }), []).cambios[0].motivo, 'lesion', 'si son las dos, manda la lesión');
  const banderas = DOLOR.registrarDolor({}, { zona: 'lumbar', dolor: 8 }, 's1', '2026-12-26');
  const remo = { ejercicios: [{ varianteId: 'back.row_barbell', patron: 'tiron_horizontal', nombre: 'r', series: 3 }] }, conRemo = Object.assign({}, datos, { barbellRow: true });
  const [suave] = DOLOR.restriccionesPorDolor(remo, banderas, conRemo)[0].sustituciones;
  assert.ok(!DOLOR.restriccionesPorDolor(remo, banderas, Object.assign({}, conRemo, { excluidos: [suave.varianteId] }))[0].sustituciones.some(x => x.varianteId === suave.varianteId));
});

test('sesión en curso: lo excluido sin series se omite; con series registradas sigue y no regaña', () => {
  const armar = () => {
    const guardado = plan(datos), i = guardado.plan.sesiones.findIndex(s => s.ejercicios.some(e => e.varianteId === PRENSA));
    const p = { id: 'p', data: datos, planGuardado: guardado, workouts: [], painFlags: {} }, prep = PANTALLA.prepararSesion(p, i, { hoy: '2026-12-27' });
    const rec = SS.newSession({ profileId: 'p', sessionId: 's', dayIndex: i, dayName: 'd', exercises: prep.ejercicios, now: 1 });
    rec.planSesion = JSON.parse(JSON.stringify(prep.planSesion)); rec.elecciones = {}; p.data = con([PRENSA]);
    return { p, rec, j: rec.exercises.findIndex(e => e.exerciseId === PRENSA) };
  };
  const a = armar(); PANTALLA.corregirSesionEnCurso(a.rec, a.p, '2026-12-27');
  assert.equal(a.rec.exercises[a.j].sets.length, 0); assert.match(a.rec.exercises[a.j].avisoEvitado, /lo excluiste/);
  const b = armar(); SS.markDone(b.rec, b.j, 0, { weight: 100, reps: 10 }, 2); PANTALLA.corregirSesionEnCurso(b.rec, b.p, '2026-12-27');
  assert.ok(b.rec.exercises[b.j].sets.length > 0); assert.equal(b.rec.exercises[b.j].avisoEvitado, undefined);
});

test('los grupos mayores se miden también en series directas (DEC-014): las fraccionadas alcanzan y aun así se rechaza', () => {
  const d = { sex: 'M', level: 'novice', daysPerWeek: 3, division: 'general_m', goal: 'cut', laggingMuscles: [], excluidos: ['shoulders.lateral_raise_db', 'shoulders.lateral_raise_cable'] };
  const hombros = REPARTO.generarPlan(d).semanal.shoulders;
  assert.ok(hombros.cubierto >= hombros.piso && hombros.directas < hombros.piso, 'el caso separa las dos cuentas');
  const r = EXC.revisar(d);
  assert.equal(r.acepta, false); assert.deepEqual(r.bajoMinimo.map(x => x.musculo), ['shoulders']);
});

test('la exportación no lleva la lista: con una lesión se aceptan exclusiones que sin ella se rechazan, y verlas la delataría (DEC-009)', () => {
  const ENGINE = require('../js/engine.js');
  const data = con([PRENSA, 'quads.squat_back', 'quads.squat_hack', 'quads.leg_extension']);
  assert.equal(EXC.revisar(data).acepta, false); assert.equal(EXC.revisar(Object.assign({}, data, { injuryZones: ['knee'] })).acepta, true);
  const p = { id: 'p', data, workouts: [], sessions: [] };
  assert.doesNotMatch(JSON.stringify(ENGINE.exportProfile(p)), /excluidos|leg_press/);
  assert.equal(p.data.excluidos.length, 4, 'el perfil no se toca');
});

test('Entreno muestra el movimiento que se pierde al excluir el rumano (sin él no queda bisagra)', () => {
  const d = con([RUMANO]), html = ENTRENO.htmlEntreno({ datos: d, guardado: plan(d), workouts: [] });
  EXC.avisos(plan(d).plan, d).forEach(a => assert.ok(html.includes(a), a));
  assert.ok(EXC.avisos(plan(d).plan, d).some(a => /bisagra/.test(a)));
});
