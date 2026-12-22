// DEC-044: exclusiones por lesión de hombro (press banca con barra) y de espalda baja (press militar de pie), sobre el barrido de 360 planes.
const test = require('node:test');
const assert = require('node:assert/strict');
const REP = require('../js/core-v2/reparto.js');
const SES = require('../js/core-v2/sesion.js');
const { profiles } = require('../../scripts/perfiles-barrido.js');

const BANCA = 'chest.bench_press_barbell';
const DE_PIE = ['shoulders.press_overhead_barbell', 'shoulders.press_overhead_db'];
const SENTADO = 'shoulders.press_overhead_db_seated';

const barrido = zonas => profiles.flatMap(p => [3, 4, 5, 6].map(d => {
  const perfil = Object.assign({}, p, { daysPerWeek: d, injuryZones: zonas });
  return { perfil, plan: REP.generarPlan(perfil) };
}));
const ejercicios = plan => plan.sesiones.flatMap(s => s.ejercicios);

test('con lesión de hombro ningún plan lleva press banca con barra, el pecho conserva un ejercicio directo y ningún empuje horizontal toma su top set', () => {
  const filas = barrido(['shoulder']);
  assert.equal(filas.length, 360);
  filas.forEach(({ plan }) => {
    const ej = ejercicios(plan);
    assert.ok(!ej.some(e => e.varianteId === BANCA));
    assert.ok(ej.some(e => e.grupo === 'chest'));
    assert.ok(!ej.some(e => e.patron === 'empuje_horizontal' && e.topSet));
  });
});

test('con lesión de espalda baja ningún plan lleva press de pie y todo press vertical es el sentado con respaldo', () => {
  barrido(['lower_back']).forEach(({ plan }) => {
    const ej = ejercicios(plan);
    assert.ok(!ej.some(e => DE_PIE.includes(e.varianteId)));
    const verticales = ej.filter(e => e.patron === 'empuje_vertical');
    assert.ok(verticales.length > 0);
    verticales.forEach(e => assert.equal(e.varianteId, SENTADO));
  });
});

test('las variantes excluidas tampoco se ofrecen como cambio dentro de la sesión', () => {
  [[['shoulder'], 'empuje_horizontal', [BANCA]], [['lower_back'], 'empuje_vertical', DE_PIE]].forEach(([zonas, patron, excluidas]) => {
    const { perfil, plan } = barrido(zonas)[0];
    const sesion = plan.sesiones.find(s => s.ejercicios.some(e => e.patron === patron));
    const i = sesion.ejercicios.findIndex(e => e.patron === patron);
    const ofrecidas = SES.variantesDelEjercicio(sesion, i, perfil, []).map(o => o.varianteId);
    assert.ok(ofrecidas.length > 0);
    excluidas.forEach(id => assert.ok(!ofrecidas.includes(id), id));
  });
});
