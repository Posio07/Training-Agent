/* Dieta que se ajusta con los pesajes (DEC-056): la app propone, el usuario confirma. */
const test = require('node:test');
const assert = require('node:assert/strict');
const A = require('../js/ajusteDieta.js');
const E = require('../js/engine.js');
const ALM = require('../js/core-v2/almacen.js');

const HOY = '2026-12-20';
const fecha = atras => new Date(Date.parse(HOY) - atras * 86400000).toISOString().slice(0, 10);
const DATOS = { name: 'X', sex: 'M', age: 30, heightCm: 180, weightKg: 90, bodyFatPct: 20, activity: 'high', level: 'intermediate', division: 'general_m', goal: 'cut', targetBf: 12 }; // con esta actividad queda margen hasta el déficit máximo
// `ritmo` en kg por semana, terminando hoy en 90 kg. `dias`: cuántos días de pesajes diarios. Con la dieta cumplida y la cintura igual (DEC-062).
const perfil = (ritmo, datos, dias = 28, extra) => Object.assign({ id: 'p', createdAt: '2026-01-01', data: E.normalizeProfile(Object.assign({}, DATOS, datos)), log: Array.from({ length: dias }, (_, i) => ({ date: fecha(i), weightKg: 90 - ritmo * i / 7, waistCm: 92 })), cumplimiento: Object.fromEntries(Array.from({ length: 28 }, (_, i) => [fecha(i), 'si'])) }, extra);
const cal = (p, kcal) => E.buildPlan(p.data, HOY, kcal).nutrition.calories;

test('definición: pierde menos de la mitad de lo previsto → propone 100 menos; en ritmo → nada; más de 1 % por semana → 100 más', () => {
  const lento = perfil(-0.1), r = A.proponer(lento, HOY); // previsto: 0,63 kg por semana
  assert.deepEqual([r.tipo, r.a - r.de, r.kcal], ['propuesta', -100, -100]);
  assert.equal(A.proponer(perfil(-0.35), HOY).tipo, 'en-ritmo');
  // Avisa si el déficit que resulta pasa de 500 kcal, y solo entonces.
  const tdee = E.buildPlan(lento.data, HOY).nutrition.tdee;
  assert.ok(tdee - r.a > 500); assert.equal(r.deficitAlto, tdee - r.a);
  assert.equal(A.proponer(perfil(0.6, { goal: 'maintain' }), HOY).deficitAlto, null);
  assert.equal(A.proponer(perfil(-0.85), HOY).tipo, 'en-ritmo');
  const rapido = A.proponer(perfil(-1.2), HOY);
  assert.deepEqual([rapido.tipo, rapido.a - rapido.de, rapido.kcal], ['propuesta', 100, 100]);
  assert.equal(A.proponer(perfil(0.4), HOY).a - A.proponer(perfil(0.4), HOY).de, -100, 'si sube de peso en definición, baja');
});

test('volumen y mantenimiento usan sus propias reglas', () => {
  const bulk = r => A.proponer(perfil(r, { goal: 'bulk', targetBf: 25 }), HOY); // previsto: 0,315 kg por semana
  assert.equal(bulk(0.8).a < bulk(0.8).de, true); assert.equal(bulk(0.3).tipo, 'en-ritmo'); assert.equal(bulk(-0.1).a > bulk(-0.1).de, true);
  const man = r => A.proponer(perfil(r, { goal: 'maintain' }), HOY);
  assert.equal(man(0.6).a - man(0.6).de, -100); assert.equal(man(-0.6).a - man(-0.6).de, 100); assert.equal(man(0.3).tipo, 'en-ritmo');
});

test('hacen falta 2 semanas de pesajes con la dieta actual, y que el último sea reciente', () => {
  const man = { goal: 'maintain' };
  assert.equal(A.proponer(perfil(0.6, man, 13), HOY).tipo, 'faltan-pesajes');
  assert.equal(A.proponer(perfil(0.6, man, 14), HOY).tipo, 'propuesta');
  assert.equal(A.proponer(perfil(0, {}, 30, { createdAt: fecha(10) }), HOY).tipo, 'faltan-pesajes', 'los pesajes de antes del perfil no cuentan');
  assert.equal(A.proponer(perfil(0, {}, 30, { ajusteDieta: { kcal: -100, desde: fecha(10) } }), HOY).tipo, 'faltan-pesajes', 'ni los de antes del último ajuste');
  const viejo = perfil(0, {}, 30); viejo.log = viejo.log.slice(8);
  assert.equal(A.proponer(viejo, HOY).tipo, 'pesaje-viejo');
  const escaso = perfil(0, {}, 28); escaso.log = escaso.log.filter((_, i) => i % 7 === 0);
  assert.equal(A.proponer(escaso, HOY).tipo, 'faltan-pesajes', 'un pesaje por semana no alcanza');
});

