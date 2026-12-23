/* Sugerencia de carga por ejercicio (DEC-054): "sube a X", "repite" o "sin datos todavía". */
const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../js/core-v2/progresion.js');
const S = require('../js/core-v2/sesion.js');
const PANTALLA = require('../js/core-v2/pantallas/sesion.js');
const COMUN = require('../js/core-v2/pantallas/comun.js');
const ENTRENO = require('../js/core-v2/pantallas/entreno.js');
const PLAN = require('../js/core-v2/plan.js');
const DOLOR = require('../js/core-v2/dolor.js');
const C = require('../js/core-v2/catalogo.js');
const R = require('../js/core-v2/registro.js');

const ejercicio = (id, series = 3, top = false) => S.ejerciciosParaSesion({ ejercicios: [{ varianteId: id, series, topSet: top ? { repeticiones: R.valor('TOP_SET_REPETICIONES'), rir: [1, 2] } : null }] })[0];
// Una sesión registrada: `series` es [[peso, reps, dolor?], ...]; `tipo` de la primera serie ('top' o 'normal').
const sesion = (n, id, series, tipo = 'normal') => series.map(([weight, reps, pain], i) => {
  const st = tipo === 'top' ? (i ? 'backoff' : 'top') : 'normal';
  return { sessionId: 's' + n, date: `2026-12-${String(n).padStart(2, '0')}`, savedAt: n * 100 + i, exerciseId: id, setType: st, setNumber: tipo === 'top' && i ? i : i + 1, weight, reps, pain: pain == null ? null : pain };
});
const perfil = (workouts, extra) => Object.assign({ data: { plateUnit: 'kg', barWeight: 20, availablePlates: [25, 20, 15, 10, 5, 2.5, 1.25] }, workouts, painFlags: {} }, extra);
const uno = (id, workouts, extra, series) => P.sugerir(ejercicio(id, series), perfil(workouts, extra)).bloques[0];
const BANCA = 'chest.bench_press_barbell', REMO = 'back.row_machine', CURL = 'biceps.curl_barbell';
const igual = (n, id, peso, reps) => sesion(n, id, reps.map(r => [peso, r]));

test('sin series registradas de esa variante, o sin peso anotado: "sin datos todavía"', () => {
  assert.equal(uno(BANCA, []).estado, 'sin_datos');
  assert.equal(uno(BANCA, igual(1, REMO, 50, [12, 12, 12])).estado, 'sin_datos', 'el historial de otra variante no cuenta');
  assert.equal(uno(BANCA, igual(1, BANCA, 0, [12, 12, 12])).estado, 'sin_datos');
});

test('sube solo con el tope del rango en la última serie, 2 sesiones seguidas, mismo peso y todas las series', () => {
  const dos = (a, b) => uno(BANCA, igual(1, BANCA, 80, a).concat(igual(5, BANCA, 80, b)));
  const ok = dos([10, 10, 12], [10, 10, 12]);
  assert.deepEqual([ok.estado, ok.peso, ok.titulo], ['sube', 82.5, 'Sube a 82,5 kg']);
  assert.equal(dos([10, 10, 11], [10, 10, 12]).estado, 'repite', 'la anterior no llegó');
  assert.equal(dos([10, 10, 12], [12, 12, 11]).estado, 'repite', 'cuenta la última serie, no las primeras');
  assert.equal(dos([12, 12], [10, 10, 12]).estado, 'repite', 'faltó una serie');
  assert.equal(uno(BANCA, igual(5, BANCA, 80, [12, 12, 12])).estado, 'repite', 'una sola sesión no alcanza');
  assert.match(uno(BANCA, igual(5, BANCA, 80, [12, 12, 12])).texto, /12 repeticiones.*Llevas 1 de 2/);
  assert.equal(uno(BANCA, igual(1, BANCA, 77.5, [12, 12, 12]).concat(igual(5, BANCA, 80, [12, 12, 12]))).estado, 'repite', 'con el peso nuevo la cuenta empieza de cero');
  assert.equal(uno(BANCA, sesion(1, BANCA, [[80, 10], [80, 10], [70, 12]]).concat(sesion(5, BANCA, [[80, 10], [80, 10], [70, 12]]))).estado, 'repite', 'bajar el peso en la última serie no cuenta');
  // Un tropiezo en el medio corta la racha.
  assert.equal(uno(BANCA, igual(1, BANCA, 80, [12, 12, 12]).concat(igual(3, BANCA, 80, [8, 8, 8]), igual(5, BANCA, 80, [12, 12, 12]))).estado, 'repite');
});

