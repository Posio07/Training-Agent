/* Tests de las pantallas del núcleo v2, paso 3.6 (perfil y plan): el HTML y la lectura de campos como funciones puras. El recorrido
 * en el navegador está en tests/e2e-pantallas.js. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const P = require('../js/core-v2/pantallas/perfil.js');
const E = require('../js/core-v2/pantallas/entreno.js');
const PLAN = require('../js/core-v2/plan.js');
const AVISO = require('../js/core-v2/aviso.js');
const CAT = require('../js/core-v2/catalogo.js');

const campos = o => Object.assign({ name: 'Ana', sex: 'F', age: '30', heightCm: '165', weightKg: '60', level: 'intermediate', daysPerWeek: '4', division: 'bikini_w', goal: 'cut', activity: 'moderate' }, o);
const apretado = { sex: 'M', level: 'advanced', daysPerWeek: 3, division: 'classic_m', goal: 'bulk', tiempoDisponibleMin: 45 };
const holgado = { sex: 'F', level: 'novice', daysPerWeek: 3, division: 'bikini_w', goal: 'maintain', tiempoDisponibleMin: 120 };
const guardado = (d, id) => PLAN.crearPlan(d, { id: id || 'p1', ahora: '2026-11-09' });

/* ---------- Perfil ---------- */

test('el formulario trae los campos nuevos: tiempo general y por día, y tres selectores de ejercicios prioritarios sin los funcionales', () => {
  const h = P.htmlPerfil(null);
  assert.match(h, /name="tiempoDisponibleMin"/);
  assert.equal((h.match(/name="tiempoDia_\d"/g) || []).length, 6);
  assert.equal((h.match(/<select name="prioritarios"/g) || []).length, 3);
  assert.ok(!/functional\./.test(h.slice(h.indexOf('name="prioritarios"'), h.indexOf('<legend>Objetivo'))), 'los funcionales no se piden como prioritarios');
  assert.match(h, /name="barbellRow"/); assert.match(h, /name="healthGoal"/);
  assert.doesNotMatch(h, /50 min/, 'la bandera ya no cambia el cardio (DEC-050)');
  assert.deepEqual([...h.slice(h.indexOf('name="daysPerWeek"')).matchAll(/<option value="(\d)"[^>]*>\d días/g)].map(m => m[1]), ['2', '3', '4', '5', '6']);
  assert.match(h, /principiante 2-3, intermedio 3-4 y avanzado 4-6 días/);
});

test('al editar, el formulario muestra lo guardado y el tiempo por día solo en los días del split', () => {
  const datos = P.leerPerfil(campos({ daysPerWeek: '3', tiempoDisponibleMin: '60', tiempoDia_1: '40', prioritarios: ['quads.squat_back'] })).datos;
  const h = P.htmlPerfil({ data: datos });
  assert.match(h, /name="tiempoDisponibleMin" type="number"[^>]*value="60"/);
  assert.match(h, /name="tiempoDia_1"[^>]*value="40"/);
  assert.match(h, /data-dia="3" hidden/); assert.ok(!/data-dia="2" hidden/.test(h));
  assert.match(h, /<option value="quads.squat_back" selected>/);
});

test('leerPerfil: tiempo, tiempo por día (solo días del split) y prioritarios sin repetidos, sin vacíos y sin funcionales, hasta 3', () => {
  const r = P.leerPerfil(campos({ daysPerWeek: '3', tiempoDisponibleMin: '60', tiempoDia_0: '30', tiempoDia_4: '99', prioritarios: ['quads.squat_back', '', 'quads.squat_back', 'functional.step_up', 'chest.bench_press_barbell', 'back.pullup', 'x'] }));
  assert.deepEqual(r.errores, []);
  assert.equal(r.datos.tiempoDisponibleMin, 60);
  assert.deepEqual(r.datos.tiempoPorDia, { 0: 30 }); // el día 5 no existe en un split de 3 días
  assert.ok(r.datos.prioritarios.length <= 3 && new Set(r.datos.prioritarios).size === r.datos.prioritarios.length);
  assert.ok(r.datos.prioritarios.includes('quads.squat_back') && !r.datos.prioritarios.includes('functional.step_up') && !r.datos.prioritarios.includes('x'));
  assert.equal(P.leerPerfil(campos({ prioritarios: ['quads.squat_back', 'chest.bench_press_barbell', 'quads.leg_press', 'glutes.hip_thrust'] })).datos.prioritarios.length, 3);
});

