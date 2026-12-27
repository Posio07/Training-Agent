/* Reglas de alimentos (DEC-063): alergias, cambios de proteína y qué se sugiere. */
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../js/comidas.js');
const A = require('../js/alimentos.js');
const E = require('../js/engine.js');
const { leerPerfil } = require('../js/core-v2/pantallas/perfil.js');

const con = (...l) => l.reduce((al, x) => C.marcar(al, x, true), C.alergiasDe({}));
const nada = C.alergiasDe({}), est = (id, al) => C.estado(C.POR_ID[id], al);
const pescaTodo = al => [].concat(...A.map(a => C.cambios({ id: a.id, g: 150 }, al)), ...[15, 40, 90].map(f => C.paraCompletar(f, al)));

test('sin alergias todo se puede anotar y nada pide etiqueta', () => A.forEach(a => assert.equal(C.estado(a, nada), 'si')));

test('con cualquier alergia, nada de lo que se propone la contiene, puede traerla ni tiene la etiqueta sin revisar', () => {
  Object.keys(C.ALERGENOS).forEach(x => {
    const al = con(x), ops = pescaTodo(al); assert.ok(ops.length, x);
    ops.forEach(o => assert.ok(!o.a.alergenos.includes(x) && !o.a.posibles.includes(x) && !o.a.revisarEtiqueta, `${x}: ${o.a.nombre}`));
    A.filter(a => a.alergenos.includes(x)).forEach(a => assert.ok(!C.buscar(a.nombre, al, 999).includes(a), `${x}: ${a.nombre} sale al buscar`));
  });
});

test('mariscos: con unos marcados, los otros no se proponen y se pregunta antes de anotarlos', () => {
  [['crustaceos', 'pulpo', 'moluscos'], ['moluscos', 'camaron', 'crustaceos']].forEach(([marcado, id, otro]) => {
    const al = con(marcado); assert.equal(est(id, al), 'pariente'); assert.ok(C.buscar(C.POR_ID[id].nombre, al).some(a => a.id === id), 'no se quita de más');
    assert.ok(!pescaTodo(al).some(o => o.a.alergenos.includes(otro))); const t = C.alternar(al, 'tolerados', id, true); assert.equal(est(id, t), 'si');
    assert.equal(est(id, C.marcar(C.marcar(t, marcado, false), marcado, true)), 'pariente', 'al marcarlo de nuevo se pregunta otra vez');
  });
  assert.equal(est('tilapia', con('crustaceos')), 'si');
});

test('ningún otro nombre es un plato preparado con más ingredientes', () => {
  ['ropa vieja', 'carne mechada', 'encebollado', 'pollo asado', 'puerco asado', 'natilla', 'tentacion', 'callos'].forEach(x => assert.deepEqual(C.buscar(x, nada).map(a => a.id), [], x));
});

test('celiaquía: nada con gluten sale, y todo producto con etiqueta se revisa', () => {
  const al = con('gluten'), ops = pescaTodo(al); assert.ok(ops.length);
  ops.forEach(o => assert.ok(o.a.gluten === 'no' && !o.a.revisarEtiqueta, o.a.nombre));
  A.filter(a => a.gluten === 'si').forEach(a => { assert.equal(C.estado(a, al), 'no', a.nombre); assert.ok(!C.buscar(a.nombre, al, 999).includes(a), a.nombre); });
  A.filter(a => a.gluten === 'revisar' || (a.gluten !== 'si' && a.revisarEtiqueta)).forEach(a => assert.equal(C.estado(a, al), 'etiqueta', a.nombre));
  ['cebada', 'cerveza', 'salsa_soya', 'pan_blanco'].forEach(id => assert.equal(est(id, al), 'no', id)); // la cebada y la cerveza no tienen trigo
  assert.deepEqual(C.puedeTraer(C.POR_ID.avena_seca, al), ['gluten']); assert.equal(est('avena_seca', C.alternar(al, 'etiquetas', 'avena_seca', true)), 'si');
  // Una avena revisada por otra alergia, antes del diagnóstico, se revisa de nuevo.
  const antes = C.alternar(con('leche'), 'etiquetas', 'avena_seca', true); assert.equal(est('avena_seca', antes), 'si'); assert.equal(est('avena_seca', C.marcar(antes, 'gluten', true)), 'etiqueta');
});

