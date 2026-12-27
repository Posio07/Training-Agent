/* Tests del núcleo v2, paso 3.4: A5 y A6 (B-039, DEC-034), y el seguimiento del dolor entre sesiones (DEC-073). */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const D = require('../js/core-v2/dolor.js');
const PLAN = require('../js/core-v2/plan.js');
const CAT = require('../js/core-v2/catalogo.js');

const perfil = () => ({ sex: 'M', level: 'advanced', daysPerWeek: 4, division: 'classic_m', goal: 'bulk', tiempoDisponibleMin: 90 });
const plan = p => PLAN.crearPlan(p || perfil(), { id: 'p1', ahora: '2026-11-08' }).plan;
const dia = n => `2026-11-${String(n).padStart(2, '0')}`;

/* ---------- A5 ---------- */

test('A5: un back-off pesa menos que el top set (DEC-048); con el mismo peso o más pasa a serie de trabajo', () => {
  assert.equal(D.clasificarBackoff(80, 100).tipo, 'backoff');
  assert.equal(D.clasificarBackoff(99, 100).valida, true);
  assert.equal(D.clasificarBackoff(100, 100).tipo, 'normal');
  assert.equal(D.clasificarBackoff(105, 100).valida, false);
});

test('A5: se corrigen solo los back-offs de más; el top set y los demás se conservan, y no se muta lo recibido', () => {
  const filas = [{ setType: 'top', weight: 100, setNumber: 1 }, { setType: 'backoff', weight: 90, setNumber: 1 }, { setType: 'backoff', weight: 100, setNumber: 2 }, { setType: 'normal', weight: 120, setNumber: 1 }];
  const copia = JSON.parse(JSON.stringify(filas));
  const r = D.corregirBackoffs(filas);
  assert.deepEqual(r.filas.map(f => f.setType), ['top', 'backoff', 'normal', 'normal']);
  assert.equal(r.avisos.length, 1); assert.equal(r.avisos[0].regla, 'A5'); assert.match(r.avisos[0].texto, /menos peso que el top set \(100\)/);
  assert.deepEqual(filas, copia);
});

test('A5: sin top set en la sesión no hay con qué comparar y no cambia nada', () => {
  const filas = [{ setType: 'backoff', weight: 100, setNumber: 1 }];
  assert.deepEqual(D.corregirBackoffs(filas), { filas, avisos: [] });
});

/* ---------- A6 ---------- */

test('A6: dolor sobre el umbral marca la zona; igual al umbral no', () => {
  assert.equal(D.aplicarLectura(null, 5, 's1', dia(1)).marcada, false);
  assert.equal(D.aplicarLectura(null, 6, 's1', dia(1)).marcada, true);
});

test('DEC-073: la marca se quita con OTRA sesión que quede en 5 o menos y que a la mañana siguiente haya cedido; sin respuesta, sigue', () => {
  let b = D.registrarDolor({}, { zona: 'hombro', dolor: 8 }, 's1', dia(1));
  b = D.responder(b, 'hombro', true, dia(2)); assert.equal(b.hombro.marcada, true, 'la sesión que la marcó no la quita');
  b = D.registrarDolor(b, { zona: 'hombro', dolor: 2 }, 's2', dia(4)); assert.equal(b.hombro.marcada, true, 'falta saber cómo amaneció');
  assert.equal(D.responder(b, 'hombro', null, dia(5)).hombro.marcada, true, '«Ahora no» no desmarca');
  assert.equal(D.responder(b, 'hombro', false, dia(5)).hombro.marcada, true);
  assert.equal(D.responder(b, 'hombro', true, dia(5)).hombro.marcada, false);
  const otra = D.responder(D.registrarDolor(b, { zona: 'hombro', dolor: 6 }, 's2', dia(4)), 'hombro', true, dia(5)); assert.equal(otra.hombro.marcada, true, 'de la sesión cuenta el máximo');
});

test('DEC-073: no ceder a la mañana siguiente marca la zona aunque el dolor no pasara de 5', () => {
  const b = D.registrarDolor({}, { zona: 'lumbar', dolor: 4 }, 's1', dia(1)); assert.equal(b.lumbar.marcada, false);
  const r = D.responder(b, 'lumbar', false, dia(2)).lumbar; assert.equal(r.marcada, true); assert.equal(r.motivo, 'manana');
  assert.equal(D.responder(b, 'lumbar', true, dia(2)).lumbar.marcada, false, 'de 3 a 5 y cedió: aceptable');
});

