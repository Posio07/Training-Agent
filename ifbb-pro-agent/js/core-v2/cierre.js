/* Núcleo del generador · núcleo v2. Cómo cierra una sesión y cómo va la semana (DEC-058). Funciones puras: no guardan ni exportan nada.
 *
 * La cima es solo para la sesión completa. Si quedan series, "acampas": lo hecho se guarda y el día cuenta como entrenado (T5b), pero no se festeja.
 *   - Lo que duele no cuenta como pendiente: nadie tiene que entrenar con dolor para llegar a la cima.
 *   - En semana de descarga (DEC-057) la meta es la parte de las series que pide la descarga (DESCARGA_REDUCCION_VOLUMEN_PORCENTAJE).
 *   - Una sesión corta ("hoy tengo X min") completa es una cima.
 *   - Sin ninguna serie registrada no hay sesión: no se guarda nada.
 * Nunca se premia hacer más series que las del plan. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./registro.js'));
  else root.CORE_V2_CIERRE = factory(root.CORE_V2_REGISTRO);
})(typeof self !== 'undefined' ? self : this, function (REGISTRO) {
  'use strict';

  const DIA_MS = 86400000, SEMANA = REGISTRO.valor('DIAS_SEMANA');

  // ¿Anotó dolor hoy en este ejercicio?
  const doleHoy = (sm, i) => sm.exercises[i].dolorHoy > 0 || sm.values[i].some(v => Number(v.pain) > 0);
  // ¿Hay que cuidarse en este ejercicio? Por un dolor de hoy, o por una zona marcada de antes a la que le exige mucho (DEC-034).
  const conDolor = (sm, i) => !!sm.exercises[i].restriccion || doleHoy(sm, i);

  // `sm`: la sesión (forma de sessionStore.newSession). `opciones`: { enDescarga }.
  // Devuelve { tipo, hechas, total, faltan, parte, dolor, fiesta, pendientes: [{ nombre, series }] }, con `tipo`:
  //   'vacia' (no hay nada que guardar) · 'cima' · 'dolor' (paró con dolor) · 'campamento'.
  function evaluar(sm, opciones) {
    const cuenta = sm.exercises.map((e, i) => ({ nombre: e.name, series: sm.values[i].filter(v => !v.done).length, total: sm.values[i].length, dolor: conDolor(sm, i) }));
    const total = cuenta.reduce((a, c) => a + c.total, 0), hechas = total - cuenta.reduce((a, c) => a + c.series, 0);
    const dolor = !!sm.huboDolor || sm.exercises.some((_, i) => doleHoy(sm, i)); // una zona marcada de otra sesión no dice que hoy dolió
    let faltan = cuenta.reduce((a, c) => a + (c.dolor ? 0 : c.series), 0);
    if (opciones && opciones.enDescarga) faltan = Math.min(faltan, Math.max(0, Math.ceil(total * (1 - REGISTRO.valor('DESCARGA_REDUCCION_VOLUMEN_PORCENTAJE') / 100)) - hechas));
    // Si todo lo que hay en la sesión duele, parar no es una cima: es cuidarse.
    const todoDuele = hechas < total && !cuenta.some(c => c.total && !c.dolor);
    if (todoDuele && !dolor) faltan = total - hechas;
    const tipo = !hechas ? 'vacia' : !faltan && !todoDuele ? 'cima' : dolor ? 'dolor' : 'campamento';
    return {
      tipo, hechas, total, faltan, dolor,
      parte: tipo === 'cima' ? 1 : total ? hechas / total : 0,
      fiesta: tipo === 'cima' && !dolor && !cuenta.some(c => c.dolor && c.series),
      // Con dolor no se muestra una lista de lo que "falta".
      pendientes: tipo === 'campamento' ? cuenta.filter(c => c.series && (todoDuele || !c.dolor)).map(c => ({ nombre: c.nombre, series: c.series })) : [],
    };
  }

  /* ---------- La semana ---------- */

  // El lunes de la semana de una fecha 'AAAA-MM-DD', en milisegundos.
  function lunes(fecha) {
    const t = Date.parse(fecha + 'T00:00:00Z');
    return t - ((new Date(t).getUTCDay() + SEMANA - 1) % SEMANA) * DIA_MS;
  }
  // Qué parte de la subida se hizo en una sesión terminada. Sin la marca `cima` (un archivo importado), cuenta si se hicieron todas las series.
  const parteDe = s => (s.cima === true || (s.cima == null && s.setsTotal > 0 && s.setsDone >= s.setsTotal) ? 1 : s.setsTotal ? s.setsDone / s.setsTotal : 0);

  // La semana del calendario (lunes a domingo). `dias`: los nombres de los días del plan actual. Cada día cuenta una vez, con su mejor sesión, aunque se repita.
  // Devuelve { numero (semanas desde la primera sesión, desde 1), dias: [parte de 0 a 1], entrenos, cimas, completa }.
  function semana(sesiones, dias, hoy) {
    const terminadas = (sesiones || []).filter(s => s.date && s.setsDone > 0), esta = lunes(hoy);
    const primera = terminadas.length ? Math.min(...terminadas.map(s => lunes(s.date))) : esta;
    const partes = dias.map((nombre, i) => Math.max(0, ...terminadas.filter(s => lunes(s.date) === esta && s.dayIndex === i && s.dayName === nombre).map(parteDe)));
    const entrenos = partes.filter(Boolean).length;
    return { numero: Math.max(1, Math.round((esta - primera) / (SEMANA * DIA_MS)) + 1), dias: partes, entrenos, cimas: partes.filter(p => p === 1).length, completa: dias.length > 0 && entrenos === dias.length };
  }

  // Las últimas `n` semanas con sus sesiones: [{ numero, partes: [parte de 0 a 1, una por sesión] }], de la más vieja a la actual.
  function ultimasSemanas(sesiones, hoy, n) {
    const terminadas = (sesiones || []).filter(s => s.date && s.setsDone > 0), esta = semana(sesiones, [], hoy).numero;
    return Array.from({ length: Math.min(n, esta) }, (_, i) => {
      const atras = Math.min(n, esta) - 1 - i, ini = lunes(hoy) - atras * SEMANA * DIA_MS;
      return { numero: esta - atras, partes: terminadas.filter(s => lunes(s.date) === ini).map(parteDe).sort((a, b) => b - a) };
    });
  }

  return { conDolor, doleHoy, evaluar, lunes, semana, ultimasSemanas, parteDe };
});
