/* Lo logrado: las series de la semana por músculo y las medallas (DEC-060). Funciones puras: todo se calcula del historial, no guardan nada.
 *
 * Series por músculo: la misma cuenta del plan (DEC-014: directa 1, indirecta 0,5; lo que está sin verificar no suma) y la meta es lo que TU plan da en la semana, nunca más.
 * Medallas: por constancia (semanas completas, no hace falta que sean seguidas) o por progresión (subir de peso). Nunca por hacer más series, y una sesión con
 * dolor no cuenta para las de progresión. Al salir del historial, corregir un número mal escrito también corrige la medalla. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./knowledge.js'), require('./core-v2/registro.js'), require('./core-v2/catalogo.js'), require('./core-v2/reparto.js'), require('./core-v2/cierre.js'), require('./core-v2/descarga.js'));
  else root.LOGROS = factory(root.KNOWLEDGE, root.CORE_V2_REGISTRO, root.CORE_V2_CATALOGO, root.CORE_V2_REPARTO, root.CORE_V2_CIERRE, root.CORE_V2_DESCARGA);
})(typeof self !== 'undefined' ? self : this, function (K, REGISTRO, CATALOGO, REPARTO, CIERRE, DESCARGA) {
  'use strict';
  const esFecha = f => typeof f === 'string' && /^\d{4}-\d\d-\d\d$/.test(f); // un archivo importado puede traer cualquier cosa
  const MUSCULOS = Object.keys(K.MUSCLE_LABELS);
  const pesos = {}, pesosDe = id => pesos[id] || (pesos[id] = CATALOGO.variantePorId(id) ? REPARTO.pesosDe(CATALOGO, id) : {});

  /* ---------- Las series de esta semana ---------- */
  // Devuelve [{ id, nombre, hechas, meta, parte (0 a 1), con: [ejercicios], toca: el nombre del próximo día del plan que lo trabaja, o null }], en el orden de MUSCLE_LABELS.
  function musculosDeLaSemana(perfil, hoy) {
    const plan = perfil.planGuardado.plan, lunes = CIERRE.lunes(hoy), hechas = {}, con = {};
    (perfil.workouts || []).filter(w => esFecha(w.date) && CIERRE.lunes(w.date) === lunes).forEach(w => Object.entries(pesosDe(w.exerciseId)).forEach(([m, p]) => {
      hechas[m] = (hechas[m] || 0) + p; (con[m] = con[m] || new Set()).add(CATALOGO.variantePorId(w.exerciseId).nombre);
    }));
    const dias = CIERRE.semana(perfil.sessions, plan.sesiones.map(s => s.nombre), hoy).dias;
    // En la semana de descarga (DEC-057) la meta baja igual que las series.
    const resta = DESCARGA.descargaActiva(perfil, hoy) ? 1 - REGISTRO.valor('DESCARGA_REDUCCION_VOLUMEN_PORCENTAJE') / 100 : 1;
    return MUSCULOS.map(id => {
      const meta = Math.round((plan.semanal[id] ? plan.semanal[id].cubierto : 0) * resta * 10) / 10, h = hechas[id] || 0, dia = plan.sesiones.find((s, i) => !dias[i] && s.ejercicios.some(e => pesosDe(e.varianteId)[id]));
      return { id, nombre: K.MUSCLE_LABELS[id], hechas: h, meta, parte: meta ? Math.min(1, h / meta) : 0, con: [...(con[id] || [])], toca: dia ? dia.nombre : null };
    });
  }

  /* ---------- Medallas ---------- */
  // `semanas`: cuántas semanas completas pide. `salto`: cuánto hay que subir en un ejercicio desde que empezaste, según la unidad del perfil.
  const MEDALLAS = [
    { id: 'bosque', nombre: 'Bosque', semanas: 2 }, { id: 'roca', nombre: 'Roca', semanas: 4 }, { id: 'nubes', nombre: 'Mar de nubes', semanas: 6 }, { id: 'nieve', nombre: 'Nieve alta', semanas: 8 },
    { id: 'escalon', nombre: 'Primer peso nuevo', pide: 'Sube de peso por primera vez en un ejercicio' }, { id: 'record', nombre: 'Récord', pide: 'Supera tu mejor top set' }, { id: 'mas10', salto: { kg: 10, lb: 20 } },
  ];
  // Las semanas en las que se entrenaron todos los días del plan, con la fecha del día que la completó. Una sesión a medias cuenta como entrenamiento (DEC-058).
  // `diasPlan`, en cada sesión, es cuántos días tenía el plan ese día; las sesiones anteriores a DEC-060 no lo traen y usan el plan de hoy.
  function semanasCompletas(sesiones, diasHoy) {
    const porSemana = new Map();
    (sesiones || []).filter(s => esFecha(s.date) && s.setsDone > 0).sort((a, b) => a.date.localeCompare(b.date) || (a.finishedAt || 0) - (b.finishedAt || 0)).forEach(s => { const l = CIERRE.lunes(s.date); if (!porSemana.has(l)) porSemana.set(l, []); porSemana.get(l).push(s); });
    const fechas = [];
    porSemana.forEach(l => { const dias = new Set(); for (const s of l) { dias.add(s.dayIndex); if (dias.size >= (s.diasPlan || diasHoy)) { fechas.push(s.date); return; } } });
    return fechas;
  }
  // Las sesiones en las que se anotó dolor: en una serie registrada, o `conDolor` si fue en una que no llegó a registrar.
  const sesionesConDolor = perfil => new Set((perfil.workouts || []).filter(w => Number(w.pain) > 0).map(w => w.sessionId || w.date).concat((perfil.sessions || []).filter(s => s.conDolor).map(s => s.sessionId)));
  // La primera fecha de cada logro de peso. No cuentan el peso corporal (ahí el número puede ser ayuda, DEC-054) ni las sesiones con dolor, que tampoco suben la vara: el logro se
  // gana cuando se repite sin dolor.
  function progresion(perfil, salto) {
    const out = {}, anota = (k, f) => { if (!out[k] || f < out[k]) out[k] = f; }, epley = w => w.weight * (1 + w.reps / 30), porVariante = new Map(), dolor = sesionesConDolor(perfil);
    (perfil.workouts || []).filter(w => w.weight > 0 && w.reps > 0 && esFecha(w.date) && !dolor.has(w.sessionId || w.date) && CATALOGO.variantePorId(w.exerciseId) && !CATALOGO.variantePorId(w.exerciseId).pesoCorporal).forEach(w => {
      if (!porVariante.has(w.exerciseId)) porVariante.set(w.exerciseId, new Map());
      const v = porVariante.get(w.exerciseId), k = w.sessionId || w.date;
      if (!v.has(k)) v.set(k, []);
      v.get(k).push(w);
    });
    porVariante.forEach(sesiones => {
      let primero = null, max = 0, mejorTop = 0;
      [...sesiones.values()].sort((a, b) => a[0].date.localeCompare(b[0].date) || (a[0].savedAt || 0) - (b[0].savedAt || 0)).forEach(l => {
        const alto = Math.max(...l.map(w => w.weight)), top = Math.max(0, ...l.filter(w => w.setType === 'top').map(epley)), f = l[0].date;
        if (primero != null && alto > max) { anota('escalon', f); if (alto - primero >= salto) anota('mas10', f); }
        if (mejorTop && top > mejorTop) anota('record', f);
        if (primero == null) primero = alto;
        max = Math.max(max, alto); mejorTop = Math.max(mejorTop, top);
      });
    });
    return out;
  }
  // Devuelve [{ id, nombre, pide, fecha (null si falta), llevas, de }]; `llevas` y `de` solo en las de constancia.
  function medallas(perfil) {
    const unidad = perfil.data.plateUnit === 'lb' ? 'lb' : 'kg', salto = MEDALLAS.find(m => m.salto).salto[unidad];
    const semanas = semanasCompletas(perfil.sessions, perfil.planGuardado.plan.sesiones.length), subio = progresion(perfil, salto);
    return MEDALLAS.map(m => m.semanas
      ? { id: m.id, nombre: m.nombre, pide: `Entrena todos los días de tu plan en ${m.semanas} semanas. No tienen que ser seguidas`, fecha: semanas[m.semanas - 1] || null, llevas: Math.min(semanas.length, m.semanas), de: m.semanas }
      : { id: m.id, nombre: m.salto ? `${salto} ${unidad === 'lb' ? 'libras' : 'kilos'} más` : m.nombre, pide: m.pide || `Suma ${salto} ${unidad} a un ejercicio desde que empezaste`, fecha: subio[m.id] || null });
  }
  // Las que trajo una sesión: las de ahora que sin esa sesión no estarían.
  function nuevasDe(perfil, sessionId) {
    const sin = Object.assign({}, perfil, { sessions: (perfil.sessions || []).filter(s => s.sessionId !== sessionId), workouts: (perfil.workouts || []).filter(w => w.sessionId !== sessionId) });
    const antes = new Set(medallas(sin).filter(m => m.fecha).map(m => m.id));
    return medallas(perfil).filter(m => m.fecha && !antes.has(m.id));
  }

  return { MUSCULOS, MEDALLAS, musculosDeLaSemana, medallas, nuevasDe };
});
