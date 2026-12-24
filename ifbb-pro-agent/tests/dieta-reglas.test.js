/* Reglas de la dieta de DEC-062: ritmo, déficit máximo, proteína, reparto elegido, señales de comer muy poco y bajo peso. */
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../js/engine.js');
const K = require('../js/knowledge.js');
const PERFIL = require('../js/core-v2/pantallas/perfil.js');

const HOY = '2026-12-23';
const BASE = { name: 'X', sex: 'M', age: 30, heightCm: 180, weightKg: 85, bodyFatPct: 20, activity: 'moderate', level: 'intermediate', division: 'general_m', goal: 'cut', daysPerWeek: 4 };
const plan = (datos, ajuste) => E.buildPlan(Object.assign({}, BASE, datos), HOY, ajuste);
const conSenales = (senales, datos) => { const d = E.normalizeProfile(Object.assign({}, BASE, datos)); d.health = Object.assign({}, d.health, { senales }); return E.buildPlan(d, HOY); };

test('ritmo de pérdida: 0,7 % también para principiantes, 0,5 % si es avanzado o ya está magro; una fecha no lo acelera', () => {
  const pct = datos => Math.round(plan(Object.assign({ activity: 'veryhigh' }, datos)).targets.ratePct * 100) / 100;
  assert.equal(pct({ level: 'novice' }), 0.7); assert.equal(pct({ level: 'intermediate' }), 0.7);
  assert.equal(pct({ level: 'advanced' }), 0.5); assert.equal(pct({ level: 'novice', bodyFatPct: 10 }), 0.5);
  assert.equal(pct({ level: 'novice', targetDate: '2027-01-20' }), 0.7); assert.equal(pct({ level: 'advanced', targetDate: '2027-01-20' }), 0.5);
  assert.equal(plan({ activity: 'veryhigh', targetDate: '2027-01-20' }).targets.dateFeasible, false);
});