test('la sesión en curso no cuenta y el orden es por fecha, no por cómo se guardó', () => {
  const filas = igual(5, BANCA, 80, [12, 12, 12]).concat(igual(1, BANCA, 80, [12, 12, 12]));
  assert.equal(P.sugerir(ejercicio(BANCA), perfil(filas)).estado, 'sube');
  assert.equal(P.sugerir(ejercicio(BANCA), perfil(filas), 's5').estado, 'repite');
  assert.equal(uno(BANCA, igual(9, BANCA, 80, [8, 8, 8]).concat(filas)).estado, 'repite');
});

test('el top set y los back-offs se miran por separado', () => {
  const f = n => sesion(n, BANCA, [[100, 6], [80, 10], [80, 10]], 'top');
  const r = P.sugerir(ejercicio(BANCA, 3, true), perfil(f(1).concat(f(5))));
  assert.deepEqual(r.bloques.map(b => [b.bloque, b.estado, b.peso]), [['top', 'sube', 102.5], ['trabajo', 'repite', 80]]);
  assert.equal(r.estado, 'sube');
  const corto = n => sesion(n, BANCA, [[100, 5], [80, 12], [80, 12]], 'top');
  assert.deepEqual(P.sugerir(ejercicio(BANCA, 3, true), perfil(corto(1).concat(corto(5)))).bloques.map(b => b.estado), ['repite', 'sube']);
  // Un back-off nunca se sugiere igual o más pesado que el top set (DEC-048, A5).
  const pegado = n => sesion(n, BANCA, [[82.5, 5], [80, 12], [80, 12]], 'top');
  const b = P.sugerir(ejercicio(BANCA, 3, true), perfil(pegado(1).concat(pegado(5)))).bloques[1];
  assert.equal(b.estado, 'repite'); assert.match(b.texto, /Primero sube el top set/);
});

test('el salto nunca sale del 2,5-10 % y es el más chico que se puede armar', () => {
  const [min, max] = R.valor('PROGRESION_CARGA'), datos = { barWeight: 20, availablePlates: [25, 20, 15, 10, 5, 2.5, 1.25] };
  for (let peso = 5; peso <= 250; peso += 1.25) [true, false].forEach(barra => {
    const s = P.siguientePeso(peso, barra, datos);
    if (s.peso === null) return;
    assert.ok(s.peso >= peso * (1 + min / 100) - 1e-9 && s.peso <= peso * (1 + max / 100) + 1e-9, `${peso} → ${s.peso}`);
    if (barra) assert.equal(P.platesForWeight(s.peso, 20, datos.availablePlates).diff, 0, `${s.peso} se arma con los discos`);
  });
  assert.equal(P.siguientePeso(80, true, datos).peso, 82.5);
  assert.equal(P.siguientePeso(80, true, { barWeight: 20, availablePlates: [20, 10, 5] }).peso, null, 'con saltos de 10 kg, 90 pasa del 10 %');
  assert.deepEqual(P.siguientePeso(40, false, datos), { peso: 41, tope: 44 });
  // Sin un peso en el margen: repite y lo explica.
  const b = uno(CURL, igual(1, CURL, 20, [15, 15, 15]).concat(igual(5, CURL, 20, [15, 15, 15])), { data: { plateUnit: 'kg', barWeight: 20, availablePlates: [20] } });
  assert.equal(b.estado, 'sube', 'el curl no usa la barra cargada del perfil: margen general');
  const h = uno('glutes.hip_thrust', igual(1, 'glutes.hip_thrust', 60, [12, 12, 12]).concat(igual(5, 'glutes.hip_thrust', 60, [12, 12, 12])), { data: { plateUnit: 'kg', barWeight: 20, availablePlates: [20] } });
  assert.equal(h.estado, 'repite'); assert.match(h.texto, /no hay un peso para subir/);
});

/* ---------- Dolor: nunca sugerir subir ---------- */
const listas = id => { const tope = C.variantePorId(id).reps[1]; return igual(1, id, 60, [tope, tope, tope]).concat(igual(5, id, 60, [tope, tope, tope])); };
const marcada = zona => DOLOR.registrarDolor({}, { zona, dolor: 8 }, 'sx', '2026-12-05');

