/* Lo logrado: las series de la semana por músculo y las medallas (DEC-060). Funciones puras: todo se calcula del historial, no guardan nada.
 *
 * Series por músculo: la misma cuenta del plan (DEC-014: directa 1, indirecta 0,5; lo que está sin verificar no suma) y la meta es lo que TU plan da en la semana, nunca más.
 * Medallas (DEC-060 y DEC-069): por entrenar, por constancia (semanas completas, no hace falta que sean seguidas), por progresar y por cuidarse. Nunca por hacer más series, comer menos ni
 * bajar de peso, y una sesión con dolor no cuenta para las de fuerza. Al salir del historial, corregir un número mal escrito también corrige la medalla. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./knowledge.js'), require('./engine.js'), require('./peso.js'), require('./core-v2/registro.js'), require('./core-v2/catalogo.js'), require('./core-v2/reparto.js'), require('./core-v2/cierre.js'), require('./core-v2/descarga.js'));
  else root.LOGROS = factory(root.KNOWLEDGE, root.ENGINE, root.PESO, root.CORE_V2_REGISTRO, root.CORE_V2_CATALOGO, root.CORE_V2_REPARTO, root.CORE_V2_CIERRE, root.CORE_V2_DESCARGA);
})(typeof self !== 'undefined' ? self : this, function (K, ENGINE, PESO, REGISTRO, CATALOGO, REPARTO, CIERRE, DESCARGA) {
  'use strict';
  const dias = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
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
  // `semanas`, `entrenos`, `pesos`, `records`, `toneladas`, `pesajes`: cuántos pide. `salto` y `barra`: según la unidad del perfil. `reps` de `en`: repeticiones en una serie. Las cantidades son
  // de diseño (DEC-060 y DEC-069), sin respaldo científico: no son metas de entrenamiento.
  const LB = 0.45359237, DOMINADAS = ['back.pull_up'], FONDOS = ['chest.dip_parallel', 'triceps.dips'], DESCANSO_LARGO = 10, MADRUGA = 7, NOCHE = 20;
  const MEDALLAS = [
    { id: 'dia1', nombre: 'Primer entreno', fam: 'presencia', entrenos: 1 }, { id: 'dias10', nombre: '10 entrenos', fam: 'presencia', entrenos: 10 }, { id: 'dias25', nombre: '25 entrenos', fam: 'presencia', entrenos: 25 }, { id: 'dias50', nombre: '50 entrenos', fam: 'presencia', entrenos: 50 }, { id: 'dias100', nombre: '100 entrenos', fam: 'presencia', entrenos: 100 }, { id: 'dias200', nombre: '200 entrenos', fam: 'presencia', entrenos: 200 },
    { id: 'bosque', nombre: 'Bosque', fam: 'constancia', semanas: 2 }, { id: 'roca', nombre: 'Roca', fam: 'constancia', semanas: 4 }, { id: 'nubes', nombre: 'Mar de nubes', fam: 'constancia', semanas: 6 }, { id: 'nieve', nombre: 'Nieve alta', fam: 'constancia', semanas: 8 }, { id: 'estacion', nombre: 'Tres meses', fam: 'constancia', semanas: 12 }, { id: 'medioanio', nombre: 'Medio año', fam: 'constancia', semanas: 26 }, { id: 'anio', nombre: 'Un año', fam: 'constancia', semanas: 52 },
    { id: 'regreso', nombre: 'De vuelta', fam: 'constancia', pide: `Vuelve a entrenar después de ${DESCANSO_LARGO} días o más` },
    { id: 'escalon', nombre: 'Primer peso nuevo', fam: 'fuerza', pesos: 1, pide: 'Sube de peso por primera vez en un ejercicio' }, { id: 'pesos10', nombre: '10 pesos nuevos', fam: 'fuerza', pesos: 10 }, { id: 'pesos25', nombre: '25 pesos nuevos', fam: 'fuerza', pesos: 25 },
    { id: 'record', nombre: 'Récord', fam: 'fuerza', records: 1, pide: 'Supera tu mejor top set' }, { id: 'records10', nombre: '10 récords', fam: 'fuerza', records: 10 }, { id: 'mas10', fam: 'fuerza', salto: { kg: 10, lb: 20 } }, { id: 'mas20', fam: 'fuerza', salto: { kg: 20, lb: 40 } },
    { id: 'disco1', fam: 'discos', barra: { kg: 60, lb: 135 } }, { id: 'disco2', fam: 'discos', barra: { kg: 100, lb: 225 } },
    { id: 'dominada1', nombre: 'Primera dominada', fam: 'propio', reps: 1, en: DOMINADAS }, { id: 'dominadas5', nombre: '5 dominadas', fam: 'propio', reps: 5, en: DOMINADAS }, { id: 'dominadas10', nombre: '10 dominadas', fam: 'propio', reps: 10, en: DOMINADAS }, { id: 'fondos5', nombre: '5 fondos', fam: 'propio', reps: 5, en: FONDOS }, { id: 'fondos10', nombre: '10 fondos', fam: 'propio', reps: 10, en: FONDOS },
    { id: 'ton10', nombre: '10 toneladas', fam: 'movido', toneladas: 10 }, { id: 'ton50', nombre: '50 toneladas', fam: 'movido', toneladas: 50 }, { id: 'ton100', nombre: '100 toneladas', fam: 'movido', toneladas: 100 },
    { id: 'descarga', nombre: 'Descarga cumplida', fam: 'cuidarte', pide: 'Entrena los días de tu plan en tu semana de descarga, dejando series sin hacer' }, { id: 'pesaje', nombre: 'Cuatro semanas de pesajes', fam: 'cuidarte', pesajes: 4 },
    { id: 'temprano', nombre: 'Madrugón', fam: 'momentos', pide: `Empieza un entrenamiento antes de las ${MADRUGA} de la mañana` }, { id: 'noche', nombre: 'Luz de luna', fam: 'momentos', pide: `Empieza un entrenamiento después de las ${NOCHE - 12} de la noche` },
  ];
  const FAMILIAS = [['presencia', 'Presencia'], ['constancia', 'Constancia'], ['fuerza', 'Más fuerte que ayer'], ['discos', 'Los discos'], ['propio', 'Tu propio peso'], ['movido', 'Todo lo que has movido'], ['cuidarte', 'Cuidarte'], ['momentos', 'Momentos']];

  // Las sesiones con al menos una serie, de la más vieja a la más nueva. Una sesión a medias cuenta como entrenamiento (DEC-058).
  const entrenos = sesiones => (sesiones || []).filter(s => esFecha(s.date) && s.setsDone > 0).sort((a, b) => a.date.localeCompare(b.date) || (a.finishedAt || 0) - (b.finishedAt || 0));
  // Las semanas en las que se entrenaron todos los días del plan, con la fecha del día que la completó.
  // `diasPlan`, en cada sesión, es cuántos días tenía el plan ese día; las sesiones anteriores a DEC-060 no lo traen y usan el plan de hoy.
  function semanasCompletas(sesiones, diasHoy, grupo = s => CIERRE.lunes(s.date)) {
    const porSemana = new Map();
    entrenos(sesiones).forEach(s => { const l = grupo(s); if (!porSemana.has(l)) porSemana.set(l, []); porSemana.get(l).push(s); });
    const fechas = [];
    porSemana.forEach(l => { const dias = new Set(); for (const s of l) { dias.add(s.dayIndex); if (dias.size >= (s.diasPlan || diasHoy)) { fechas.push(s.date); return; } } });
    return fechas;
  }
  // Las sesiones en las que se anotó dolor: en una serie registrada, o `conDolor` si fue en una que no llegó a registrar.
  const sesionesConDolor = perfil => new Set((perfil.workouts || []).filter(w => Number(w.pain) > 0).map(w => w.sessionId || w.date).concat((perfil.sessions || []).filter(s => s.conDolor).map(s => s.sessionId)));
  // Las series que cuentan para las medallas de fuerza, por fecha: con repeticiones, de un ejercicio que existe y de una sesión sin dolor.
  function seriesSanas(perfil) {
    const dolor = sesionesConDolor(perfil);
    return (perfil.workouts || []).filter(w => w.reps > 0 && esFecha(w.date) && !dolor.has(w.sessionId || w.date) && CATALOGO.variantePorId(w.exerciseId)).sort((a, b) => a.date.localeCompare(b.date) || (a.savedAt || 0) - (b.savedAt || 0));
  }
  // Los logros de peso, en orden: { pesos: [fechas], records: [fechas], subidas: [[cuánto, fecha]] }. No cuentan el peso corporal (ahí el número puede ser ayuda, DEC-054) ni las sesiones
  // con dolor, que tampoco suben la vara: el logro se gana cuando se repite sin dolor.
  function progresion(series) {
    const pesos = [], records = [], subidas = [], epley = w => w.weight * (1 + w.reps / 30), porVariante = new Map();
    series.filter(w => w.weight > 0 && !CATALOGO.variantePorId(w.exerciseId).pesoCorporal).forEach(w => {
      if (!porVariante.has(w.exerciseId)) porVariante.set(w.exerciseId, new Map());
      const v = porVariante.get(w.exerciseId), k = w.sessionId || w.date;
      if (!v.has(k)) v.set(k, []);
      v.get(k).push(w);
    });
    porVariante.forEach(sesiones => {
      let primero = null, max = 0, mejorTop = 0;
      sesiones.forEach(l => {
        const alto = Math.max(...l.map(w => w.weight)), top = Math.max(0, ...l.filter(w => w.setType === 'top').map(epley)), f = l[0].date;
        if (primero != null && alto > max) { pesos.push(f); subidas.push([alto - primero, f]); }
        if (mejorTop && top > mejorTop) records.push(f);
        if (primero == null) primero = alto;
        max = Math.max(max, alto); mejorTop = Math.max(mejorTop, top);
      });
    });
    const orden = (a, b) => a.localeCompare(b);
    return { pesos: pesos.sort(orden), records: records.sort(orden), subidas: subidas.sort((a, b) => orden(a[1], b[1])) };
  }
  // Los días en que se completó una semana (de lunes a domingo) con los pesajes que ya pide la app (DEC-055). No mira cuánto dio la báscula.
  function semanasPesadas(log) {
    const porSemana = new Map();
    [...new Set((log || []).filter(e => e && esFecha(e.date) && e.weightKg > 0).map(e => e.date))].sort().forEach(f => { const l = CIERRE.lunes(f); porSemana.set(l, (porSemana.get(l) || []).concat(f)); });
    return [...porSemana.values()].filter(l => l.length >= PESO.PESAJES_POR_SEMANA).map(l => l[PESO.PESAJES_POR_SEMANA - 1]);
  }
  // A un menor, a quien declaró una señal de comer muy poco o a quien la app no le arma dieta (DEC-061 y DEC-062) no se le premia pesarse.
  function sinPesajes(d) { return ENGINE.esMenor(d) || !!((d.health && d.health.senales) || []).length || !!ENGINE.computeHealthScreen(ENGINE.normalizeProfile(d)).dietBlock; }

  // Devuelve [{ id, fam, nombre, pide, fecha (null si falta), llevas, de, que }]; `llevas`, `de` y `que` solo en las que se cuentan.
  function medallas(perfil) {
    const unidad = perfil.data.plateUnit === 'lb' ? 'lb' : 'kg', sesiones = entrenos(perfil.sessions), diasHoy = perfil.planGuardado.plan.sesiones.length, series = seriesSanas(perfil);
    const semanas = semanasCompletas(perfil.sessions, diasHoy), fuerza = progresion(series), pesajes = semanasPesadas(perfil.log), minimo = w => (w.setType === 'top' ? REGISTRO.valor('TOP_SET_REPETICIONES') : CATALOGO.variantePorId(w.exerciseId).reps)[0];
    // Todo sale de una lista de fechas en orden: la medalla se gana en la enésima.
    const cuenta = (fechas, n, que) => ({ fecha: fechas[n - 1] || null, llevas: Math.min(fechas.length, n), de: n, que });
    // Sale del mejor valor: la primera fecha en que se llegó.
    const llega = (pares, n, que) => { const p = pares.find(x => x[0] >= n); return { fecha: p ? p[1] : null, llevas: Math.min(n, Math.max(0, ...pares.map(x => x[0]))), de: n, que }; };
    const barra = series.filter(w => CATALOGO.variantePorId(w.exerciseId).barra && w.reps >= minimo(w)).map(w => [w.weight, w.date]);
    // En dominadas y fondos solo cuenta la serie con el peso vacío o en 0: con un número no se sabe si es peso de más o ayuda (DEC-054).
    const propio = en => series.filter(w => en.includes(w.exerciseId) && !(w.weight > 0)).map(w => [w.reps, w.date]);
    // Cada día del plan suma una vez por semana: repetirlo no adelanta la medalla.
    const unaVez = new Map(), repetida = w => { if (w.dayIndex == null) return false; const k = CIERRE.lunes(w.date) + ':' + w.dayIndex; if (!unaVez.has(k)) unaVez.set(k, w.sessionId); return unaVez.get(k) !== w.sessionId; };
    let suma = 0; const toneladas = series.filter(w => w.weight > 0 && !repetida(w) && !CATALOGO.variantePorId(w.exerciseId).pesoCorporal).map(w => [(suma += (w.weight * CATALOGO.variantePorId(w.exerciseId).cargas * w.reps * (unidad === 'lb' ? LB : 1)) / 1000), w.date]);
    const hora = s => (s.startedAt > 0 ? new Date(s.startedAt).getHours() : null), primera = f => (sesiones.find(f) || { date: null }).date;
    const suelta = {
      regreso: primera((s, i) => i > 0 && dias(sesiones[i - 1].date, s.date) >= DESCANSO_LARGO), temprano: primera(s => hora(s) != null && hora(s) >= 4 && hora(s) < MADRUGA), noche: primera(s => hora(s) != null && (hora(s) >= NOCHE || hora(s) < 4)),
      descarga: semanasCompletas(sesiones.filter(s => esFecha(s.descarga) && s.setsDone < s.setsTotal), diasHoy, s => s.descarga).sort()[0] || null,
    };
    const nombreUnidad = unidad === 'lb' ? 'libras' : 'kilos';
    return MEDALLAS.filter(m => !m.pesajes || !sinPesajes(perfil.data)).map(m => Object.assign({ id: m.id, fam: m.fam, nombre: m.nombre, pide: m.pide },
      m.entrenos ? { pide: `${m.entrenos === 1 ? 'Termina tu primer entrenamiento. A medias también cuenta' : `Entrena ${m.entrenos} días. Cuentan los entrenamientos a medias, y dos en un mismo día valen uno`}`, ...cuenta([...new Set(sesiones.map(s => s.date))], m.entrenos, 'entrenos') }
        : m.semanas ? { pide: `Entrena todos los días de tu plan en ${m.semanas} semanas. No tienen que ser seguidas`, ...cuenta(semanas, m.semanas, 'semanas') }
          : m.pesos ? { pide: m.pide || `Sube de peso ${m.pesos} veces, sumando todos tus ejercicios`, ...cuenta(fuerza.pesos, m.pesos, 'pesos nuevos') }
            : m.records ? { pide: m.pide || `Supera tu mejor top set ${m.records} veces, sumando todos tus ejercicios`, ...cuenta(fuerza.records, m.records, 'récords') }
              : m.salto ? { nombre: `${m.salto[unidad]} ${nombreUnidad} más`, pide: `Suma ${m.salto[unidad]} ${unidad} a un ejercicio desde que empezaste`, ...llega(fuerza.subidas, m.salto[unidad], unidad) }
                : m.barra ? { nombre: `${m.barra[unidad]} ${nombreUnidad} en la barra`, pide: `Haz una serie con ${m.barra[unidad]} ${unidad} en un ejercicio de barra, con las repeticiones de tu plan y sin dolor. Cuenta el peso total, con la barra`, ...llega(barra, m.barra[unidad], unidad) }
                  : m.reps ? { pide: `Haz ${m.reps === 1 ? 'una dominada' : `${m.reps} ${m.en === DOMINADAS ? 'dominadas' : 'fondos'} en una serie`} sin ayuda y sin dolor. Deja el peso vacío o en 0: con un número, la app no sabe si es ayuda`, ...llega(propio(m.en), m.reps, m.en === DOMINADAS ? 'dominadas' : 'fondos') }
                    : m.toneladas ? { pide: `Mueve ${m.toneladas} toneladas en total: el peso de cada serie por sus repeticiones, a tu ritmo. Con mancuernas cuentan las dos. Repetir un día en la semana no suma, y no cuentan el peso corporal ni los días con dolor`, ...llega(toneladas, m.toneladas, 'toneladas') }
                      : m.pesajes ? { pide: `Anota tu peso ${PESO.PESAJES_POR_SEMANA} días o más en ${m.pesajes} semanas. Da igual si subes o bajas, y no tienen que ser seguidas`, ...cuenta(pesajes, m.pesajes, 'semanas') }
                        : { fecha: suelta[m.id] }));
  }
  // Las que trajo una sesión: las de ahora que sin esa sesión no estarían.
  function nuevasDe(perfil, sessionId) {
    const sin = Object.assign({}, perfil, { sessions: (perfil.sessions || []).filter(s => s.sessionId !== sessionId), workouts: (perfil.workouts || []).filter(w => w.sessionId !== sessionId) });
    const antes = new Set(medallas(sin).filter(m => m.fecha).map(m => m.id));
    return medallas(perfil).filter(m => m.fecha && !antes.has(m.id));
  }

  return { MUSCULOS, MEDALLAS, FAMILIAS, musculosDeLaSemana, medallas, nuevasDe };
});
