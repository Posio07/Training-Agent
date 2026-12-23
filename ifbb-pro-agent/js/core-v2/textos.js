/* Núcleo del generador · núcleo v2 (B-039, paso 3.5). Conectado a la app en el corte.
 *
 * Los tres textos fijos del plan (intensidad, progresión y descarga), armados desde el registro de reglas: ningún número vive acá. Reemplazan
 * los textos escritos a mano en engine.js. `fuentesDeTextos` dice qué fuentes respaldan las reglas activas de estos textos (requisito de
 * B-039: una fuente aparece solo cuando la regla que respalda está activa). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./registro.js'));
  else root.CORE_V2_TEXTOS = factory(root.CORE_V2_REGISTRO);
})(typeof self !== 'undefined' ? self : this, function (REGISTRO) {
  'use strict';

  const valor = id => REGISTRO.valor(id);
  const coma = x => String(x).replace('.', ',');
  const rango = r => `${r[0]}-${r[1]}`;
  const semanas = n => (n === 1 ? 'una semana' : `${n} semanas`);

  function intensidad() {
    return `Ejercicios principales en ${rango(valor('INTENSIDAD_REPETICIONES_PRINCIPAL'))} repeticiones y el resto en ${rango(valor('INTENSIDAD_REPETICIONES_ASISTENCIA'))}, con cerca del ${rango(valor('INTENSIDAD_PORCENTAJE_1RM'))} % de tu máximo (1RM) y ${rango(valor('INTENSIDAD_RIR'))} repeticiones en reserva (RIR). Si el ejercicio lleva top set, esa primera serie va cerca del ${valor('TOP_SET_PORCENTAJE_1RM')} %.`;
  }

  function progresion() {
    return `Elige un número de repeticiones dentro del rango. Cuando en la última serie hagas ${valor('PROGRESION_REPETICIONES_EXTRA')} o más por encima de ese número, en ${valor('PROGRESION_SESIONES_SEGUIDAS')} sesiones seguidas, con buena técnica y sin llegar al fallo, sube la carga entre ${valor('PROGRESION_CARGA').map(coma).join(' y ')} % (menos en los ejercicios de la parte superior del cuerpo). En cada ejercicio, la app usa el número más alto que permite hacerlo sin salir del rango.`;
  }

  // Qué es la descarga, en una frase: la usan el texto del plan y el aviso (DEC-057).
  function pautaDescarga() {
    const p = valor('DESCARGA_REDUCCION_VOLUMEN_PORCENTAJE');
    return `${semanas(valor('DESCARGA_DURACION_SEMANAS'))} con ${p === 50 ? 'la mitad de las series' : `${p} % menos de series`} y el mismo peso`;
  }

  // DEC-048: la descarga se recomienda, no se ordena; se puede adelantar por fatiga o bajo rendimiento, sin un número de sesiones.
  function descarga() {
    return `Cada ${rango(valor('DESCARGA_INTERVALO_SEMANAS'))} semanas, o antes si baja tu rendimiento o acumulas mucha fatiga, puedes hacer ${pautaDescarga()}. Es una recomendación, no una obligación.`;
  }

  const IDS_POR_TEXTO = {
    intensidad: ['INTENSIDAD_REPETICIONES_PRINCIPAL', 'INTENSIDAD_REPETICIONES_ASISTENCIA', 'INTENSIDAD_PORCENTAJE_1RM', 'INTENSIDAD_RIR', 'TOP_SET_PORCENTAJE_1RM'],
    progresion: ['PROGRESION_REPETICIONES_EXTRA', 'PROGRESION_SESIONES_SEGUIDAS', 'PROGRESION_CARGA'],
    descarga: ['DESCARGA_INTERVALO_SEMANAS', 'DESCARGA_REDUCCION_VOLUMEN_PORCENTAJE', 'DESCARGA_DURACION_SEMANAS'],
  };

  // Fuentes (ids de KNOWLEDGE.SOURCES) de las reglas activas de un texto (`cual`) o de los tres, para el perfil dado.
  function fuentesDeTextos(perfil, cual) {
    const ids = new Set();
    (cual ? IDS_POR_TEXTO[cual] : [].concat(...Object.values(IDS_POR_TEXTO))).map(id => REGISTRO.regla(id)).filter(r => REGISTRO.estaActiva(r, perfil)).forEach(r => r.fuentes.forEach(f => ids.add(f)));
    return [...ids].sort();
  }

  return { intensidad, progresion, descarga, pautaDescarga, fuentesDeTextos };
});