test('proponer nunca cambia nada: ni el perfil ni las calorías, hasta aplicar', () => {
  const p = perfil(0), antes = JSON.stringify(p), de = cal(p, A.estado(p).kcal);
  const r = A.proponer(p, HOY);
  assert.equal(JSON.stringify(p), antes); assert.equal(cal(p, A.estado(p).kcal), de);
  A.aplicar(p, r, HOY);
  assert.deepEqual(p.ajusteDieta, { kcal: -100, desde: HOY }); assert.equal(cal(p, A.estado(p).kcal), r.a);
  assert.equal(A.proponer(p, HOY).tipo, 'faltan-pesajes', 'después de aplicar empieza otra cuenta de 2 semanas');
  A.quitar(p, HOY); assert.equal(cal(p, A.estado(p).kcal), de);
});

test('nunca pasa del piso (gasto en reposo) ni del déficit máximo, por más ajustes seguidos que se acepten', () => {
  [{}, { activity: 'sedentary' }, { activity: 'veryhigh' }, { level: 'novice' }, { goal: 'maintain' }, { goal: 'maintain', activity: 'veryhigh' }, { goal: 'maintain', activity: 'sedentary' }, { goal: 'bulk', targetBf: 25 }, { goal: 'bulk', activity: 'veryhigh' }].forEach(datos => {
    const p = perfil(1.5, datos); // sube rápido: siempre toca bajar
    const inicio = cal(p, 0); let r, vueltas = 0;
    while ((r = A.proponer(p, HOY)).tipo === 'propuesta' && vueltas < 60) {
      A.aplicar(p, r, HOY); p.ajusteDieta.desde = '2026-01-01'; vueltas++;
      const plan = E.buildPlan(p.data, HOY, p.ajusteDieta.kcal);
      assert.ok(Math.abs(plan.nutrition.calories - r.a) <= 1, 'lo aplicado es lo que se propuso');
      assert.ok(plan.nutrition.calories >= Math.floor(plan.metrics.bmr), `${JSON.stringify(datos)}: bajo el gasto en reposo`);
      assert.ok(plan.metrics.tdee - plan.nutrition.calories <= 0.25 * plan.metrics.tdee + 1, `${JSON.stringify(datos)}: déficit de más`);
    }
    assert.equal(r.tipo, 'tope', JSON.stringify(datos));
    // Lo guardado es lo que de verdad bajó: no queda un ajuste escondido detrás del piso.
    if (vueltas) assert.ok(Math.abs(p.ajusteDieta.kcal - (cal(p, p.ajusteDieta.kcal) - inicio)) <= vueltas, `${JSON.stringify(datos)}: ${p.ajusteDieta.kcal}`);
  });
});

test('desde el piso, subir mueve las calorías y guarda solo eso; en definición nunca pasa del gasto', () => {
  const p = perfil(-1.5, { activity: 'sedentary', level: 'novice' });
  const plan = E.buildPlan(p.data, HOY, 0); assert.equal(plan.nutrition.calories, Math.round(plan.metrics.bmr), 'arranca en el piso');
  const r = A.proponer(p, HOY);
  assert.deepEqual([r.tipo, r.a - r.de, r.kcal], ['propuesta', 100, 100]);
  A.aplicar(p, r, HOY); assert.equal(cal(p, p.ajusteDieta.kcal), r.a);
  // Aceptando subidas seguidas llega al gasto y se detiene, y cambiar el nivel no la convierte en un superávit.
  p.ajusteDieta.desde = '2026-01-01'; let q, vueltas = 0;
  while ((q = A.proponer(p, HOY)).tipo === 'propuesta' && vueltas++ < 60) { A.aplicar(p, q, HOY); p.ajusteDieta.desde = '2026-01-01'; }
  assert.equal(q.tipo, 'tope-arriba');
  ['novice', 'intermediate', 'advanced'].forEach(level => { const n = E.buildPlan(Object.assign({}, p.data, { level }), HOY, p.ajusteDieta.kcal).nutrition; assert.ok(n.calories <= n.tdee, level); });
});

test('si un límite tapa parte del ajuste guardado, igual propone en la dirección correcta', () => {
  // Aceptó -200 y después el ritmo previsto creció: el déficit máximo ya tapa el ajuste. Pierde rápido: toca subir.
  const p = perfil(-1.6, { level: 'novice', bodyFatPct: 30, activity: 'light', weightKg: 100 }, 21, { ajusteDieta: { kcal: -200, desde: '2026-01-01' } });
  const n = E.buildPlan(p.data, HOY, -200).nutrition; assert.ok(n.calories > cal(p, 0) - 200, 'el límite tapa parte');
  const r = A.proponer(p, HOY); assert.equal(r.tipo, 'propuesta'); assert.equal(r.a - r.de, 100);
  A.aplicar(p, r, HOY); assert.equal(cal(p, p.ajusteDieta.kcal), r.a);
  // Al revés: un ajuste de más queda tapado por el gasto. No baja de peso: toca bajar.
  const q = perfil(0, { level: 'advanced' }, 28, { ajusteDieta: { kcal: 900, desde: '2026-01-01' } });
  const s = A.proponer(q, HOY); assert.equal(s.tipo, 'propuesta'); assert.equal(s.a - s.de, -100);
  A.aplicar(q, s, HOY); assert.equal(cal(q, q.ajusteDieta.kcal), s.a);
});