test('DEC-073: subir de una semana a la otra marca, solo si pasa de 2 y hay algo anotado la semana anterior', () => {
  const con = (antes, d1, ahora, d2) => D.aplicarLectura(D.aplicarLectura(null, antes, 's1', dia(d1)), ahora, 's2', dia(d2));
  assert.equal(con(3, 1, 4, 8).motivo, 'semana'); assert.equal(con(3, 1, 4, 8).marcada, true);
  assert.equal(con(4, 1, 4, 8).marcada, false, 'igual no es subir'); assert.equal(con(0, 1, 2, 8).marcada, false, 'hasta 2 es leve');
  assert.equal(con(3, 1, 4, 7).marcada, false, 'a los 6 días es la misma semana'); assert.equal(con(3, 1, 4, 15).marcada, false, 'hace 14 días ya no es la anterior');
  assert.equal(D.aplicarLectura(null, 4, 's1', dia(1)).marcada, false, 'sin semana anterior no hay con qué comparar');
  const sinAnotar = D.aplicarLectura(D.aplicarLectura(null, null, 's1', dia(1)), 4, 's2', dia(8)); assert.equal(sinAnotar.marcada, false, 'no anotar no es un 0');
});

test('DEC-073: se pregunta desde el día siguiente, una vez por día, por lo que pasó de 2 o por una zona marcada', () => {
  const b = D.registrarDolor(D.registrarDolor({}, { zona: 'hombro', dolor: 3 }, 's1', dia(1)), { zona: 'rodilla', dolor: 2 }, 's1', dia(1));
  assert.deepEqual(D.preguntasDeHoy(b, dia(1)), []); assert.deepEqual(D.preguntasDeHoy(b, dia(2)), [{ zona: 'hombro', fecha: dia(1), maximo: 3 }]);
  const no = D.responder(b, 'hombro', null, dia(2)); assert.deepEqual(D.preguntasDeHoy(no, dia(2)), []); assert.equal(D.preguntasDeHoy(no, dia(3)).length, 1);
  assert.deepEqual(D.preguntasDeHoy(D.responder(b, 'hombro', true, dia(2)), dia(3)), []);
  assert.deepEqual(D.preguntasDeHoy({}, dia(2)), []); assert.deepEqual(D.preguntasDeHoy(undefined, dia(2)), []);
});

test('DEC-073: con la zona marcada, terminar una sesión que la trabaja sin anotar dolor también se pregunta; si no la trabaja, no', () => {
  const b = D.registrarDolor({}, { zona: 'lumbar', dolor: 8 }, 's1', dia(1));
  const c = D.cerrarSesion(b, ['quads.squat_back'], 's2', dia(4)); assert.deepEqual(D.preguntasDeHoy(c, dia(5)), [{ zona: 'lumbar', fecha: dia(4), maximo: null }]);
  assert.equal(D.responder(c, 'lumbar', true, dia(5)).lumbar.marcada, false);
  assert.deepEqual(D.cerrarSesion(b, ['chest.bench_press_barbell'], 's2', dia(4)), b, 'el press de banca no la trabaja');
  assert.deepEqual(D.cerrarSesion({}, ['quads.squat_back'], 's2', dia(4)), {}, 'sin marca no se anota nada');
  assert.equal(D.cerrarSesion(b, ['quads.squat_back'], 's1', dia(1)).lumbar.lecturas[0].maximo, 8, 'lo anotado no se pisa');
});

test('DEC-073: una marca con el formato anterior sigue activa y se puede quitar', () => {
  const vieja = { lumbar: { marcada: true, sesionesLimpias: 1, ultimaSesion: 's0', sesionesConDolor: [{ sesionId: 's0', fecha: dia(1) }] } };
  assert.deepEqual(D.preguntasDeHoy(vieja, dia(2)), []);
  const b = D.registrarDolor(vieja, { zona: 'lumbar', dolor: 1 }, 's1', dia(3)); assert.equal(b.lumbar.marcada, true); assert.ok(!('sesionesLimpias' in b.lumbar));
  assert.equal(D.responder(b, 'lumbar', true, dia(4)).lumbar.marcada, false);
});

test('DEC-073: los textos no prometen recuperación, y la espalda dice cuándo ir a urgencias', () => {
  const V = require('../js/core-v2/pantallas/dolorDiario.js'); let todo = '';
  ['lumbar', 'hombro', 'rodilla'].forEach(zona => {
    const b = D.registrarDolor({}, { zona, dolor: 8 }, 's1', dia(1)), no = D.responder(b, zona, false, dia(2)), h = V.html(b, dia(2)); todo += h + V.html(no, dia(3));
    assert.match(h, /data-cedio="si"/); assert.match(h, /consulta a un médico o fisioterapeuta/); assert.equal(/urgencias/.test(h), zona === 'lumbar');
  });
  assert.doesNotMatch(todo, /recuperad|curad/i); assert.equal(V.html({}, dia(1)), '');
});

test('DEC-073: pasarse de nuevo vuelve a marcar desde esa sesión', () => {
  let b = D.registrarDolor({}, { zona: 'hombro', dolor: 8 }, 's1', dia(1));
  b = D.responder(D.registrarDolor(b, { zona: 'hombro', dolor: 7 }, 's2', dia(3)), 'hombro', true, dia(4));
  assert.equal(b.hombro.marcada, true); assert.equal(b.hombro.marcadaEn, 's2');
});

