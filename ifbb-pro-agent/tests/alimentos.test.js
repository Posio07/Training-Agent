/* Base de alimentos: las cifras vienen de USDA (scripts/build-alimentos.js) y las marcas de gluten y alérgenos se escriben a mano, así que se comprueban aquí. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const B = require('../../scripts/build-alimentos.js');
const A = require('../js/alimentos.js');

const csv = () => B.leerCsv(fs.readFileSync(B.CSV, 'utf8')), usda = () => B.leerCsv(fs.readFileSync(B.CSV_USDA, 'utf8'));
const de = id => A.find(a => a.id === id);

test('el módulo sale de los CSV y los CSV son válidos', () => {
  assert.deepEqual(B.validar(csv(), usda()), []);
  assert.equal(fs.readFileSync(B.MODULO, 'utf8'), B.construir(csv(), usda()));
  B.GRUPOS.forEach(g => assert.ok(A.some(a => a.grupo === g), g));
});

test('las calorías cuadran con los macros (cifras copiadas de la columna correcta)', () => {
  // USDA usa factores propios de cada alimento, y el alcohol, los ácidos y la fibra aportan distinto: por eso el margen y la excepción de la cerveza.
  A.filter(a => a.id !== 'cerveza').forEach(a => {
    const suma = a.proteina * 4 + a.carbohidrato * 4 + a.grasa * 9, margen = Math.max(18, a.kcal * 0.12 + (a.fibra || 0) * 3);
    assert.ok(Math.abs(suma - a.kcal) <= margen, `${a.nombre}: ${a.kcal} kcal y los macros dan ${Math.round(suma)}`);
  });
});

test('cifras conocidas: pollo 31 g de proteína y arroz 28 g de carbohidrato por 100 g', () => {
  assert.equal(Math.round(de('pollo_pechuga').proteina), 31); assert.equal(Math.round(de('arroz_blanco').carbohidrato), 28); assert.equal(de('aceite_oliva').grasa, 100);
});

test('gluten y alérgenos: ningún alimento con trigo, leche, huevo, soya o maní en su nombre queda sin marcar', () => {
  const d = Object.fromEntries(usda().map(u => [Number(u.fdcId), u.descripcion]));
  const exige = (re, alergeno, salvo) => A.filter(a => re.test(d[a.fdcId]) && !salvo.includes(a.id)).forEach(a => assert.ok(a.alergenos.includes(alergeno), `${a.nombre}: falta ${alergeno}`));
  exige(/wheat|bread|bagel|rolls|crackers|pasta|couscous|pancakes|pizza|cookies|cake, sponge|empanada/i, 'trigo', ['pan_sin_gluten', 'arepa']);
  exige(/\bmilk\b|cheese|yogurt|\bcream\b|butter, salted|ice cream|whey/i, 'leche', ['leche_soya', 'leche_coco']);
  exige(/^egg,|mayonnaise/i, 'huevo', []); exige(/soy|tofu|tempeh/i, 'soya', []); exige(/peanut/i, 'mani', []); exige(/^fish/i, 'pescado', []);
  exige(/crustaceans/i, 'crustaceos', []); exige(/mollusks/i, 'moluscos', []); exige(/sesame|hummus/i, 'sesamo', ['bagel']); exige(/almonds|walnuts|cashew|pistachio|brazilnuts/i, 'nueces', []);
  ['cebada', 'cerveza', 'salsa_soya', 'pasta', 'pan_blanco'].forEach(id => assert.equal(de(id).gluten, 'si', id));
  ['avena_seca', 'avena_cocida', 'corn_flakes', 'jamon', 'salchicha_res'].forEach(id => assert.equal(de(id).gluten, 'revisar', id));
});

test('lo que cambia según la marca queda como posible, nunca como libre', () => {
  const puede = (id, x) => assert.ok(de(id).posibles.includes(x), `${id}: falta ${x}`);
  [['chocolate_oscuro', 'leche'], ['chocolate_oscuro', 'mani'], ['pan_sin_gluten', 'huevo'], ['helado', 'huevo'], ['jamon', 'leche'], ['almendra', 'mani'], ['mani', 'nueces'], ['avena_seca', 'trigo']].forEach(([id, x]) => puede(id, x));
  A.filter(a => a.grupo === 'platos' || /^(Pan|Bagel|Galletas)\b/.test(a.nombre)).forEach(a => assert.ok(a.revisarEtiqueta && a.posibles.length, a.nombre));
});

test('la validación detecta los errores que importan', () => {
  const roto = cambios => { const f = csv(); Object.assign(f[0], cambios); return B.validar(f, usda()).length; };
  [{ grupo: 'x' }, { gluten: 'quizas' }, { alergenos: 'polvo' }, { alergenos: 'trigo' }, { gluten: 'revisar' }, { posibles: 'soya' }, { posibles: 'polvo', revisarEtiqueta: '1' }, { posibles: 'trigo', revisarEtiqueta: '1' }, { alergenos: 'leche', posibles: 'leche', revisarEtiqueta: '1' }, { porcionG: '87' }, { fdcId: '1' }, { nombre: csv()[1].nombre }, { id: csv()[1].id }].forEach(c => assert.ok(roto(c) > 0, JSON.stringify(c)));
});
