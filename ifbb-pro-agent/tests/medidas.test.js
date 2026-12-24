/* Medidas caseras, dibujos y copiar comidas (DEC-065). */
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path');
const A = require('../js/alimentos.js'), M = require('../js/medidas.js'), I = require('../js/iconosAlimentos.js'), C = require('../js/comidas.js');
const de = id => C.POR_ID[id], MAX = 2000;

test('la porción de USDA se lee igual en los 205 alimentos', () => A.forEach(a => {
  const m = M.medida(a), n = a.porcionG / m.g; assert.ok(m.una && m.varias && m.varias !== m.una && m.g > 0, a.id);
  assert.ok(Math.abs(n / m.paso - Math.round(n / m.paso)) < 1e-6 || m.g === a.porcionG, a.id); assert.doesNotMatch(M.siempre(a, a.porcionG), /cerca|entre|menos/, a.id);
}));

test('dice la medida en español', () => {
  [['huevo', 150, '3 huevos'], ['huevo', 25, '½ huevo'], ['huevo', 75, '1½ huevos'], ['huevo', 140, 'cerca de 3 huevos'], ['arroz_blanco', 237, '1½ tazas'], ['leche_polvo', 32, '¼ taza'], ['datil', 7.1, '1 dátil'], ['limon', 134, '2 limones'], ['pan_pita', 120, '2 panes'], ['maiz', 206, '2 mazorcas medianas'], ['res_lomo', 85, '3 onzas'], ['pollo_pechuga', 172, '2 medias pechugas'], ['pollo_pechuga', 86, 'media pechuga'], ['atun_agua', 82.5, '½ lata'], ['proteina_suero', 32, '⅓ taza'], ['proteina_suero', 64, '⅔ taza'], ['proteina_suero', 96, '1 taza']].forEach(([id, g, t]) => assert.equal(M.texto(de(id), g), t));
  assert.equal(M.texto(de('pollo_pechuga'), 129), '', 'no dice «1½ medias pechugas»');
  assert.equal(M.texto(de('huevo'), 63), ''); assert.equal(M.siempre(de('huevo'), 63), 'entre 1 y 1½ huevos'); assert.equal(M.siempre(de('huevo'), 5), 'menos de ½ huevo');
});

test('nunca dice «cerca de» con más de 10 % de diferencia', () => A.forEach(a => { const m = M.medida(a); for (let g = 1; g <= 600; g += 7) { const t = M.texto(a, g); if (!t) continue; const n = Math.round(g / m.g / m.paso) * m.paso; assert.ok(Math.abs(n * m.g - g) <= g * 0.1 + 1e-9, `${a.id} ${g}`); } }));

test('el contador avanza de medida en medida, vuelve al mismo sitio y respeta los topes', () => A.forEach(a => {
  const m = M.medida(a); let g = M.mover(a, 0, 1, MAX); assert.ok(Math.abs(g - m.g * m.paso) <= 0.05 + 1e-9, a.id);
  for (let k = 2; k <= 12 && k * m.paso * m.g <= MAX; k++) { const antes = g; g = M.mover(a, g, 1, MAX); assert.ok(Math.abs(g - k * m.paso * m.g) <= 0.05 + 1e-9, `${a.id} paso ${k}: ${g}`); assert.equal(M.mover(a, g, -1, MAX), antes, a.id); assert.doesNotMatch(M.siempre(a, g), /cerca|entre/, a.id); }
  const primera = M.mover(a, 0, 1, MAX); assert.equal(M.mover(a, primera, -1, MAX), primera, 'no baja de la primera'); assert.equal(M.mover(a, MAX, 1, MAX), MAX); assert.ok(M.mover(a, 9000, -1, MAX) <= MAX, 'desde más del tope, baja');
}));
test('desde una cantidad cualquiera va a la medida vecina', () => { assert.equal(M.mover(de('huevo'), 60, 1, MAX), 75); assert.equal(M.mover(de('huevo'), 60, -1, MAX), 50); });

test('cada alimento tiene su dibujo y la lista no nombra alimentos que no existen', () => {
  A.forEach(a => assert.ok(I.ORDEN.includes(I.cual(a)), a.id)); const ids = Object.values(I.PROPIOS).flat(); assert.equal(new Set(ids).size, ids.length); ids.forEach(id => assert.ok(de(id), id)); Object.keys(I.PROPIOS).forEach(k => assert.ok(I.ORDEN.includes(k), k));
  assert.equal(I.ORDEN.length, 84); I.ORDEN.forEach(d => assert.ok(A.some(a => I.cual(a) === d), `${d}: nadie lo usa`)); assert.deepEqual(A.filter(a => I.cual(a) === 'plato').map(a => a.id), ['leche_soya'], 'casi ninguno queda con el plato genérico'); assert.match(I.html(de('huevo')), /aria-hidden="true" style="background-position:80% 0%"/); assert.match(I.html(de('mayonesa')), /100% 100%/);
  const py = fs.readFileSync(path.join(__dirname, '../../scripts/blender/iconos-alimentos.py'), 'utf8'); assert.deepEqual(py.match(/^ICONOS = \[(.+)\]/m)[1].split(', '), I.ORDEN, 'el orden de la imagen es el del código');
  assert.ok(fs.readFileSync(path.join(__dirname, '../sw.js'), 'utf8').includes("'./iconos/alimentos.webp'"), 'sin conexión también se ven');
});

