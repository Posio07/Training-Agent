/* Registro simplificado, fase 1 (DEC-043): niveles, ajustes y cálculos fuera de las reglas, y reglas fusionadas. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const R = require('../js/core-v2/registro.js');
const REP = require('../js/core-v2/reparto.js');
const DECS = new Set(fs.readdirSync(path.join(__dirname, '..', '..', 'docs', 'decisions')).map(f => (f.match(/^(DEC-\d+)\.md$/) || [])[1]).filter(Boolean));

test('DEC-043: solo sube a M la regla cuyo valor fija NSCA; las demás siguen en E4 y el criterio propio que queda lo dice', () => {
  const manual = ['CARDIO_INTENSIDAD_PORCENTAJE_FCMAX', 'CARDIO_SESIONES', 'DESCANSO_AISLAMIENTO_S', 'DESCANSO_MULTIARTICULAR_S', 'DESCANSO_TOP_SET_S', 'DESCARGA_DURACION_SEMANAS', 'DIAS_RECOMENDADOS_POR_NIVEL',
    'INTENSIDAD_PORCENTAJE_1RM', 'INTENSIDAD_REPETICIONES_PRINCIPAL', 'MAX_SERIES_POR_EJERCICIO', 'ORDEN_POR_DEMANDA', 'PROGRESION_CARGA', 'PROGRESION_REPETICIONES_EXTRA',
    'PROGRESION_SESIONES_SEGUIDAS', 'SERIES_MIN_PATRON_PRINCIPAL', 'TOP_SET_PORCENTAJE_1RM', 'TOP_SET_REPETICIONES', 'TOP_SET_RIR'];
  assert.deepEqual(R.REGLAS.filter(r => r.nivel === 'M').map(r => r.id).sort(), manual);
  // Fuentes que no alcanzan para subir de nivel (revisión narrativa, un solo ensayo, supuesto de los autores o lectura de la app).
  ['NECESIDAD_SEMANAL_POR_NIVEL', 'DESCARGA_REDUCCION_VOLUMEN_PORCENTAJE', 'DESCARGA_INTERVALO_SEMANAS', 'INTENSIDAD_RIR', 'INTENSIDAD_REPETICIONES_ASISTENCIA', 'TOPE_SEMANAL_SERIES', 'TOP_SET_DIAS_POR_PATRON', 'CARDIO_INTENSIDAD_PRUDENTE_PORCENTAJE_FCMAX', 'FACTOR_PISO_MANTENIMIENTO', 'PESO_SERIE_INDIRECTA', 'UMBRAL_DOLOR_BANDERA', 'SUB_PATRONES_POR_MUSCULO']
    .forEach(id => assert.equal(R.regla(id).nivel, 'E4', id));
  ['EXCLUSIONES_POR_LESION'] // DEC-071 quitó los otros cuatro
    .forEach(id => { assert.equal(R.regla(id).nivel, 'E4', id); assert.match(R.regla(id).fuente, /^criterio propio de la app/, id); });
});

test('DEC-045: el mínimo por ejercicio es E1 con el ACSM; la descarga cita sus fuentes y los sub-patrones ya no citan NSCA', () => {
  const m = R.regla('SERIES_MIN_POR_EJERCICIO');
  assert.deepEqual([m.valor, m.nivel], [2, 'E1']);
  assert.match(m.fuente, /ACSM 2026.*p\. 865/);
  assert.match(m.nota, /lectura de la app/);
  const red = R.regla('DESCARGA_REDUCCION_VOLUMEN_PORCENTAJE');
  assert.equal(red.valor, 50);
  assert.match(red.fuente, /^Bell et al\. 2025.*10\.1519\/SSC\.0000000000000910, tabla 3/);
  assert.doesNotMatch(red.fuente, /NSCA|Spiering/);
  const cada = R.regla('DESCARGA_INTERVALO_SEMANAS');
  assert.deepEqual(cada.valor, [4, 6]);
  [/Bell et al\. 2023/, /Rogerson et al\. 2024/, /Bell et al\. 2025/, /no efecto demostrado/].forEach(x => assert.match(cada.fuente, x));
  const sp = R.regla('SUB_PATRONES_POR_MUSCULO');
  assert.doesNotMatch(sp.fuente, /NSCA|1208/);
  assert.match(sp.fuente, /solo toca la espalda/);
});

test('DEC-043: ajustes y cálculos están fuera de las reglas y sin nivel; las 12 reglas quitadas ya no existen', () => {
  const clases = {
    ajuste: ['MAX_EJERCICIOS_PRIORITARIOS', 'REDUCIDOS_POR_DIVISION', 'TIEMPO_DISPONIBLE_POR_DEFECTO_MIN'],
    calculo: ['DIAS_SEMANA', 'DIVISOR_1RM_EPLEY', 'FACTOR_UNILATERAL', 'ORDEN_EVIDENCIA', 'PESO_SIN_RELACION', 'SEGUNDOS_EJECUCION_SERIE'],
  };
  Object.entries(clases).forEach(([clase, ids]) => assert.deepEqual(R.PARAMETROS.filter(x => x.clase === clase).map(x => x.id).sort(), ids));
  assert.equal(R.PARAMETROS.length, 9);
  R.PARAMETROS.forEach(x => {
    assert.ok(!R.REGLAS.some(r => r.id === x.id), `${x.id}: está en las dos listas`);
    assert.equal(x.nivel, undefined, `${x.id}: un ajuste o cálculo no lleva nivel`);
    assert.ok(x.dec === 'spec núcleo v2' || x.dec === 'propuesta del agente' || DECS.has(x.dec), `${x.id}: DEC inexistente`);
    assert.ok(x.origen, `${x.id}: sin origen`);
  });
  ['AUMENTO_SEMANAL_MAXIMO_PORCENTAJE', 'RATIO_AGUDO_CRONICO_MAXIMO', 'VENTANA_HISTORIAL_SEMANAS', 'HISTORIAL_MINIMO_SEMANAS_RAMPA', 'MINIMO_SEMANAL_GRUPO_CHICO',
    'FACTOR_NECESIDAD_ENFASIS_REDUCIDO', 'EJERCICIO_DIRECTO_SEMANAL_MIN_SERIES', 'SERIES_MIN_CUOTA_SUB_PATRON', 'SERIES_EXTRA_FUNCIONAL_SIN_VOLUMEN', 'DESCANSO_BACKOFF_S',
    'EVIDENCIA_ORDENA_RELLENO', 'MEDIDA_REDUNDANCIA',
    // DEC-048 a DEC-051
    'BACKOFF_REDUCCION_PORCENTAJE', 'PROGRESION_DOBLE', 'PROGRESION_CARGA_TREN_INFERIOR', 'DESCARGA_CAIDAS_DE_RENDIMIENTO_SESIONES', 'SEPARACION_SENTADILLA_BISAGRA',
    'MAX_DIAS_GRUPO_CHICO', 'TOP_SET_SOLO_EN_DEFINICION', 'UMBRAL_CUOTA_SUB_PATRON', 'CARDIO_SALUD_MINUTOS', 'CARDIO_DEFINICION_SESIONES', 'CARDIO_MANTENIMIENTO_SESIONES',
    'DIAS_POR_SEMANA_POR_DEFECTO',
    // DEC-071
    'MAX_LUMBAR_ALTA_POR_SESION', 'MAX_SERIES_LUMBAR_MEDIA_POR_SESION', 'FACTOR_NECESIDAD_DEFINICION', 'FACTOR_NECESIDAD_ENFASIS', 'FACTOR_NECESIDAD_GRUPO_CHICO',
    // DEC-073
    'DOLOR_SESIONES_MINIMAS', 'DOLOR_VENTANA_DIAS', 'DOLOR_SESIONES_LIMPIAS_DESMARCAR', 'MAX_HOMBRO_ALTO_POR_SESION'].forEach(id => assert.throws(() => R.regla(id), /inexistente/, id));
  assert.equal(R.REGLAS.length, 45); // DEC-073 quita cuatro y agrega una; DEC-071 quita cinco; DEC-057 agrega una; 65 tras DEC-047; DEC-048 a DEC-051 quitan 25 y agregan 12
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