test('DEC-066: el ritmo suave baja 0,5 % por semana, y quien no elige sigue igual', () => {
  const alto = { weightKg: 104, heightCm: 188, bodyFatPct: 17.8, activity: 'moderate', division: 'mens_physique' }, normal = plan(alto), suave = plan(Object.assign({ ritmo: 'suave' }, alto));
  assert.equal(normal.input.ritmo, 'normal'); assert.deepEqual(plan(Object.assign({ ritmo: 'normal' }, alto)), normal); [undefined, '', 'rapido', 'toString', 0.9].forEach(ritmo => assert.equal(plan({ ritmo }).input.ritmo, 'normal'));
  assert.equal(Math.round(-normal.nutrition.delta), 801); assert.equal(Math.round(-suave.nutrition.delta), 572); assert.equal(suave.targets.ratePct, 0.5);
  assert.equal(suave.nutrition.protein, normal.nutrition.protein); assert.equal(suave.targets.targetWeight, normal.targets.targetWeight); assert.ok(suave.targets.weeksNeeded > normal.targets.weeksNeeded);
  // No cambia otras fases ni a quien ya iba con el suave; una fecha tampoco lo acelera.
  [{ goal: 'bulk' }, { goal: 'maintain' }, { level: 'advanced' }, { bodyFatPct: 9 }].forEach(d => { const a = plan(d), b = plan(Object.assign({ ritmo: 'suave' }, d)); assert.deepEqual([b.nutrition, b.targets], [a.nutrition, a.targets], JSON.stringify(d)); });
  const fecha = plan({ ritmo: 'suave', activity: 'veryhigh', targetDate: '2027-01-20' }); assert.equal(fecha.targets.ratePct, 0.5); assert.equal(fecha.targets.dateFeasible, false); assert.ok(fecha.warnings.some(w => /por encima del ritmo de tu plan \(0.5/.test(w.text)));
});

test('DEC-066: el aviso de déficit alto solo manda al ritmo suave si con él el déficit baja', () => {
  let si = 0, no = 0;
  [60, 70, 90, 104, 130, 160].forEach(weightKg => ['sedentary', 'light', 'moderate', 'veryhigh'].forEach(activity => ['novice', 'advanced'].forEach(level => ['normal', 'suave'].forEach(ritmo => [15, 35, 50].forEach(bodyFatPct => [0, -150, -300, 200].forEach(ajuste => {
    const d = { weightKg, activity, level, ritmo, bodyFatPct, heightCm: 175 }, n = plan(d, ajuste).nutrition, aviso = n.warnings.find(w => /Cuando pasa de unas 500/.test(w.text)); if (!aviso) return;
    const baja = -plan(Object.assign({}, d, { ritmo: 'suave' }), ajuste).nutrition.delta < -n.delta - 1, manda = /elige el ritmo suave/.test(aviso.text);
    assert.equal(manda, baja, JSON.stringify(d) + ajuste); manda ? si++ : no++;
  }))))));
  assert.ok(si > 0 && no > 0);
});

test('DEC-066: cambiar de ritmo reinicia la cuenta de pesajes desde 100 kcal de cambio (DEC-056) y conserva el ajuste', () => {
  const A = require('../js/ajusteDieta.js'), desde = (weightKg, heightCm, kcal) => {
    const antes = Object.assign({}, BASE, { weightKg, heightCm, activity: 'veryhigh' }), perfil = { data: Object.assign({}, antes, { ritmo: 'suave' }), log: [], ajusteDieta: { kcal: -100, desde: '2026-11-01' } };
    assert.ok(Math.abs(E.buildPlan(perfil.data, HOY, -100).nutrition.calories - E.buildPlan(antes, HOY, -100).nutrition.calories - kcal) <= 1, `cambia ${kcal}`);
    A.alCambiarDatos(perfil, antes, HOY); return [perfil.ajusteDieta.desde, perfil.ajusteDieta.kcal]; };
  assert.deepEqual(desde(60, 165, 132), [HOY, -100]); assert.deepEqual(desde(40, 145, 88), ['2026-11-01', -100]);
});

test('DEC-066: el ritmo se guarda desde el formulario y viaja en el export', () => {
  const { datos } = PERFIL.leerPerfil(Object.assign({}, BASE, { diabetesType: 'none', ritmo: 'suave' }), null); assert.equal(datos.ritmo, 'suave');
  assert.equal(E.exportProfile({ id: 'p', data: datos }).data.ritmo, 'suave'); assert.equal(E.prepareImportedProfile({ data: datos }, HOY, 'n').data.ritmo, 'suave');
});

test('DEC-066: el ejemplo de la taza de arroz sale de la base de USDA', () => {
  const a = require('../js/alimentos.js').find(x => x.id === 'arroz_blanco'), app = require('fs').readFileSync(require('path').join(__dirname, '../js/app.js'), 'utf8');
  assert.equal(a.porcion, '1 taza'); assert.ok(app.includes(`pesa ${a.porcionG} g y tiene unos ${Math.round(a.porcionG * a.carbohidrato / 100 / 5) * 5} g de carbohidratos`));
});

test('el déficit nunca pasa del 25 % del gasto, tampoco con un ajuste, y pasa a avisar por encima de 500 kcal', () => {
  let enTope = 0, avisa = 0, calla = 0;
  [55, 70, 90, 110, 140].forEach(weightKg => ['sedentary', 'moderate', 'veryhigh'].forEach(activity => [12, 25, 40].forEach(bodyFatPct => [0, -400].forEach(ajuste => {
    const n = plan({ weightKg, activity, bodyFatPct, level: 'novice', heightCm: 170 }, ajuste).nutrition;
    assert.ok(-n.delta <= 0.25 * n.tdee + 1, `${weightKg} ${activity} ${bodyFatPct} ${ajuste}: ${n.delta} de ${n.tdee}`);
    if (Math.abs(-n.delta - 0.25 * n.tdee) < 1) enTope++;
    const aviso = n.warnings.some(w => /Cuando pasa de unas 500/.test(w.text));
    if (Math.abs(-n.delta - 500) > 1) assert.equal(aviso, -n.delta > 500, String(n.delta)); aviso ? avisa++ : calla++;
  }))));
  assert.ok(enTope > 0 && avisa > 0 && calla > 0);
  assert.ok(!plan({ goal: 'bulk' }).nutrition.warnings.some(w => /Tu déficit/.test(w.text)));
});

test('el ritmo, las semanas y la fecha salen del déficit que queda después de los límites', () => {
  [{}, { level: 'novice', bodyFatPct: 40, activity: 'light' }, { sex: 'F', division: 'general_w', weightKg: 45, heightCm: 150, bodyFatPct: 32, activity: 'sedentary' }, { targetDate: '2028-06-01' }].forEach(datos => {
    const p = plan(datos), t = p.targets;
    assert.ok(Math.abs(t.rateKg * 7700 / 7 + p.nutrition.delta) <= 7, `${JSON.stringify(datos)}: ${t.rateKg} con ${p.nutrition.delta}`);
    assert.ok(Math.abs(t.weeksNeeded * t.rateKg - Math.abs(t.delta)) < 0.01); assert.ok(Math.abs(t.ratePct - t.rateKg / p.input.weightKg * 100) < 0.01);
    assert.ok(Math.abs((Date.parse(t.estimatedDate) - Date.parse(HOY)) / 86400000 - Math.ceil(t.weeksNeeded * 7)) <= 1);
  });
  // Un ajuste que llega al gasto: el ritmo buscado sigue para comparar los pesajes, pero no se muestra.
  const lleno = plan({}, 2000); assert.equal(lleno.nutrition.delta, 0); assert.equal(lleno.targets.sinDeficit, true); assert.equal(lleno.targets.enMinimo, false, 'el ajuste, no el mínimo: se le sigue preguntando si cumplió');
  // Con un límite de por medio no queda ningún aviso que hable del ritmo sin recortar.
  ['2027-01-20', '2027-09-01', '2029-01-01'].forEach(targetDate => { const q = plan({ sex: 'F', division: 'general_w', weightKg: 60, heightCm: 155, bodyFatPct: 40, activity: 'sedentary', targetDate }); assert.ok(q.targets.warnings.filter(w => /ritmo|fecha/.test(w.text)).length <= 1, targetDate); });
  // El ajuste por pesajes corrige el gasto estimado, no el ritmo buscado.
  assert.equal(plan({}, 100).targets.rateKg, plan({}).targets.rateKg); assert.equal(plan({}, -100).targets.rateKg, plan({}).targets.rateKg);
  // Una fecha que parecía alcanzable deja de serlo si un límite recorta el déficit.
  const justa = { sex: 'F', division: 'general_w', weightKg: 60, heightCm: 155, bodyFatPct: 40, activity: 'sedentary', targetBf: 33 };
  const semanas = plan(Object.assign({ activity: 'veryhigh' }, justa, { activity: 'veryhigh' })).targets.weeksNeeded, fecha = new Date(Date.parse(HOY) + (semanas + 1) * 7 * 86400000).toISOString().slice(0, 10);
  const p = plan(Object.assign({}, justa, { targetDate: fecha }));
  assert.equal(p.targets.dateFeasible, false); assert.ok(p.targets.warnings.some(w => /fecha realista/.test(w.text)));
  // Sin déficit posible: ni ritmo, ni fecha, ni avisos que los nombren.
  const cero = plan({ sex: 'F', division: 'general_w', heightCm: 145, bodyFatPct: 35, weightKg: 40, activity: 'sedentary', targetDate: '2027-01-10' });
  assert.equal(cero.targets.dateFeasible, false); assert.equal(cero.targets.sinDeficit, true); assert.equal(cero.targets.enMinimo, true); assert.equal(cero.targets.rateKg, 0); assert.ok(!cero.warnings.some(w => /ritmo/i.test(w.text)), JSON.stringify(cero.warnings));
});

test('la proteína mínima se cuenta sobre el peso meta, y sin mucha grasa no cambia', () => {
  const alta = plan({ weightKg: 120, bodyFatPct: 42, targetBf: 25 });
  assert.equal(alta.nutrition.protein, Math.round(Math.max(2.7 * alta.metrics.lbm, 1.8 * alta.targets.targetWeight))); assert.ok(alta.nutrition.protein < 1.8 * 120);
  const lejos = plan({ weightKg: 120, bodyFatPct: 42, targetBf: 38 }); assert.equal(lejos.nutrition.protein, Math.round(1.8 * lejos.targets.targetWeight), 'con una meta cercana manda el peso meta');
  const media = plan({}); assert.equal(media.nutrition.protein, Math.round(2.7 * media.metrics.lbm));
});

test('el usuario elige más carbohidrato o más grasa, y de 3 a 6 comidas; las calorías y la proteína no cambian', () => {
  const eq = plan({}).nutrition, carb = plan({ prefMacro: 'carbohidrato' }).nutrition, grasa = plan({ prefMacro: 'grasa' }).nutrition;
  [carb, grasa].forEach(n => { assert.equal(n.calories, eq.calories); assert.equal(n.protein, eq.protein); });
  assert.ok(carb.carbs > eq.carbs && eq.carbs > grasa.carbs); assert.ok(carb.fat < eq.fat && eq.fat < grasa.fat);
  assert.deepEqual([carb.fatPct, eq.fatPct, grasa.fatPct], [20, 25, 30]);
  assert.equal(plan({ prefMacro: 'toString' }).input.prefMacro, 'equilibrio');
  // El barrido no deja la grasa por debajo de 0,5 g/kg al elegir carbohidrato, ni carbohidrato negativo al elegir grasa.
  [50, 85, 130].forEach(weightKg => [15, 40].forEach(bodyFatPct => ['sedentary', 'veryhigh'].forEach(activity => ['carbohidrato', 'grasa'].forEach(prefMacro => {
    const n = plan({ weightKg, bodyFatPct, activity, prefMacro }).nutrition;
    assert.ok(n.carbs >= 0 && Math.abs(n.protein * 4 + n.carbs * 4 + n.fat * 9 - n.calories) <= 12, `${weightKg} ${bodyFatPct} ${activity} ${prefMacro}`);
    if (prefMacro === 'carbohidrato') assert.ok(n.fat >= 0.5 * weightKg - 1);
  }))));
  [3, 4, 5, 6].forEach(c => { const n = plan({ comidas: String(c) }).nutrition; assert.equal(n.meals, c); assert.ok(Math.abs(n.proteinPerMeal * c - n.protein) <= c); });
  ['2', '9', '', undefined].forEach(c => assert.equal(plan({ comidas: c }).nutrition.meals, 4));
});

test('las señales de comer muy poco detienen el déficit: una de las fuertes o dos cualesquiera', () => {
  const fuertes = E.SENALES.filter(s => s.fuerte && !s.sexo).map(s => s.id), otras = E.SENALES.filter(s => !s.fuerte).map(s => s.id);
  const detenido = p => !!p.pausaDeficit;
  fuertes.forEach(s => assert.equal(detenido(conSenales([s])), true, s)); otras.forEach(s => assert.equal(detenido(conSenales([s])), false, s));
  assert.equal(detenido(conSenales(otras.slice(0, 2))), true); assert.equal(detenido(conSenales([])), false); assert.equal(detenido(conSenales(['inventada', 'otra'])), false);
  assert.equal(detenido(conSenales(['regla'])), false, 'no vale en un perfil de hombre'); assert.equal(detenido(conSenales(['regla'], { sex: 'F', division: 'general_w' })), true);
  const p = conSenales(['mareo']);
  assert.equal(p.nutrition.calories, p.nutrition.tdee); assert.equal(p.nutrition.warnings[0].level, 'danger'); assert.match(p.nutrition.warnings[0].text, /médico o nutricionista/);
  assert.equal(p.targets.targetWeight, 85); assert.ok(p.sourcesUsed.includes('IOC_REDS')); p.sourcesUsed.forEach(id => assert.ok(K.SOURCES[id], id));
  ['bulk', 'maintain'].forEach(goal => assert.equal(detenido(conSenales(['mareo'], { goal })), false, goal));
  // Un ajuste guardado no lo vuelve a poner en déficit.
  const d = E.normalizeProfile(BASE); d.health.senales = ['mareo']; assert.equal(E.buildPlan(d, HOY, -300).nutrition.delta, 0);
});

test('con bajo peso no hay déficit', () => {
  const imc = v => plan({ weightKg: v * 1.8 * 1.8, bodyFatPct: 14 });
  assert.equal(imc(18.4).pausaDeficit.motivo, 'imc'); assert.equal(imc(18.4).nutrition.delta, 0); assert.equal(imc(18.6).pausaDeficit, null); assert.ok(imc(18.6).nutrition.delta < 0);
  assert.ok(imc(18.4).targets.targetWeight >= imc(18.4).input.weightKg, 'ni una meta de peso más baja');
  assert.equal(plan({ weightKg: 18 * 3.24, bodyFatPct: 25, targetBf: 10 }).targets.targetBf, 25, 'ni una meta de grasa que contradiga el mantenimiento');
  // También con el promedio de los últimos pesajes, aunque el perfil diga otra cosa, y en cualquier objetivo un ajuste guardado no crea un déficit.
  const con = (goal, ajuste, reciente) => E.buildPlan(Object.assign({}, BASE, { goal, weightKg: 62, bodyFatPct: 14 }), HOY, ajuste, reciente);
  assert.equal(con('cut', 0, 59).pausaDeficit.motivo, 'imc'); assert.equal(con('cut', 0, 61).pausaDeficit, null); assert.equal(con('cut', 0, null).pausaDeficit, null);
  assert.ok(con('maintain', -400, 61).nutrition.delta < 0); assert.equal(con('maintain', -400, 59).nutrition.delta, 0);
  assert.ok(con('bulk', -900, 59).nutrition.delta >= -1); assert.ok(con('bulk', -900, 61).nutrition.delta < -100); assert.ok(con('maintain', 200, 59).nutrition.delta > 190);
  assert.ok(!con('cut', 0, 59).nutrition.timing.some(t => /Pésate/.test(t)));
});

test('las señales son datos de salud: no salen en el export, no entran por un archivo y sobreviven a editar el perfil', () => {
  const datos = E.normalizeProfile(BASE); datos.health = Object.assign({}, datos.health, { senales: ['mareo'] });
  assert.doesNotMatch(JSON.stringify(E.exportProfile({ id: 'p', data: datos })), /mareo|senales/);
  const r = E.prepareImportedProfile({ data: datos }, HOY, 'n'); assert.equal(r.droppedHealth, true); assert.ok(!('senales' in r.data.health));
  const campos = Object.assign({}, BASE, { diabetesType: 'none', prefMacro: 'grasa', comidas: '5' });
  const guardado = PERFIL.leerPerfil(campos, datos).datos;
  assert.deepEqual(guardado.health.senales, ['mareo']); assert.equal(guardado.prefMacro, 'grasa'); assert.equal(guardado.comidas, 5);
});