test('ningún dibujo hace pasar un alimento por otro que no tiene su alérgeno', () => {
  const dibujos = (...l) => A.filter(a => l.includes(I.cual(a)));
  dibujos('arroz', 'maiz', 'papa', 'platano', 'legumbre').forEach(a => assert.notEqual(a.gluten, 'si', a.id)); dibujos('nuez').forEach(a => assert.ok(a.alergenos.includes('nueces'), a.id)); dibujos('mantequilla', 'queso', 'leche').forEach(a => assert.ok(a.alergenos.includes('leche'), a.id));
  dibujos('manzana', 'citrico', 'uva', 'tomate', 'brocoli', 'zanahoria', 'aguacate', 'pina', 'mango', 'papaya', 'sandia', 'melon', 'fresa', 'arandano', 'guayaba', 'guanabana', 'kiwi', 'nance', 'lechuga', 'repollo', 'pepino', 'cebolla', 'pimenton', 'zapallo', 'chayote', 'habichuela', 'esparrago', 'berenjena', 'remolacha', 'hongos', 'ajo', 'miel', 'azucar').forEach(a => assert.deepEqual(a.alergenos, [], a.id));
});

// Quien comparte dibujo comparte alérgenos. Los que traen uno de más están contados aquí: el nombre lo dice, y el aviso sale de los datos.
test('ningún dibujo junta alérgenos distintos sin que esté escrito', () => {
  A.filter(a => I.ORDEN.includes(a.id)).forEach(a => assert.equal(I.cual(a), a.id, `${a.id} tiene dibujo propio`));
  const marcas = a => a.alergenos.concat(a.gluten === 'si' ? ['gluten'] : []);
  const deMas = I.ORDEN.flatMap(d => { const l = A.filter(a => I.cual(a) === d); return l.filter(a => marcas(a).some(m => !l.every(b => marcas(b).includes(m)))).map(a => a.id); });
  assert.deepEqual(deMas.sort(), ['aceite_soya', 'ajonjoli', 'bagel', 'bizcocho', 'cebada', 'cuscus', 'galleta_chocolate', 'galleta_soda', 'granola', 'huevo_revuelto', 'pan_blanco', 'pan_frances', 'pan_hamburguesa', 'pan_integral', 'pan_pita', 'pasta', 'pasta_integral', 'pure_papa']);
});
test('el estilo recorta la imagen con las filas que tiene', () => { const css = fs.readFileSync(path.join(__dirname, '../css/cumbre.css'), 'utf8'); assert.equal(css.match(/iconos\/alimentos\.webp\) 0 0 \/ (\d+% \d+%)/)[1], `600% ${(I.ORDEN.length / 6) * 100}%`); });

test('copiar no se salta la revisión de alergias', () => {
  const plato = [{ id: 'huevo', g: 150 }, { id: 'avena_seca', g: 81 }, { id: 'arroz_blanco', g: 158 }, { id: 'no_existe', g: 5 }], al = C.marcar(C.alergiasDe({}), 'huevo', true);
  const r = C.copiables(plato, al); assert.deepEqual(r.van, [plato[2]]); assert.deepEqual([r.no, r.revisar].map(l => l.map(x => x.id)), [['huevo'], ['avena_seca']]); assert.notEqual(r.van[0], plato[2], 'es una copia, no el mismo objeto');
  assert.deepEqual(C.copiables(plato, C.alergiasDe({})).van, plato.slice(0, 3)); assert.deepEqual(C.copiables([{ id: 'pulpo', g: 85 }], C.marcar(C.alergiasDe({}), 'crustaceos', true)).van, []);
});

test('«Los que ya usas»: sin repetir, sin los de esa comida y sin lo que no puede comer', () => {
  const platos = [[{ id: 'huevo', g: 150 }, { id: 'cafe', g: 237 }], [{ id: 'huevo', g: 100 }, { id: 'arroz_blanco', g: 200 }], [{ id: 'cafe', g: 100 }]], nada = C.alergiasDe({});
  assert.deepEqual(C.usados(platos, 2, nada).map(o => [o.a.id, o.g]), [['huevo', 100], ['arroz_blanco', 200]]); assert.deepEqual(C.usados(platos, 2, C.marcar(nada, 'huevo', true)).map(o => o.a.id), ['arroz_blanco']); assert.deepEqual(C.usados(undefined, 0, nada), []);
});