test('hasta 1 % por semana no se propone comer más', () => {
  [14, 21, 28].forEach(d => assert.equal(A.proponer(perfil(-0.89, { level: 'novice' }, d), HOY).tipo, 'en-ritmo', `${d} días`)); // previsto: 0,63
  assert.equal(A.proponer(perfil(-1.2, { level: 'novice' }), HOY).tipo, 'propuesta');
});

test('en volumen, una meta que nace por debajo del peso no cuenta como alcanzada', () => {
  const p = perfil(-0.4, { goal: 'bulk', targetBf: 0 }); // 20 % de grasa: el techo por defecto es 15 %
  assert.ok(E.buildPlan(p.data, HOY).targets.delta < 0);
  const r = A.proponer(p, HOY); assert.equal(r.tipo, 'propuesta'); assert.ok(r.a > r.de);
});

test('menor de edad, bajo peso o meta alcanzada: no propone', () => {
  assert.equal(A.proponer(perfil(0, { age: 17 }), HOY).tipo, 'menor');
  assert.equal(A.proponer(perfil(0, { targetBf: 20 }), HOY).tipo, 'meta', 'ya está en la meta');
  const flaco = (ritmo, goal) => A.proponer(perfil(ritmo, { heightCm: 222, targetBf: 10, goal }), HOY).tipo; // IMC 18,3
  assert.equal(flaco(0, 'cut'), 'deficit-en-pausa', 'DEC-062: ya come lo que gasta');
  assert.equal(flaco(0.6, 'maintain'), 'bajo-peso');
  assert.equal(flaco(-0.6, 'maintain'), 'propuesta', 'con bajo peso, subir sí');
});

test('"Ahora no" calla la propuesta una semana y no toca las calorías', () => {
  const p = perfil(0); A.ahoraNo(p, HOY);
  assert.equal(p.ajusteDieta.kcal, 0); assert.equal(A.proponer(p, HOY).tipo, 'en-pausa');
  p.ajusteDieta.ahoraNo = fecha(7); assert.equal(A.proponer(p, HOY).tipo, 'propuesta');
});

test('cambiar los datos: otro objetivo borra el ajuste; un cambio grande de calorías reinicia la cuenta; uno chico no', () => {
  const con = cambios => { const p = perfil(0, {}, 21, { ajusteDieta: { kcal: -200, desde: '2026-10-01' } }); const antes = p.data; p.data = E.normalizeProfile(Object.assign({}, p.data, cambios)); A.alCambiarDatos(p, antes, HOY); return p.ajusteDieta; };
  assert.deepEqual(con({ goal: 'bulk' }), { kcal: 0, desde: HOY });
  assert.deepEqual(con({ activity: 'moderate' }), { kcal: -200, desde: HOY });
  assert.deepEqual(con({ weightKg: 89.5 }), { kcal: -200, desde: '2026-10-01' });
});

test('sin ajuste, las calorías son las de siempre; el ajuste se guarda en el dispositivo y no se exporta', () => {
  ['cut', 'bulk', 'maintain'].forEach(goal => { const p = perfil(0, { goal }); assert.deepEqual(E.buildPlan(p.data, HOY, 0), E.buildPlan(p.data, HOY)); });
  const p = perfil(0, {}, 3, { ajusteDieta: { kcal: -100, desde: HOY } });
  assert.deepEqual(ALM.leerPerfil(p).ajusteDieta, { kcal: -100, desde: HOY });
  assert.equal(ALM.leerPerfil(Object.assign({}, p, { ajusteDieta: { kcal: 'x' } })).ajusteDieta, null);
  assert.ok(!('ajusteDieta' in E.exportProfile(p)));
});

