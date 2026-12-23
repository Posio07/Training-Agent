/* Núcleo del generador · núcleo v2. Aviso de descarga (DEC-057): cuándo toca la semana de menos series que ya recomendaba DEC-048.
 *
 * Avisa por dos caminos, y siempre es una recomendación:
 *   - por tiempo: a las 4 semanas seguidas de entrenamiento (DESCARGA_INTERVALO_SEMANAS), con más firmeza a las 6;
 *   - antes, si baja el rendimiento: en la mayoría de los ejercicios de la última semana se levantó menos que la vez anterior.
 * Las semanas se cuentan desde la primera sesión, desde la última descarga o desde la última pausa de más de una semana sin entrenar.
 * No cambia el plan ni las series de la sesión: el usuario decide y hace menos series.
 *
 * Estado, en `perfil.descarga`: { inicio: la fecha en que empezó la última, previa: la de la anterior, ahoraNo: la fecha en que dijo "Ahora no" }. No se exporta. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./registro.js'), require('./catalogo.js'));
  else root.CORE_V2_DESCARGA = factory(root.CORE_V2_REGISTRO, root.CORE_V2_CATALOGO);
})(typeof self !== 'undefined' ? self : this, function (REGISTRO, CATALOGO) {
  'use strict';

  const valor = id => REGISTRO.valor(id);
  const dias = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
  const semana = () => valor('DIAS_SEMANA');
  const duracion = () => valor('DESCARGA_DURACION_SEMANAS') * semana(); // en días
  const sumar = (fecha, n) => new Date(Date.parse(fecha) + n * 86400000).toISOString().split('T')[0];

  // ¿Está en su semana de descarga? Devuelve el último día, o null.
  function descargaActiva(perfil, hoy) {
    const inicio = perfil.descarga && perfil.descarga.inicio;
    if (!inicio) return null;
    const d = dias(inicio, hoy);
    return d >= 0 && d < duracion() ? sumar(inicio, duracion() - 1) : null;
  }

  // Desde cuándo entrena sin descanso, o null si no hay sesiones o la última quedó a más de una semana (ya está descansando).
  function inicioDelBloque(perfil, hoy) {
    const inicio = perfil.descarga && perfil.descarga.inicio, desde = inicio ? sumar(inicio, duracion()) : '';
    const fechas = [...new Set((perfil.workouts || []).map(w => w.date).filter(f => f && f >= desde && f <= hoy))].sort();
    if (!fechas.length || dias(fechas[fechas.length - 1], hoy) > duracion()) return null;
    let i = fechas.length - 1;
    while (i > 0 && dias(fechas[i - 1], fechas[i]) <= duracion()) i--;
    return fechas[i];
  }

  // La serie más pesada de una sesión (a igual peso, la de más repeticiones).
  const mejorSerie = filas => filas.reduce((m, f) => (f.weight > m.weight || (f.weight === m.weight && f.reps > m.reps) ? f : m));

  // Ejercicios de la última semana frente a la vez anterior dentro del mismo bloque: { bajaron, comparados }. Bajó el que hizo menos peso o menos repeticiones sin
  // subir lo otro: levantar más peso con menos repeticiones es progreso, no una caída. Las sesiones con dolor anotado no se comparan, ni el
  // peso corporal y las bandas, donde el número anotado puede ser ayuda (DEC-054) y bajarlo es mejorar.
  function rendimiento(perfil, hoy, desde) {
    const porVariante = {};
    (perfil.workouts || []).filter(w => w.date >= desde && w.date <= hoy).forEach(w => {
      const v = porVariante[w.exerciseId] || (porVariante[w.exerciseId] = {});
      (v[w.sessionId] = v[w.sessionId] || []).push(w);
    });
    let bajaron = 0, comparados = 0;
    Object.keys(porVariante).filter(id => !(CATALOGO.variantePorId(id) || {}).pesoCorporal).map(id => porVariante[id]).forEach(sesiones => {
      const s = Object.values(sesiones).filter(f => !f.some(w => w.pain > 0)).sort((a, b) => b[0].date.localeCompare(a[0].date) || (b[0].savedAt || 0) - (a[0].savedAt || 0));
      if (s.length < 2 || dias(s[0][0].date, hoy) >= semana()) return;
      const a = mejorSerie(s[0]), b = mejorSerie(s[1]);
      comparados++;
      if (a.weight <= b.weight && a.reps <= b.reps && (a.weight < b.weight || a.reps < b.reps)) bajaron++;
    });
    return { bajaron, comparados };
  }

  /* Devuelve { tipo, ... }: 'en-descarga' { hasta } · 'toca' { semanas, firme } · 'rendimiento' { bajaron, comparados } · null si no hay nada que avisar. */
  function avisoDeDescarga(perfil, hoy) {
    const hasta = descargaActiva(perfil, hoy);
    if (hasta) return { tipo: 'en-descarga', hasta };
    const ahoraNo = perfil.descarga && perfil.descarga.ahoraNo;
    if (ahoraNo && dias(ahoraNo, hoy) < semana()) return null;
    const desde = inicioDelBloque(perfil, hoy);
    if (!desde) return null;
    const semanas = Math.floor(dias(desde, hoy) / semana()), [minimo, maximo] = valor('DESCARGA_INTERVALO_SEMANAS');
    if (semanas >= minimo) return { tipo: 'toca', semanas, firme: semanas >= maximo };
    const r = rendimiento(perfil, hoy, desde);
    return r.comparados >= valor('AVISO_DESCARGA_EJERCICIOS_MIN') && r.bajaron > r.comparados / 2 ? Object.assign({ tipo: 'rendimiento' }, r) : null;
  }

  // Las tres se llaman con un botón del usuario.
  // `previa`: la descarga anterior, para que cancelar la nueva no borre desde cuándo se cuenta.
  function empezar(perfil, hoy) { perfil.descarga = { inicio: hoy, previa: (perfil.descarga && perfil.descarga.inicio) || null }; }
  function ahoraNo(perfil, hoy) { perfil.descarga = Object.assign({}, perfil.descarga, { ahoraNo: hoy }); }
  function deshacer(perfil) { const previa = perfil.descarga && perfil.descarga.previa; perfil.descarga = previa ? { inicio: previa } : null; }

  return { descargaActiva, avisoDeDescarga, empezar, ahoraNo, deshacer };
});