test('con dolor marcado en una zona, ningún ejercicio que la carga (demanda media o alta) sugiere subir; el resto sí puede', () => {
  let frenados = 0;
  ['lumbar', 'hombro', 'rodilla'].forEach(zona => C.VARIANTES.forEach(v => {
    const sin = uno(v.id, listas(v.id)), con = uno(v.id, listas(v.id), { painFlags: marcada(zona) });
    const carga = ['media', 'alta'].includes(C.perfilArticularDe(v.id)[zona].nivel);
    if (carga) { assert.notEqual(con.estado, 'sube', `${v.id} con ${zona}`); if (sin.estado === 'sube') { frenados++; assert.match(con.texto, /dolor marcado/); } }
    else assert.equal(con.estado, sin.estado, `${v.id} con ${zona}`);
  }));
  assert.ok(frenados > 20, 'la prueba no es vacía');
});

test('el dolor de hoy declarado en Datos también frena; en una zona sin perfil articular frena todo', () => {
  const con = (zone, painNow) => ({ data: { plateUnit: 'kg', health: { injuries: [{ zone, painNow, clearanceDate: '2026-12-01' }] } } });
  assert.equal(uno(REMO, listas(REMO)).estado, 'sube');
  assert.equal(uno(REMO, listas(REMO), con('shoulder', true)).estado, 'repite');
  assert.equal(uno(REMO, listas(REMO), con('shoulder', false)).estado, 'sube', 'una lesión sin dolor hoy no frena');
  assert.equal(uno(REMO, listas(REMO), con('knee', true)).estado, 'sube', 'el remo no carga la rodilla');
  ['elbow', 'wrist', 'hip', 'ankle'].forEach(z => assert.equal(uno(REMO, listas(REMO), con(z, true)).estado, 'repite', z));
});

test('un dolor anotado en el ejercicio, aunque sea bajo, frena esa vez', () => {
  const f = listas(REMO); f[f.length - 1].pain = 2;
  assert.equal(uno(REMO, f).estado, 'repite'); assert.match(uno(REMO, f).texto, /anotaste dolor/);
  const g = listas(REMO); g[0].pain = 2;
  assert.equal(uno(REMO, g).estado, 'repite', 'la sesión con dolor no cuenta para la racha');
  // El dolor es del ejercicio entero: anotado en el top set también frena los back-offs, y el de la sesión en curso frena en el momento.
  const conTop = n => sesion(n, BANCA, [[100, 5], [80, 12], [80, 12]], 'top');
  const filas = conTop(1).concat(conTop(5)); filas[3].pain = 4;
  assert.equal(filas[3].setType, 'top');
  assert.deepEqual(P.sugerir(ejercicio(BANCA, 3, true), perfil(filas)).bloques.map(b => b.estado), ['repite', 'repite']);
  // Paró por dolor en el top set y no llegó a los back-offs: tampoco suben.
  const paro = conTop(1).concat(conTop(5), sesion(8, BANCA, [[100, 5, 3]], 'top'));
  assert.deepEqual(P.sugerir(ejercicio(BANCA, 3, true), perfil(paro)).bloques.map(b => b.estado), ['repite', 'repite']);
  const hoy = sesion(9, REMO, [[61, 10, 4]]);
  const enCurso = P.sugerir(ejercicio(REMO), perfil(listas(REMO).concat(hoy)), 's9').bloques[0];
  assert.equal(enCurso.estado, 'repite'); assert.match(enCurso.texto, /Hoy anotaste dolor/);
  assert.equal(P.sugerir(ejercicio(REMO), perfil(listas(REMO).concat(sesion(9, REMO, [[61, 10]]))), 's9').estado, 'sube');
  const h = listas(REMO); h.forEach(x => { x.pain = 0; });
  assert.equal(uno(REMO, h).estado, 'sube', 'un cero es sin dolor');
});