test('DEC-062: en definición, bajar pide 4 semanas, la dieta cumplida y la cintura sin bajar; subir sigue en 2', () => {
  const tipo = (cambio, ritmo = 0, dias = 28) => { const p = perfil(ritmo, {}, dias); cambio(p); return A.proponer(p, HOY).tipo; };
  assert.equal(tipo(() => {}), 'propuesta');
  assert.equal(tipo(() => {}, 0, 27), 'esperar'); assert.equal(tipo(() => {}, 0, 14), 'esperar');
  assert.equal(tipo(() => {}, -1.2, 14), 'propuesta', 'comer más no espera'); assert.equal(tipo(p => { p.cumplimiento = {}; }, -1.2, 14), 'propuesta');
  assert.equal(tipo(p => { p.log = p.log.filter((_, i) => i < 14 || i >= 21); }), 'esperar', 'una semana sin pesajes');
  // Respuestas: hacen falta 20 de 28 y un 80 % de cumplimiento.
  const responder = lista => p => { p.cumplimiento = Object.fromEntries(lista.map((v, i) => [fecha(i), v])); };
  const n = (v, k) => Array(k).fill(v);
  assert.equal(tipo(responder(n('si', 19))), 'falta-cumplimiento'); assert.equal(tipo(responder(n('si', 20))), 'propuesta');
  assert.equal(tipo(responder(n('si', 16).concat(n('no', 4)))), 'propuesta'); assert.equal(tipo(responder(n('si', 15).concat(n('no', 5)))), 'sin-cumplir');
  assert.equal(tipo(responder(n('medio', 28))), 'sin-cumplir');
  assert.equal(tipo(p => { p.cumplimiento = Object.fromEntries(n('si', 28).map((v, i) => [fecha(i + 28), v])); }), 'falta-cumplimiento', 'las de antes no cuentan');
  // Cintura.
  const cintura = medidas => p => { p.log.forEach((x, i) => { x.waistCm = medidas[i] || null; }); };
  assert.equal(tipo(cintura({})), 'falta-cintura'); assert.equal(tipo(cintura({ 0: 90, 13: 90 })), 'falta-cintura');
  assert.equal(tipo(cintura({ 0: 90, 14: 90 })), 'propuesta'); assert.equal(tipo(cintura({ 0: 90, 20: 90.5 })), 'propuesta');
  assert.equal(tipo(cintura({ 0: 90, 20: 91 })), 'cintura-baja'); assert.equal(tipo(cintura({ 0: 92, 20: 90 })), 'propuesta', 'si sube, no frena');
  // Solo en definición.
  const man = perfil(0.6, { goal: 'maintain' }, 14); man.cumplimiento = {}; assert.equal(A.proponer(man, HOY).tipo, 'propuesta');
});

test('DEC-062: la respuesta del día se cambia y se quita, se guarda en el dispositivo y no se exporta', () => {
  const p = perfil(0, {}, 3, { cumplimiento: { [fecha(61)]: 'si', [fecha(60)]: 'si' } });
  A.anotarCumplimiento(p, HOY, 'no', HOY); assert.deepEqual(p.cumplimiento, { [fecha(60)]: 'si', [HOY]: 'no' }, 'las de más de 60 días se borran');
  A.anotarCumplimiento(p, HOY, 'si', HOY); assert.equal(p.cumplimiento[HOY], 'si');
  assert.equal(ALM.leerPerfil(p).cumplimiento[HOY], 'si'); assert.deepEqual(ALM.leerPerfil(Object.assign({}, p, { cumplimiento: 'x' })).cumplimiento, {});
  assert.ok(!('cumplimiento' in E.exportProfile(p)));
  A.anotarCumplimiento(p, HOY, 'si', HOY); assert.ok(!(HOY in p.cumplimiento), 'tocar la misma la quita');
});

test('DEC-062: cruzar el bajo peso con los pesajes detiene el déficit y reinicia la cuenta, y volver también', () => {
  const datos = { heightCm: 180, weightKg: 62, bodyFatPct: 14, targetBf: 8 }, log = kg => Array.from({ length: 28 }, (_, i) => ({ date: fecha(i), weightKg: kg, waistCm: 80 }));
  const p = perfil(0, datos, 28, { log: log(59) }); assert.equal(A.proponer(p, HOY).tipo, 'deficit-en-pausa');
  p.log.push({ date: '2027-06-01', weightKg: 75 }); assert.equal(A.proponer(p, HOY).tipo, 'deficit-en-pausa', 'un pesaje con fecha futura no la quita');
  const otro = perfil(0, datos, 28, { log: log(62), ajusteDieta: { kcal: 0, desde: '2026-10-01' } });
  otro.log = log(59); A.alCambiarDatos(otro, otro.data, HOY, log(62)); assert.equal(otro.ajusteDieta.desde, HOY);
  otro.ajusteDieta.desde = '2026-10-01'; otro.log = log(62); A.alCambiarDatos(otro, otro.data, HOY, log(59)); assert.equal(otro.ajusteDieta.desde, HOY);
  otro.ajusteDieta.desde = '2026-10-01'; A.alCambiarDatos(otro, otro.data, HOY, log(62.2)); assert.equal(otro.ajusteDieta.desde, '2026-10-01', 'un pesaje normal no la reinicia');
});