test('A6: no muta el registro anterior y las banderas son por zona', () => {
  const antes = D.aplicarLectura(null, 8, 's1', dia(1));
  const copia = JSON.parse(JSON.stringify(antes));
  D.aplicarLectura(antes, 0, 's2', dia(2));
  assert.deepEqual(antes, copia);
  const b = D.registrarDolor({}, { zona: 'hombro', dolor: 7 }, 's1', dia(1));
  assert.deepEqual(D.zonasMarcadas(b), ['hombro']);
  assert.throws(() => D.registrarDolor({}, { zona: 'codo', dolor: 7 }, 's1', dia(1)), /Zona/);
});

test('A6: con la zona marcada, los ejercicios de demanda ALTA en ella pierden top set y progresión y se propone una variante más suave, con confirmación', () => {
  const p = perfil(), pl = plan(p);
  const b = D.registrarDolor({}, { zona: 'lumbar', dolor: 7 }, 's1', dia(1));
  const todas = pl.sesiones.flatMap(s => D.restriccionesPorDolor(s, b, pl.perfil).map(r => Object.assign({ sesion: s }, r)));
  assert.ok(todas.length > 0);
  todas.forEach(r => {
    assert.equal((CAT.perfilArticularDe(r.varianteId).lumbar || {}).nivel, 'alta');
    assert.equal(r.sinTopSet, true); assert.equal(r.sinProgresion, true); assert.equal(r.requiereConfirmacion, true);
    r.sustituciones.forEach(s => { assert.notEqual((CAT.perfilArticularDe(s.varianteId).lumbar || {}).nivel, 'alta'); assert.equal(CAT.variantePorId(s.varianteId).patron, CAT.variantePorId(r.varianteId).patron); });
    assert.match(r.texto, /lumbar/);
  });
  assert.ok(todas.some(r => r.sustituciones.length > 0));
});

test('A6: sin bandera no hay restricciones, y una bandera de otra zona no afecta a los ejercicios de esta', () => {
  const pl = plan();
  pl.sesiones.forEach(s => assert.deepEqual(D.restriccionesPorDolor(s, {}, pl.perfil), []));
  const b = D.registrarDolor({}, { zona: 'rodilla', dolor: 9 }, 's1', dia(1));
  pl.sesiones.forEach(s => D.restriccionesPorDolor(s, b, pl.perfil).forEach(r => assert.equal(r.zona, 'rodilla')));
});

test('A6: las variantes propuestas no están ya en la sesión y respetan las casillas del perfil', () => {
  const pl = plan();
  const b = D.registrarDolor({}, { zona: 'lumbar', dolor: 7 }, 's1', dia(1));
  pl.sesiones.forEach(s => D.restriccionesPorDolor(s, b, pl.perfil).forEach(r => {
    const ids = s.ejercicios.map(e => e.varianteId);
    r.sustituciones.forEach(x => assert.ok(!ids.includes(x.varianteId) && !/barbell_row/.test(x.varianteId)));
  }));
});

test('A6: nunca propone una variante que también es de demanda alta en la zona, ni una que ya está en la sesión', () => {
  const ej = id => ({ varianteId: id, patron: CAT.variantePorId(id).patron, nombre: CAT.variantePorId(id).nombre });
  const hombro = D.registrarDolor({}, { zona: 'hombro', dolor: 8 }, 's1', dia(1));
  const press = { ejercicios: [ej('chest.bench_press_barbell')] };
  const r = D.restriccionesPorDolor(press, hombro, perfil());
  assert.equal(r.length, 1);
  assert.deepEqual(r[0].sustituciones, []); // las demás del patrón también exigen mucho al hombro
  assert.match(r[0].texto, /No hay una variante más suave/);
  const lumbar = D.registrarDolor({}, { zona: 'lumbar', dolor: 8 }, 's1', dia(1));
  const conBarra = Object.assign(perfil(), { barbellRow: true });
  const solo = D.restriccionesPorDolor({ ejercicios: [ej('back.row_barbell')] }, lumbar, conBarra)[0].sustituciones.map(x => x.varianteId);
  assert.ok(solo.includes('back.row_chest_supported_bench') && !solo.includes('back.row_pendlay'));
  const yaEsta = D.restriccionesPorDolor({ ejercicios: [ej('back.row_barbell'), ej('back.row_chest_supported_bench')] }, lumbar, conBarra)[0].sustituciones.map(x => x.varianteId);
  assert.ok(!yaEsta.includes('back.row_chest_supported_bench') && yaEsta.length > 0);
});

/* ---------- registro ---------- */

test('las reglas del dolor están en el registro, y las que no tenían fuente ya no (DEC-073)', () => {
  const REG = require('../js/core-v2/registro.js');
  ['UMBRAL_DOLOR_BANDERA', 'DOLOR_LEVE'].forEach(id => { const r = REG.regla(id); assert.equal(r.estado, 'implementada', id); assert.equal(r.nivel, 'E4', id); });
  assert.ok(fs.existsSync(path.join(__dirname, '..', '..', 'docs', 'decisions', 'DEC-073.md')));
});