test('peso corporal y ejercicios con etiqueta propia: nunca dan un peso', () => {
  C.VARIANTES.filter(v => v.pesoCorporal || R.valor('REPETICIONES_PROPIAS')[v.patron]).forEach(v => {
    assert.equal(uno(v.id, listas(v.id)).estado, 'repite', v.id);
    assert.equal(uno(v.id, listas(v.id).map(x => Object.assign(x, { weight: 0 }))).estado, v.pesoCorporal ? 'repite' : 'sin_datos', v.id);
  });
  assert.match(uno('back.pull_up', listas('back.pull_up')).texto, /extra o de ayuda/);
});

/* ---------- En las pantallas ---------- */
test('la sesión y la lista del plan muestran la sugerencia, y la barra se dibuja con el peso sugerido', () => {
  const datos = { sex: 'M', level: 'intermediate', daysPerWeek: 4, division: 'general_m', goal: 'cut', tiempoDisponibleMin: 90, plateUnit: 'kg', barWeight: 20, availablePlates: [25, 20, 15, 10, 5, 2.5, 1.25] };
  const p = { id: 'p', data: datos, planGuardado: PLAN.crearPlan(datos, { id: 'a', ahora: '2026-12-10' }), workouts: [], painFlags: {} };
  const dia = [0, 1, 2, 3].find(i => PANTALLA.prepararSesion(p, i, { hoy: '2026-12-10' }).ejercicios[0].barra);
  const prep = PANTALLA.prepararSesion(p, dia, { hoy: '2026-12-10' }), ej = prep.ejercicios[0];
  const sets = ej.sets.map((s, i) => [i ? 80 : 100, s.setType === 'top' ? 6 : 12]);
  p.workouts = sesion(1, ej.exerciseId, sets, 'top').concat(sesion(5, ej.exerciseId, sets, 'top'));
  const sm = { exIndex: 0, sessionId: 'hoy', exercises: prep.ejercicios, values: prep.ejercicios.map(e => e.sets.map(() => ({ weight: '', reps: '', done: false }))) };
  const html = PANTALLA.htmlEjercicioSesion(sm, p, S.ultimaVez(p.workouts, ej.exerciseId, 'hoy'));
  assert.match(html, /data-sugerencia="sube"/); assert.match(html, /Sube a 102,5 kg/);
  const detalle = PANTALLA.htmlHojaDetalle(sm, p, [], S.ultimaVez(p.workouts, ej.exerciseId, 'hoy'));
  assert.match(detalle, /Top set: Sube a 102,5 kg/);
  assert.match(detalle, /platebar-weight">102,5 kg/, 'la barra muestra el peso sugerido');
  const sugerencias = p.planGuardado.plan.sesiones.map((s, i) => PANTALLA.sugerenciasDelDia(p, i, '2026-12-10'));
  sugerencias.forEach((x, i) => assert.equal(x.length, p.planGuardado.plan.sesiones[i].ejercicios.length));
  const plan = ENTRENO.htmlEntreno({ datos, guardado: p.planGuardado, sugerencias });
  assert.equal((plan.match(/data-sugerencia=/g) || []).length, sugerencias.flat().length, 'una por ejercicio');
  assert.match(plan, /Sin datos todavía/); assert.match(plan, /Sube a 102,5 kg/);
  assert.equal(COMUN.htmlSugerencia(null), '');
});

test('sugerenciasDelDia respeta el lugar de cada ejercicio cuando uno se omite por lesión', () => {
  const datos = { sex: 'M', level: 'advanced', daysPerWeek: 4, division: 'general_m', goal: 'bulk', tiempoDisponibleMin: 90, barbellRow: true };
  const p = { id: 'p', data: datos, planGuardado: PLAN.crearPlan(datos, { id: 'a', ahora: '2026-12-10' }), workouts: [], painFlags: {} };
  p.data = Object.assign({}, datos, { health: { injuries: ['shoulder', 'elbow', 'wrist', 'lower_back', 'hip', 'knee', 'ankle'].map(zone => ({ zone })) } });
  let omitidos = 0;
  p.planGuardado.plan.sesiones.forEach((s, i) => {
    const cambios = S.sustituirExcluidos(s, p.data, []).cambios, r = PANTALLA.sugerenciasDelDia(p, i, '2026-12-10');
    s.ejercicios.forEach((e, j) => {
      const c = cambios.find(x => x.indice === j);
      if (c && !c.aId) { omitidos++; assert.equal(r[j], null); } else assert.equal(r[j].variante, c ? c.a : null);
    });
  });
  assert.ok(omitidos > 0, 'el caso existe');
});