test('el gluten no se puede «tolerar», aunque el trigo sí', () => {
  const al = C.alternar(con('trigo', 'gluten'), 'tolerados', 'pan_blanco', true); assert.equal(est('pan_blanco', al), 'no'); assert.deepEqual(C.impide(C.POR_ID.pan_blanco, al), ['gluten']);
  assert.notEqual(est('pan_blanco', C.alternar(con('trigo'), 'tolerados', 'pan_blanco', true)), 'no');
});

test('sospechar celiaquía no quita ningún alimento y cuenta como dato de salud', () => {
  const al = Object.assign({}, nada, { sospecha: true }); A.forEach(a => assert.equal(C.estado(a, al), 'si'));
  assert.equal(E.healthHasContent({ alergias: al }), true); assert.equal(E.healthHasContent({ alergias: nada }), false);
});

test('un producto con etiqueta pide revisarla aunque no tenga ningún alérgeno anotado', () => {
  assert.equal(est('tocino', con('leche')), 'etiqueta'); assert.equal(est('chocolate_oscuro', con('mani')), 'etiqueta'); assert.equal(est('chocolate_oscuro', C.alternar(con('mani'), 'etiquetas', 'chocolate_oscuro', true)), 'si');
});

test('no se quita de más: lo tolerado vuelve, solo ese, y un alérgeno nuevo borra lo revisado', () => {
  let al = C.alternar(con('nueces'), 'tolerados', 'maranon', true);
  assert.equal(est('almendra', al), 'no'); assert.equal(est('maranon', al), 'etiqueta'); // el paquete puede traer otras nueces
  assert.deepEqual(C.porBuscar(C.POR_ID.maranon, al), ['nueces']);
  // Un queso que ya tolera no vuelve a preguntar por la leche; con otra alergia, solo por la otra.
  const q = C.alternar(con('leche'), 'tolerados', 'queso_blanco', true); assert.equal(est('queso_blanco', q), 'si');
  const q2 = C.alternar(con('leche', 'soya'), 'tolerados', 'queso_blanco', true); assert.equal(est('queso_blanco', q2), 'etiqueta'); assert.deepEqual(C.porBuscar(C.POR_ID.queso_blanco, q2), ['soya']);
  al = C.alternar(al, 'etiquetas', 'maranon', true); assert.equal(est('maranon', al), 'si');
  al = C.marcar(al, 'mani', true); assert.equal(est('maranon', al), 'etiqueta'); assert.deepEqual(al.tolerados, ['maranon']);
  const h = C.marcar(C.alternar(con('leche'), 'tolerados', 'huevo_revuelto', true), 'huevo', true); assert.equal(est('huevo_revuelto', h), 'no');
});

test('lo que la persona quitó no sale por ningún lado, y se puede devolver', () => {
  const al = C.alternar(nada, 'quitados', 'pollo_pechuga', true);
  assert.equal(est('pollo_pechuga', al), 'no'); assert.ok(!C.buscar('pechuga', al).some(a => a.id === 'pollo_pechuga')); assert.ok(!pescaTodo(al).some(o => o.a.id === 'pollo_pechuga'));
  assert.equal(est('pollo_pechuga', C.alternar(al, 'quitados', 'pollo_pechuga', false)), 'si');
});

test('un cambio iguala la proteína y dice cuánto cambian las calorías', () => {
  A.filter(C.esProteina).forEach(a => { const it = { id: a.id, g: 150 }, x = C.sumar([it]);
    C.cambios(it, nada).forEach(o => { const y = C.sumar([{ id: o.a.id, g: o.g }]);
      assert.ok(Math.abs(x.proteina - y.proteina) <= 0.026 * o.a.proteina, `${a.nombre} → ${o.a.nombre}`); assert.ok(Math.abs(o.difKcal - (y.kcal - x.kcal)) < 1e-6); assert.notEqual(o.a.id, a.id); }); });
  assert.deepEqual(C.cambios({ id: 'arroz_blanco', g: 150 }, nada), [], 'solo se cambian fuentes de proteína');
});

