/* Tendencia del peso con promedios semanales (DEC-055). Funciones puras sobre el registro de mediciones (`perfil.log`).
 *
 * Un pesaje suelto sube y baja por agua, comida y sal: el ritmo sale de comparar PROMEDIOS de semanas, no el primer pesaje con el último.
 * Las semanas son bloques de 7 días contados hacia atrás desde el último pesaje, así la más reciente siempre está completa. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PESO = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const DIA = 86400000;
  // Comparar promedios semanales de varios pesajes: Iraki et al. 2019 (IRAKI, revisión narrativa, texto completo). No fija cuántos pesajes ni semanas:
  const PESAJES_POR_SEMANA = 3; // criterio propio (E4): el mínimo del "3-4 días por semana" que ya pedía la app
  const SEMANAS_MINIMAS = 2; // hacen falta dos promedios para medir un cambio (pedido de Emanuel, 2026-12-22)
  const SEMANAS_MAXIMAS = 4; // criterio propio (E4): más semanas atrás ya no describen lo que pasa ahora

  const dia = iso => Math.round(Date.parse(iso + 'T00:00:00Z') / DIA);
  const media = xs => xs.reduce((a, b) => a + b, 0) / xs.length;

  // Un peso por día (el promedio, si hubo varios), del más viejo al más nuevo. `desde`: ignora lo anterior a esa fecha.
  function porDia(log, desde) {
    const dias = {};
    (log || []).filter(e => e && e.weightKg > 0 && isFinite(dia(e.date)) && (!desde || e.date >= desde)).forEach(e => { (dias[dia(e.date)] = dias[dia(e.date)] || []).push(e.weightKg); });
    return Object.keys(dias).map(Number).sort((a, b) => a - b).map(d => ({ dia: d, peso: media(dias[d]) }));
  }

  // El peso de ahora: el promedio de los 7 días que terminan en el último pesaje, o null si no hay pesajes (DEC-062). `hoy`: ignora los anotados con una
  // fecha futura.
  function reciente(log, hoy) {
    const puntos = porDia((log || []).filter(e => !hoy || (e && e.date <= hoy))), ultimo = puntos.length ? puntos[puntos.length - 1].dia : 0;
    return puntos.length ? media(puntos.filter(p => ultimo - p.dia < 7).map(p => p.peso)) : null;
  }

  // Las últimas semanas con pesajes suficientes, de la más vieja a la más nueva: [{ promedio, pesajes, dia }], con `dia` el centro de sus pesajes.
  function semanas(log, desde) {
    const puntos = porDia(log, desde);
    if (!puntos.length) return [];
    const ultimo = puntos[puntos.length - 1].dia, bloques = {};
    puntos.forEach(p => { const k = Math.floor((ultimo - p.dia) / 7); if (k < SEMANAS_MAXIMAS) (bloques[k] = bloques[k] || []).push(p); });
    return Object.keys(bloques).map(Number).sort((a, b) => b - a).filter(k => bloques[k].length >= PESAJES_POR_SEMANA)
      .map(k => ({ promedio: media(bloques[k].map(p => p.peso)), pesajes: bloques[k].length, dia: media(bloques[k].map(p => p.dia)), atras: k }));
  }

  // El ritmo real en kg por semana (negativo si baja): la recta que mejor pasa por los promedios semanales. `ritmoKg` es null si faltan pesajes: hacen
  // falta la semana más reciente y al menos otra. Devuelve { ritmoKg, semanas }.
  function ritmo(log, desde) {
    const s = semanas(log, desde);
    if (s.length < SEMANAS_MINIMAS || s[s.length - 1].atras !== 0) return { ritmoKg: null, semanas: s };
    const mx = media(s.map(x => x.dia)), my = media(s.map(x => x.promedio));
    const porDiaKg = s.reduce((a, x) => a + (x.dia - mx) * (x.promedio - my), 0) / s.reduce((a, x) => a + (x.dia - mx) * (x.dia - mx), 0);
    return { ritmoKg: porDiaKg * 7, semanas: s };
  }

  return { PESAJES_POR_SEMANA, SEMANAS_MINIMAS, reciente, semanas, ritmo };
});
