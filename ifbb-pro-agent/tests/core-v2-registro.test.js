/* Registro simplificado, fase 1 (DEC-043): niveles, ajustes y cálculos fuera de las reglas, y reglas fusionadas. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const R = require('../js/core-v2/registro.js');
const REP = require('../js/core-v2/reparto.js');
const DECS = new Set(fs.readdirSync(path.join(__dirname, '..', '..', 'docs', 'decisions')).map(f => (f.match(/^(DEC-\d+)\.md$/) || [])[1]).filter(Boolean));

test('DEC-043: nivel de cada regla con fuente cuyo valor no cambió, y los cinco criterios propios dicen que lo son', () => {
  const niveles = {
    E1: ['NECESIDAD_SEMANAL_POR_NIVEL', 'SERIES_MIN_POR_EJERCICIO'],
    E2: ['FACTOR_PISO_MANTENIMIENTO', 'PESO_SERIE_INDIRECTA', 'UMBRAL_DOLOR_BANDERA'],
    M: ['MAX_SERIES_POR_EJERCICIO', 'SUB_PATRONES_POR_MUSCULO', 'ORDEN_POR_DEMANDA', 'INTENSIDAD_REPETICIONES_PRINCIPAL', 'TOP_SET_REPETICIONES', 'TOP_SET_RIR',
      'DESCANSO_MULTIARTICULAR_S', 'DESCANSO_AISLAMIENTO_S', 'DESCANSO_TOP_SET_S', 'DESCARGA_REDUCCION_VOLUMEN_PORCENTAJE', 'DESCARGA_DURACION_SEMANAS'],
    E4: ['MAX_LUMBAR_ALTA_POR_SESION', 'MAX_SERIES_LUMBAR_MEDIA_POR_SESION', 'FACTOR_NECESIDAD_ENFASIS', 'FACTOR_NECESIDAD_GRUPO_CHICO', 'EXCLUSIONES_POR_LESION'],
  };
  Object.entries(niveles).forEach(([nivel, ids]) => ids.forEach(id => assert.equal(R.regla(id).nivel, nivel, id)));
  niveles.E4.forEach(id => assert.match(R.regla(id).fuente, /^criterio propio de la app/, id));
});

test('DEC-043: ajustes y cálculos están fuera de las reglas y sin nivel; las 12 reglas quitadas ya no existen', () => {
  const clases = {
    ajuste: ['ENFASIS_POR_DIVISION', 'MAX_EJERCICIOS_PRIORITARIOS', 'TIEMPO_DISPONIBLE_POR_DEFECTO_MIN'],
    calculo: ['DIVISOR_1RM_EPLEY', 'FACTOR_UNILATERAL', 'ORDEN_EVIDENCIA', 'PESO_SIN_RELACION', 'SEGUNDOS_EJECUCION_SERIE'],
  };
  Object.entries(clases).forEach(([clase, ids]) => assert.deepEqual(R.PARAMETROS.filter(x => x.clase === clase).map(x => x.id).sort(), ids));
  assert.equal(R.PARAMETROS.length, 8);
  R.PARAMETROS.forEach(x => {
    assert.ok(!R.REGLAS.some(r => r.id === x.id), `${x.id}: está en las dos listas`);
    assert.equal(x.nivel, undefined, `${x.id}: un ajuste o cálculo no lleva nivel`);
    assert.ok(x.dec === 'spec núcleo v2' || x.dec === 'propuesta del agente' || DECS.has(x.dec), `${x.id}: DEC inexistente`);
    assert.ok(x.origen, `${x.id}: sin origen`);
  });
  ['AUMENTO_SEMANAL_MAXIMO_PORCENTAJE', 'RATIO_AGUDO_CRONICO_MAXIMO', 'VENTANA_HISTORIAL_SEMANAS', 'HISTORIAL_MINIMO_SEMANAS_RAMPA', 'MINIMO_SEMANAL_GRUPO_CHICO',
    'FACTOR_NECESIDAD_ENFASIS_REDUCIDO', 'EJERCICIO_DIRECTO_SEMANAL_MIN_SERIES', 'SERIES_MIN_CUOTA_SUB_PATRON', 'SERIES_EXTRA_FUNCIONAL_SIN_VOLUMEN', 'DESCANSO_BACKOFF_S',
    'EVIDENCIA_ORDENA_RELLENO', 'MEDIDA_REDUNDANCIA'].forEach(id => assert.throws(() => R.regla(id), /inexistente/, id));
  assert.equal(R.REGLAS.length, 63);
});

test('DEC-043: el mínimo de grupo chico y el énfasis reducido salen del factor de mantenimiento; el paseo del granjero, del mínimo por ejercicio', () => {
  const con = (id, v, fn) => { const r = R.regla(id), antes = r.valor; try { r.valor = v; return fn(); } finally { r.valor = antes; } };
  const perfil = { daysPerWeek: 4, level: 'advanced', goal: 'bulk', division: 'wellness_w' };
  const d = () => { const x = REP.demandas(REP.normalizarPerfil(perfil)); return [x.calves.piso, x.chest.necesidad, x.chest.piso]; };
  assert.deepEqual(d(), [5, 9, 5]);
  con('FACTOR_PISO_MANTENIMIENTO', 0.8, () => assert.deepEqual(d(), [8, 14, 8]));
  con('SERIES_MIN_POR_EJERCICIO', 3, () => {
    const paseo = REP.generarPlan(Object.assign({ healthGoal: true, tiempoDisponibleMin: 200 }, perfil)).sesiones.flatMap(s => s.ejercicios).find(e => e.varianteId === 'functional.farmer_carry');
    assert.equal(paseo.series, 3);
  });
});