test('leerPerfil: un tiempo que no es un número positivo es un error; vacío usa el valor por defecto', () => {
  assert.match(P.leerPerfil(campos({ tiempoDisponibleMin: 'abc' })).errores.join(' '), /tiempo disponible/);
  assert.match(P.leerPerfil(campos({ tiempoDisponibleMin: '-5' })).errores.join(' '), /tiempo disponible/);
  assert.match(P.leerPerfil(campos({ tiempoDia_2: '0x' })).errores.join(' '), /día 3/);
  const ok = P.leerPerfil(campos({ tiempoDisponibleMin: '' }));
  assert.deepEqual(ok.errores, []); assert.equal(ok.datos.tiempoDisponibleMin, undefined);
});

test('leerPerfil conserva las autorizaciones profesionales por zona y descarta la aceptación de sesiones largas (DEC-016: vive en el plan guardado)', () => {
  const primero = P.leerPerfil(campos({ injuryZones: ['knee'] })).datos;
  primero.health.injuries[0].clearanceDate = '2026-10-01';
  const otra = P.leerPerfil(campos({ injuryZones: ['knee'], longSessionAcceptedOn: '2026-10-01' }), primero);
  assert.equal(otra.datos.health.injuries[0].clearanceDate, '2026-10-01');
  assert.ok(!('longSessionAcceptance' in otra.datos) && !('longSessionAcceptedOn' in otra.datos));
});

test('los datos leídos alimentan el plan del núcleo nuevo: el tiempo y los prioritarios llegan al reparto', () => {
  const d = P.leerPerfil(campos({ daysPerWeek: '4', tiempoDisponibleMin: '50', tiempoDia_1: '80', prioritarios: ['quads.squat_back'] })).datos;
  const f = guardado(d);
  assert.deepEqual(f.plan.perfil.minutosPorDia, [50, 80, 50, 50]);
  assert.ok(f.plan.sesiones.some(s => s.ejercicios.some(e => e.varianteId === 'quads.squat_back')));
  assert.deepEqual(f.firma.prioritarios, ['quads.squat_back']);
});

test('los campos nuevos tienen su etiqueta asociada y los errores se anuncian', () => {
  const h = P.htmlPerfil(null);
  assert.match(h, /<label for="tiempoDisponibleMin">/); assert.match(h, /<input id="tiempoDisponibleMin"/);
  for (let i = 0; i < 6; i++) { assert.match(h, new RegExp(`<label for="tiempoDia_${i}">`)); assert.match(h, new RegExp(`id="tiempoDia_${i}"`)); }
  assert.match(h, /id="form-errors" role="alert"/);
});

/* ---------- Plan (Entreno) ---------- */

