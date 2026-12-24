/* Núcleo del generador · núcleo v2 (B-039, paso 3.2b / B-049). Conectado a la app en el corte
 * (docs/specs/nucleo-v2.md, "Fuera del núcleo v2" y "El corte").
 *
 * Prescripción de cardio, armada desde el registro (DEC-050): una sola meta para todos los perfiles y fases, 150 min por semana (OMS 2020) en 3
 * sesiones o más; el usuario reparte los minutos. La intensidad depende del tamizaje de salud (DEC-009): sube del rango prudente solo si la
 * persona marcó que hace ejercicio regular y no declara una condición, diabetes ni síntomas. Los datos de salud se leen acá y no salen del dispositivo. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./registro.js'));
  else root.CORE_V2_CARDIO = factory(root.CORE_V2_REGISTRO);
})(typeof self !== 'undefined' ? self : this, function (REGISTRO) {
  'use strict';

  const { regla } = REGISTRO;

  // Qué dice el tamizaje para el cardio: 'condicion' (declaró algo), 'sin-dato' (no marcó ejercicio regular) o 'apto'.
  function estadoDeSalud(perfil) {
    const h = (perfil && perfil.health) || {}, t = h.screening || {};
    const d = h.diabetes || {};
    if (t.cvMetabolicRenal || (h.diet && h.diet.renal) || t.symptoms || d.medication || (d.type && d.type !== 'none')) return 'condicion';
    return t.regularExercise ? 'apto' : 'sin-dato';
  }

  const AVISO = {
    condicion: 'Por lo que declaraste en Salud, quédate en este ritmo suave y consulta a un médico antes de subir la intensidad.',
    'sin-dato': 'Empieza con este ritmo suave. Si tienes presión alta, un problema del corazón, diabetes o síntomas, consulta a un médico antes de subirlo. Si ya haces ejercicio regular, márcalo en Perfil, en la sección Salud de tus datos.',
    apto: null,
  };

  // { sesiones, minutos, minutosSemana, tipo, regla, salud, aviso, fuentes }. `minutos` es solo un ejemplo de reparto parejo.
  function prescribirCardio(perfil) {
    const salud = estadoDeSalud(perfil);
    const intensidad = salud === 'apto' ? regla('CARDIO_INTENSIDAD_PORCENTAJE_FCMAX') : regla('CARDIO_INTENSIDAD_PRUDENTE_PORCENTAJE_FCMAX');
    const meta = regla('CARDIO_MINIMO_SALUD'), veces = regla('CARDIO_SESIONES'), separacion = regla('CARDIO_SEPARACION_HORAS');
    const [fcMin, fcMax] = intensidad.valor, sesiones = veces.valor, minutosSemana = meta.valor;
    return {
      sesiones, minutosSemana, minutos: Math.round(minutosSemana / sesiones),
      tipo: `Caminata rápida, bici o elíptica, a un ritmo que te deje conversar (cerca del ${fcMin}-${fcMax} % de tu frecuencia cardíaca máxima).`,
      regla: `Es la meta para tu salud, en cualquier fase. Reparte los minutos como te acomode. Si hoy haces menos, súbelos poco a poco. En promedio, sumar cardio no frena la ganancia de músculo ni de fuerza máxima. Sí puede restar fuerza explosiva (saltos, velocidad): si eso te importa, sepáralo de las pesas al menos ${separacion.valor} horas.`,
      salud, aviso: AVISO[salud],
      fuentes: [...new Set([].concat(...[meta, veces, intensidad, separacion].map(r => r.fuentes)))],
    };
  }

  return { prescribirCardio };
});
