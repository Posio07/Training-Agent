/* Tests de los textos de intensidad, progresión y descarga, armados desde el registro (DEC-048). */
const test = require('node:test');
const assert = require('node:assert/strict');
const T = require('../js/core-v2/textos.js');
const R = require('../js/core-v2/registro.js');
const K = require('../js/knowledge.js');
// Las reglas que arman los tres textos.
const IDS = () => ['TOP_SET_PORCENTAJE_1RM'].concat(R.REGLAS.filter(r => /^(INTENSIDAD|PROGRESION|DESCARGA)_/.test(r.id)).map(r => r.id));

test('DEC-048: los tres textos dicen lo decidido', () => {
  assert.equal(T.intensidad(), 'Ejercicios principales en 6-12 repeticiones y el resto en 8-15, con cerca del 67-80 % de tu máximo (1RM) y 2-3 repeticiones en reserva (RIR). Si el ejercicio lleva top set, esa primera serie va cerca del 85 %.');
  assert.equal(T.progresion(), 'Elige un número de repeticiones dentro del rango. Cuando en la última serie hagas 2 o más por encima de ese número, en 2 sesiones seguidas, con buena técnica y sin llegar al fallo, sube la carga entre 2,5 y 10 % (menos en los ejercicios de la parte superior del cuerpo). En cada ejercicio, la app usa el número más alto que permite hacerlo sin salir del rango.');
  assert.equal(T.descarga(), 'Cada 4-6 semanas, o antes si baja tu rendimiento o acumulas mucha fatiga, puedes hacer una semana con la mitad de las series y el mismo peso. Es una recomendación, no una obligación.');
});

test('cada número de los textos es una regla del registro: E4 o M (manual), con fuente y estado implementada', () => {
  IDS().forEach(id => {
    const r = R.regla(id);
    assert.ok(['E4', 'M'].includes(r.nivel), id); assert.equal(r.estado, 'implementada', id);
    assert.ok(r.fuente.length > 20, `${id}: sin fuente`);
  });
  assert.equal(IDS().length, 11);
});

test('los textos siguen al registro: cambiar un valor cambia el texto, sin números escritos en textos.js', () => {
  const r = R.regla('INTENSIDAD_RIR'), original = r.valor;
  try { r.valor = [1, 4]; assert.match(T.intensidad(), /1-4 repeticiones en reserva/); } finally { r.valor = original; }
  const d = R.regla('DESCARGA_REDUCCION_VOLUMEN_PORCENTAJE'), dOrig = d.valor, w = R.regla('DESCARGA_DURACION_SEMANAS'), wOrig = w.valor;
  try { d.valor = 40; w.valor = 2; assert.match(T.descarga(), /2 semanas con 40 % menos de series/); } finally { d.valor = dOrig; w.valor = wOrig; }
});

test('las fuentes de los textos son ids de KNOWLEDGE.SOURCES y salen solo de las reglas activas', () => {
  const f = T.fuentesDeTextos({ goal: 'bulk' });
  assert.deepEqual(f, ['ACSM_2026', 'BELL_2023', 'BELL_2025', 'NSCA_5', 'ROGERSON_2024']);
  assert.deepEqual(T.fuentesDeTextos({ goal: 'bulk' }, 'descarga'), ['BELL_2023', 'BELL_2025', 'NSCA_5', 'ROGERSON_2024'], 'cada texto cita solo lo suyo');
  f.forEach(id => assert.ok(K.SOURCES[id], id));
  // Si ninguna regla activa respalda una fuente, no aparece: se simula desactivando las reglas con una condición que el perfil no cumple.
  const guardado = IDS().map(id => [R.regla(id), R.regla(id).cuando]);
  try { guardado.forEach(([r]) => { r.cuando = { goal: 'nunca' }; }); assert.deepEqual(T.fuentesDeTextos({ goal: 'bulk' }), []); } finally { guardado.forEach(([r, c]) => { r.cuando = c; }); }
});

test('cada valor del registro llega a su texto: cambiar cualquiera cambia algún texto (nada escrito a mano en textos.js)', () => {
  const textos = () => [T.intensidad(), T.progresion(), T.descarga()].join('|');
  const base = textos();
  IDS().forEach(id => {
    const r = R.regla(id), original = r.valor;
    try {
      r.valor = Array.isArray(original) ? original.map(x => x + 3) : original + 3;
      assert.notEqual(textos(), base, `${id}: el texto no cambió`);
    } finally { r.valor = original; }
  });
  assert.equal(textos(), base);
});