test('Entreno: una tarjeta por sesión con su botón de empezar, el cardio y las tablas; sin textos rotos', () => {
  const d = P.leerPerfil(campos({})).datos;
  const h = E.htmlEntreno({ datos: d, guardado: guardado(d) });
  assert.equal((h.match(/data-start-session="/g) || []).length, 4);
  assert.match(h, /Cardio/); assert.match(h, /Series semanales por grupo/); assert.match(h, /data-regenerar/);
  assert.ok(!/undefined|NaN|\[object/.test(h));
});

test('Entreno: el día que sigue viene abierto y marcado "Siguiente"; los demás, cerrados', () => {
  const d = P.leerPerfil(campos({})).datos;
  const h = E.htmlEntreno({ datos: d, guardado: guardado(d), siguiente: 2 });
  assert.match(h, /data-toggle-day="2" aria-expanded="true"/);
  assert.match(h, /data-toggle-day="0" aria-expanded="false"/);
  assert.equal((h.match(/Siguiente/g) || []).length, 1);
});

test('Entreno: el aviso único aparece solo si algo no entra, con sus salidas disponibles; más días no se ofrece con 6 días', () => {
  assert.ok(!/data-salida/.test(E.htmlEntreno({ datos: holgado, guardado: guardado(holgado) })));
  const h = E.htmlEntreno({ datos: apretado, guardado: guardado(apretado) });
  assert.match(h, /Esta semana no entra todo lo que pide el plan/);
  ['mas-tiempo', 'mas-dias', 'aceptar'].forEach(s => assert.match(h, new RegExp(`data-salida="${s}"`)));
  const seis = Object.assign({}, apretado, { daysPerWeek: 6 });
  assert.ok(!/data-salida="mas-dias"/.test(E.htmlEntreno({ datos: seis, guardado: guardado(seis) })));
});

test('Entreno: aceptar una sesión la marca y quita el aviso; cambiar los días hace caducar la aceptación', () => {
  const a = guardado(apretado), av = AVISO.construirAviso(a.plan);
  const aceptado = AVISO.aplicarSalida(av.salidas[2], apretado, a, { ahora: '2026-11-09' });
  const h = E.htmlEntreno({ datos: apretado, guardado: aceptado.planGuardado });
  assert.ok(!/data-salida/.test(h)); assert.match(h, /Aceptada con lo que falta/);
  const otros = Object.assign({}, apretado, { daysPerWeek: 4 });
  assert.ok(!/Aceptada con lo que falta/.test(E.htmlEntreno({ datos: otros, guardado: aceptado.planGuardado })));
});

test('Entreno: una versión nueva del motor avisa y ofrece aplicarla, sin regenerar sola', () => {
  const g = guardado(holgado);
  assert.ok(!/data-aplicar-version/.test(E.htmlEntreno({ datos: holgado, guardado: g })));
  const viejo = Object.assign({}, g, { versionMotor: 'core-v1' });
  assert.match(E.htmlEntreno({ datos: holgado, guardado: viejo }), /data-aplicar-version/);
});

test('Entreno: el top set y su back-off salen en toda fase; el nombre de las variantes se escapa', () => {
  const cut = Object.assign({}, holgado, { goal: 'cut' });
  assert.match(E.htmlEntreno({ datos: cut, guardado: guardado(cut) }), /1 top set de/);
  const h0 = E.htmlEntreno({ datos: holgado, guardado: guardado(holgado) });
  assert.match(h0, /1 top set de 4-6, \d back-off de/); assert.match(h0, /Back-off \(con menos peso\)/); assert.doesNotMatch(h0, /undefined|NaN/);
  const sucio = JSON.parse(JSON.stringify(guardado(holgado))); sucio.plan.sesiones[0].ejercicios[0].nombre = '<img src=x onerror=alert(1)>';
  const h = E.htmlEntreno({ datos: holgado, guardado: sucio });
  assert.ok(!h.includes('<img src=x') && h.includes('&lt;img src=x'));
});

test('Entreno: el cardio muestra la meta de 150 min, y con la bandera de salud aparecen los funcionales; avisos del plan en lenguaje simple', () => {
  const d = Object.assign({}, holgado, { goal: 'cut', healthGoal: true });
  const h = E.htmlEntreno({ datos: d, guardado: guardado(d) });
  assert.match(h, /150 min por semana, en 3 sesiones o más/); assert.match(h, /consulta a un médico/); assert.match(h, /búlgara/i);
  const conAviso = E.avisosDelPlan({ avisos: { seguridad: [{ varianteId: 'quads.squat_back' }], prioritariosSinLugar: ['quads.leg_press'], funcionalesSinLugar: [{ sesion: 'Día 2', varianteId: 'functional.step_up', motivo: 'no cabe en el tiempo de la sesión' }] } });
  assert.equal(conAviso.length, 3); conAviso.forEach(x => assert.ok(!/undefined|\[object/.test(x)));
});

const DIA = /<div class="session(?: session-next)?">/; // donde empieza la tarjeta de cada día

test('Entreno: la cabecera del día dice cuánto usa, de cuánto y cuánto sobra, con los mismos minutos redondeados', () => {
  const g = JSON.parse(JSON.stringify(guardado(holgado)));
  [[57.4, 60], [59, 60], [60, 60]].forEach(([minutos, capacidadMin], i) => Object.assign(g.plan.sesiones[i], { minutos, capacidadMin }));
  const dias = E.htmlEntreno({ datos: holgado, guardado: g }).split(DIA).slice(1);
  assert.match(dias[0], /<b>~57<\/b> de 60 min/); assert.match(dias[0], /sobran 3 min/);
  assert.match(dias[1], /<b>~59<\/b> de 60 min/); assert.match(dias[1], /sobra 1 min/);
  assert.match(dias[2], /<b>~60<\/b> de 60 min/); assert.ok(!/sobra/.test(dias[2]), 'sin margen no se dice que sobra');
});

test('Entreno: no dice que sobra tiempo en los días que el aviso propone alargar, aunque la sesión esté aceptada; si alargar no es una salida, sí lo dice', () => {
  const sobra = dia => (dia.match(/sobran? \d+ min/) || [null])[0];
  const dias = (d, g) => E.htmlEntreno({ datos: d, guardado: g }).split(DIA).slice(1);
  // Dos días con minutos libres: uno que el aviso incluye en "Más tiempo en esos días" y otro que no.
  const d = { sex: 'M', level: 'intermediate', daysPerWeek: 5, division: 'general_m', goal: 'cut', laggingMuscles: ['quads', 'hamstrings', 'glutes'], tiempoDisponibleMin: 50 };
  const g = guardado(d), salida = AVISO.construirAviso(g.plan).salidas.find(x => x.id === 'mas-tiempo');
  const libres = g.plan.sesiones.map(s => s.capacidadMin - s.minutos);
  assert.ok(salida.disponible && salida.sesiones.some(i => libres[i] > 0), 'el aviso propone alargar un día que tiene minutos libres');
  assert.ok(libres.some((n, i) => n > 1 && !salida.sesiones.includes(i)), 'y hay otro día con minutos libres fuera del aviso');
  const comprobar = h => g.plan.sesiones.forEach((s, i) => assert.equal(sobra(h[i]), salida.sesiones.includes(i) || libres[i] === 0 ? null : libres[i] === 1 ? 'sobra 1 min' : `sobran ${libres[i]} min`, s.nombre));
  comprobar(dias(d, g));
  comprobar(dias(d, AVISO.aplicarSalida(AVISO.construirAviso(g.plan).salidas.find(x => x.id === 'aceptar'), d, g, { ahora: '2026-11-14' }).planGuardado));
  // Si el problema es solo el tope de series por sesión, alargar no es una salida: el aviso no habla de tiempo y los minutos libres se muestran.
  const r1 = { sex: 'M', level: 'intermediate', daysPerWeek: 4, division: 'general_m', goal: 'bulk', laggingMuscles: ['biceps', 'triceps'], tiempoDisponibleMin: 75 };
  const gR1 = guardado(r1), avisoR1 = AVISO.construirAviso(gR1.plan);
  assert.ok(avisoR1.hay && avisoR1.salidas.find(x => x.id === 'mas-tiempo').disponible === false && avisoR1.sesionesAfectadas.length > 0, 'un aviso sin la salida de más tiempo');
  dias(r1, gR1).forEach((h, i) => { const s = gR1.plan.sesiones[i], n = s.capacidadMin - s.minutos; assert.equal(sobra(h), n === 0 ? null : n === 1 ? 'sobra 1 min' : `sobran ${n} min`, s.nombre); });
});

test('Entreno: la leyenda de la barra cuenta las series de cada tipo, suma las del día y solo lista los tipos que el día tiene', () => {
  const tipos = { top: 'top set', compound: 'multiarticular', isolation: 'aislamiento' };
  const leyendas = d => { const g = guardado(d); return E.htmlEntreno({ datos: d, guardado: g }).split(DIA).slice(1).map((h, i) => ({ s: g.plan.sesiones[i], items: [...h.matchAll(/<span class="ley (\w+)">(\d+) ([^<]+)<\/span>/g)].map(m => ({ clase: m[1], n: Number(m[2]), texto: m[3] })) })); };
  const cut = Object.assign({}, holgado, { goal: 'cut' });
  let conTop = 0;
  leyendas(cut).forEach(({ s, items }) => {
    const esperado = { top: 0, compound: 0, isolation: 0 };
    s.ejercicios.forEach(e => { if (e.topSet) esperado.top += 1; esperado[e.tipo === 'multiarticular' ? 'compound' : 'isolation'] += e.series - (e.topSet ? 1 : 0); });
    items.forEach(x => { assert.equal(x.texto, tipos[x.clase], 'cada color con su nombre'); assert.equal(x.n, esperado[x.clase], `${s.nombre}: series de ${x.texto}`); });
    assert.deepEqual(items.map(x => x.clase), Object.keys(tipos).filter(k => esperado[k] > 0), 'solo los tipos presentes, en orden');
    assert.equal(items.reduce((a, x) => a + x.n, 0), s.series, 'la leyenda suma las series del día');
    conTop += esperado.top;
  });
  assert.ok(conTop > 0, 'el plan de definición tiene top sets que contar');
  const sinTop = leyendas(Object.assign({}, holgado, { daysPerWeek: 6 })).filter(({ s }) => !s.ejercicios.some(e => e.topSet));
  assert.ok(sinTop.length > 0, 'hay días sin top set');
  sinTop.forEach(({ items }) => assert.ok(!items.some(x => x.clase === 'top'), 'sin top set, la leyenda no lo nombra'));
});

test('Entreno: "Evidencia por verificar" va debajo del nombre del ejercicio, con su ícono, una vez por ejercicio marcado (DEC-038)', () => {
  const d = P.leerPerfil(campos({})).datos, g = guardado(d);
  const marcados = g.plan.sesiones.flatMap(s => s.ejercicios).filter(e => e.evidenciaPorVerificar);
  assert.ok(marcados.length > 0, 'el plan de prueba tiene ejercicios con la marca');
  const h = E.htmlEntreno({ datos: d, guardado: g });
  const junto = h.match(/<span class="ver"[^>]*><svg class="icon"[^>]*><use href="#icon-lupa"><\/use><\/svg>Evidencia por verificar<\/span>/g) || [];
  assert.equal(junto.length, marcados.length, 'la etiqueta lleva ícono y texto');
  assert.equal((h.match(/Evidencia por verificar/g) || []).length, marcados.length, 'y en ningún otro lugar');
});

/* ---------- Sin duplicar ---------- */

test('las pantallas nuevas no copian lo que se queda en app.js: resumen, dieta, medidas y suplementos', () => {
  const dir = path.join(__dirname, '..', 'js', 'core-v2', 'pantallas');
  fs.readdirSync(dir).forEach(f => {
    const s = fs.readFileSync(path.join(dir, f), 'utf8');
    ['htmlSummary', 'htmlNutrition', 'htmlTargets', 'htmlSupps', 'mealTable'].forEach(n => assert.ok(!s.includes(n), `${f} copia ${n}`));
  });
  assert.ok(CAT.VARIANTES.length > 0);
});

test('DEC-071: el perfil dice que marcar un rezagado no suma series por encima de las del nivel', () => {
  const h = P.htmlPerfil(null);
  assert.match(h, /las series completas de tu nivel/); assert.match(h, /no les suma nada/); assert.doesNotMatch(h, /25 ?%/);
});