test('no se proponen embutidos, frituras, dulces, alcohol ni cantidades que nadie come', () => {
  ['tocino', 'jamon', 'salchicha_res', 'patacones', 'papitas', 'soda', 'cerveza', 'aceite_coco', 'galleta_chocolate', 'pizza_queso'].forEach(id => assert.equal(C.POR_ID[id].sugerir, 'no', id));
  pescaTodo(nada).forEach(o => { assert.notEqual(o.a.sugerir, 'no', o.a.nombre); assert.ok(o.g <= 400 && o.g <= o.a.porcionG * 3, `${o.a.nombre}: ${o.g} g`); });
  assert.ok(!C.cambios({ id: 'pollo_pechuga', g: 200 }, nada).some(o => o.a.id === 'lentejas'), 'serían 690 g');
  const l = C.cambios({ id: 'pollo_pechuga', g: 200 }, nada).map(o => o.a.sugerir); assert.deepEqual(l, l.slice().sort((a, b) => (a === 'primero' ? 0 : 1) - (b === 'primero' ? 0 : 1)));
  // Aunque la persona quite todo lo demás, lo que no se sugiere sigue sin salir.
  assert.deepEqual(pescaTodo(Object.assign({}, nada, { quitados: A.filter(a => a.sugerir !== 'no').map(a => a.id) })), []);
  assert.ok(C.buscar('cerveza', nada).length, 'pero se pueden anotar');
});

test('con la proteína cubierta no se propone completar', () => { assert.deepEqual(C.paraCompletar(9, nada), []); assert.ok(C.paraCompletar(10, nada).length); });

test('buscar no distingue tildes y conoce los otros nombres', () => {
  assert.ok(C.buscar('platano', nada).some(a => a.id === 'platano_verde')); assert.ok(C.buscar('cacahuate', nada).some(a => a.id === 'mani')); assert.ok(!C.buscar('pollo', nada).some(a => a.id === 'repollo'));
});

test('las comidas guardadas se leen al abrir la app, sin lo que no se entiende', () => {
  const ALMACEN = require('../js/core-v2/almacen.js'), p = ALMACEN.crearPerfil(E.normalizeProfile({ name: 'A', sex: 'M', age: 30, heightCm: 178, weightKg: 80, bodyFatPct: 18, activity: 'moderate', level: 'intermediate', daysPerWeek: '4', division: 'general_m', goal: 'cut', diabetesType: 'none' }), { id: 'x', planId: 'y', ahora: '2026-12-23' });
  p.platos = [[{ id: 'huevo', g: 150 }, { id: 'huevo', g: -1 }, null], null, 'x'];
  const mem = { [ALMACEN.CLAVE]: JSON.stringify({ version: ALMACEN.VERSION, profiles: [p], activeId: 'x' }) };
  assert.deepEqual(ALMACEN.cargar({ getItem: k => mem[k] || null, setItem: () => {}, removeItem: () => {} }).profiles[0].platos, [[{ id: 'huevo', g: 150 }], [], []]);
});

test('DEC-009: alergias y comidas no salen en el export, cuentan como datos de salud y editar el perfil las conserva', () => {
  const base = { name: 'A', sex: 'M', age: 30, heightCm: 178, weightKg: 80, bodyFatPct: 18, activity: 'moderate', level: 'intermediate', daysPerWeek: '4', division: 'general_m', goal: 'cut', diabetesType: 'none' };
  const data = Object.assign(E.normalizeProfile(base), {}); data.health = Object.assign({}, data.health, { alergias: con('mani') });
  const txt = JSON.stringify(E.exportProfile({ id: 'x', data, platos: [[{ id: 'huevo', g: 50 }]], diario: { '2026-12-27': [[{ id: 'huevo', g: 50 }]] } })); assert.doesNotMatch(txt, /alergias|mani|platos|diario|huevo/);
  assert.equal(E.healthHasContent(data.health), true); assert.equal(E.healthHasContent(Object.assign({}, data.health, { alergias: nada })), false);
  assert.deepEqual(leerPerfil(base, data).datos.health.alergias.marcadas, ['mani']);
});
