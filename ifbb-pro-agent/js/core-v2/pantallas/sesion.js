/* Núcleo del generador · núcleo v2 (B-039, paso 3.7). Pantalla de SESIÓN del núcleo nuevo: el modo sesión de `app.js` (que el corte borró)
 * rehecho sobre `core-v2/sesion.js` y `core-v2/dolor.js`: la sesión sale del plan guardado y se registra POR VARIANTE (el id de la variante es el
 * `exerciseId` de cada serie). Trae lo nuevo de la spec: elegir la variante de cada ejercicio (por defecto, la última usada), "hoy tengo X min",
 * back-off válido (A5), bandera de dolor por zona (A6, DEC-034) con propuesta de cambio y confirmación; lo que pasa entre sesiones está en `dolorDiario.js` (DEC-073).
 * DEC-058: una serie a la vez, con el peso y las repeticiones ya escritos; el descanso corre dentro de la pantalla; el detalle, el dolor, corregir y salir
 * están en hojas; y la sesión cierra según `core-v2/cierre.js`. El dibujo sale de `cumbre/escenas.js`.
 *
 * Privacidad (DEC-009): las banderas de dolor se guardan en `perfil.painFlags` (por zona), la misma clave que el export ya excluye. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../../knowledge.js'), require('../../engine.js'), require('../../sessionStore.js'), require('../registro.js'), require('../catalogo.js'), require('../sesion.js'), require('../dolor.js'), require('../progresion.js'), require('./comun.js'), require('./editor.js'), require('../descarga.js'), require('../cierre.js'), require('../../cumbre/escenas.js'), require('./guia.js'), require('./logros.js'), require('./tutorial.js'));
  else root.CORE_V2_SESION_PANTALLA = factory(root.KNOWLEDGE, root.ENGINE, root.SESSION_STORE, root.CORE_V2_REGISTRO, root.CORE_V2_CATALOGO, root.CORE_V2_SESION, root.CORE_V2_DOLOR, root.CORE_V2_PROGRESION, root.CORE_V2_COMUN, root.CORE_V2_EDITOR, root.CORE_V2_DESCARGA, root.CORE_V2_CIERRE, root.CUMBRE_ESCENAS, root.CORE_V2_GUIA, root.CORE_V2_LOGROS_PANTALLA, root.CORE_V2_TUTORIAL);
})(typeof self !== 'undefined' ? self : this, function (K, ENGINE, SS, REGISTRO, CATALOGO, SESION, DOLOR, PROGRESION, COMUN, EDITOR, DESCARGA, CIERRE, ESCENAS, GUIA, LOGROS, TUTORIAL) {
  'use strict';
  const { esc, icon, htmlSugerencia, queAnotar } = COMUN;
  const { setEditorHtml, wireSetEditor } = EDITOR;
  const fmtDate = iso => { const d = new Date(iso + 'T00:00:00'); return esc(isNaN(d) ? iso : d.toLocaleDateString('es', { day: 'numeric', month: 'short', year: 'numeric' })); };

  /* ---------- Copiado de app.js: descansos y barra cargada ---------- */
  function parseRestSeconds(label) {
    // Los descansos del núcleo nuevo pueden traer decimales con coma ("2,5 min"): el original de app.js los leía como 2.
    const m = String(label || '').match(/(\d+(?:[.,]\d+)?)/);
    const n = m ? parseFloat(m[1].replace(',', '.')) : 90;
    return Math.round(/min/.test(label || '') ? n * 60 : n);
  }
  function fmtTimer(s) { const m = Math.floor(s / 60), r = s % 60; return `${m}:${String(r).padStart(2, '0')}`; }

  /* ---------- Barra cargada (Fase 5): el reparto de discos lo comparte con la sugerencia de carga (DEC-054) ---------- */
  const { platesForWeight } = PROGRESION;
  function round2(v) { return Math.round(v * 100) / 100; }

  function svgBarbell(result, unit) {
    const canon = unit === 'lb' ? K.PLATES_LB : K.PLATES_KG;
    const colorFor = w => { const idx = canon.findIndex(p => Math.abs(p - w) < 1e-6); return K.PLATE_COLORS[idx === -1 ? canon.length - 1 : idx]; };
    const heightFor = w => Math.min(64, 24 + w * (unit === 'lb' ? 0.55 : 1.2));
    const widthFor = w => (unit === 'lb' ? w >= 35 : w >= 10) ? 11 : 7;
    let x = 96, i = 0; // arranca pegado al manguito, hacia afuera
    const rects = result.plates.map(w => {
      const h = heightFor(w), wd = widthFor(w);
      const delay = `style="animation-delay:${i * 40}ms"`;
      const svg = `<rect class="plate-rect plate-rect-l" ${delay} x="${x}" y="${(100 - h) / 2}" width="${wd}" height="${h}" rx="2" fill="${colorFor(w)}" stroke="#1a1d20" stroke-width="1"></rect><rect class="plate-rect plate-rect-r" ${delay} x="${292 - x - wd}" y="${(100 - h) / 2}" width="${wd}" height="${h}" rx="2" fill="${colorFor(w)}" stroke="#1a1d20" stroke-width="1"></rect>`;
      x += wd + 1.5; i++;
      return svg;
    }).join('');
    return `<svg class="platebar" viewBox="0 0 292 100" width="100%" height="64" role="img" aria-label="Carga de la barra">
      <rect x="0" y="46" width="292" height="8" rx="2" fill="var(--acero)"></rect>
      <rect x="86" y="30" width="10" height="40" rx="2" fill="var(--superficie-2)" stroke="var(--borde)"></rect>
      <rect x="196" y="30" width="10" height="40" rx="2" fill="var(--superficie-2)" stroke="var(--borde)"></rect>
      ${rects}
    </svg>`;
  }

  // La barra y los discos del perfil, con sus valores por defecto.
  function equipoDe(perfil) {
    const d = perfil.data, unidad = d.plateUnit || 'kg', lb = unidad === 'lb';
    return { unidad, barra: d.barWeight || (lb ? 45 : 20), discos: d.availablePlates && d.availablePlates.length ? d.availablePlates : lb ? K.PLATES_LB : K.PLATES_KG };
  }
  // El peso que sigue al tocar + o −. Con barra, de a un par del disco más chico, nunca menos que la barra vacía al subir; sin barra, de a medio kilo (o libra) hasta 20 y de a uno después.
  function siguienteAjuste(varianteId, peso, dir, equipo) {
    const barra = conBarra(varianteId), kg = peso === '' ? null : Number(peso);
    if (kg == null) return barra ? equipo.barra : dir > 0 ? 0.5 : 0;
    const paso = barra ? 2 * Math.min(...equipo.discos) : kg < 20 || (kg === 20 && dir < 0) ? 0.5 : 1;
    return Math.min(1000, Math.max(0, round2(kg + dir * paso)));
  }

  // La carga en discos se dibuja por VARIANTE (`variante.barra` del catálogo), no por patrón: un mismo patrón mezcla
  // barra, mancuernas y máquina (el press banca con barra y el press de pecho en máquina son el mismo patrón).
  const conBarra = varianteId => { const v = CATALOGO.variantePorId(varianteId); return !!(v && v.barra); };

  // Con "sube a X" (DEC-054) la barra muestra ese peso; si no, el de la última vez.
  function htmlPlateBarsForExercise(profile, ex, last, sugerencia) {
    if (!conBarra(ex.exerciseId)) return '';
    const hasTop = ex.sets.some(s => s.setType === 'top');
    const deLaUltima = (type, num) => last && last.sets.find(s => s.setType === type && s.setNumber === num);
    const sube = type => sugerencia && sugerencia.bloques.find(b => b.estado === 'sube' && (b.bloque === 'top') === (type === 'top'));
    const findLast = (type, num) => (sube(type) ? { weight: sube(type).peso } : deLaUltima(type, num));
    if (hasTop) {
      const topW = findLast('top', 1); const boW = findLast('backoff', 1);
      return `<div class="card platebar-card" id="platebar-top"><h3>Carga · Top set</h3>${htmlPlateBar(profile, ex.exerciseId, topW && topW.weight)}</div>` +
        (ex.sets.some(s => s.setType === 'backoff') ? `<div class="card platebar-card"><h3>Carga · Back-off</h3>${htmlPlateBar(profile, ex.exerciseId, boW && boW.weight)}</div>` : '');
    }
    const firstW = findLast('normal', 1);
    return `<div class="card platebar-card"><h3>Carga sugerida</h3>${htmlPlateBar(profile, ex.exerciseId, firstW && firstW.weight)}</div>`;
  }

  function htmlPlateBar(profile, varianteId, weight) {
    if (!conBarra(varianteId)) return '';
    if (!weight || weight <= 0) return `<div class="platebar-wrap"><p class="platebar-note">Registra tu primera sesión para ver la carga.</p></div>`;
    const { unidad: unit, barra: bar, discos: plates } = equipoDe(profile);
    const res = platesForWeight(weight, bar, plates);
    const exact = Math.abs(res.diff) < 0.01;
    return `<div class="platebar-wrap">
      ${svgBarbell(res, unit)}
      <div class="platebar-weight">${num(exact ? weight : res.achieved)} ${unit}${!exact ? ` <span class="muted platebar-diff">(objetivo ${num(weight)} ${unit}, −${num(Math.abs(res.diff))} ${unit})</span>` : ''}</div>
      <div class="platebar-note">barra ${num(bar)} ${unit} + ${res.plates.length ? res.plates.map(p => num(p)).join(' + ') + ' por lado' : 'sin discos'}</div>
    </div>`;
  }

  /* ---------- Preparar la sesión (puro) ---------- */

  const ZONAS_TITULO = { lumbar: 'Espalda baja', hombro: 'Hombro', rodilla: 'Rodilla' };
  const DOLOR_EN = { lumbar: 'la espalda baja', hombro: 'el hombro', rodilla: 'la rodilla' };
  const DOBLE_TOQUE_MS = 600; // dos toques seguidos en "Hecha" son uno: no registran la serie siguiente
  // Por qué se evita un ejercicio del plan: lesión (DEC-046) o porque el usuario lo excluyó (DEC-070).
  const seEvita = c => (c.motivo === 'preferencia' ? 'lo excluiste' : 'se evita por tu lesión');

  // La sesión lista para registrar, sin DOM. `perfil`: { data, planGuardado, workouts, painFlags }. `opciones`: { minutos, hoy, elecciones }.
  // Devuelve { planSesion, ejercicios, avisos, restricciones }:
  //  - `planSesion`: la sesión del plan guardado, o la de "hoy tengo X min" (el plan guardado no se toca);
  //  - `ejercicios`: en el formato de `sessionStore.newSession`, con el id de la VARIANTE (la última usada si sigue habilitada);
  //  - `restricciones`: por cada ejercicio de demanda alta en una zona con dolor marcado: sin top set (DEC-009) y con las variantes más
  //    suaves que se proponen (siempre con confirmación, nunca se cambia solo).
  function prepararSesion(perfil, indiceDia, opciones) {
    const o = opciones || {};
    // `o.sesion`: la sesión que ya está en curso (al cambiar de variante). No se rearma desde el plan guardado ni se vuelve a sustituir: cada
    // ejercicio conserva su lugar, y las claves de las series van por posición (DEC-046).
    const guardada = o.sesion ? o.sesion : o.minutos ? SESION.sesionConTiempo(perfil.data, indiceDia, o.minutos) : perfil.planGuardado.plan.sesiones[indiceDia];
    if (!guardada) throw new Error('Sesión inexistente: ' + indiceDia);
    const workouts = perfil.workouts || [], banderas = perfil.painFlags || {};
    const { planSesion: base, cambios } = o.sesion ? { planSesion: o.sesion, cambios: [] } : SESION.sustituirExcluidos(guardada, perfil.data, workouts); // DEC-046
    const elecciones = Object.assign({}, o.elecciones);
    base.ejercicios.forEach((e, i) => { if (!elecciones[i]) { const v = SESION.varianteInicial(base, i, perfil.data, workouts); if (v !== e.varianteId) elecciones[i] = v; } });
    // El dolor (A6) se evalúa sobre las variantes ELEGIDAS, no sobre las del plan.
    const elegidas = Object.assign({}, base, { ejercicios: base.ejercicios.map((e, i) => (elecciones[i] ? Object.assign({}, e, { varianteId: elecciones[i] }) : e)) });
    const restricciones = DOLOR.restriccionesPorDolor(elegidas, banderas, perfil.data);
    // Sin top set en lo que la zona marcada exige mucho (DEC-009).
    const sinTop = new Set(restricciones.map(r => r.indice));
    const planSesion = Object.assign({}, base, { ejercicios: base.ejercicios.map((e, i) => (sinTop.has(i) ? Object.assign({}, e, { topSet: null }) : e)) });
    const ejercicios = SESION.ejerciciosParaSesion(planSesion, elecciones).map((e, i) => {
      const r = restricciones.find(x => x.indice === i);
      return Object.assign(e, {
        reemplazaA: base.ejercicios[i].reemplazaA || null, reemplazaPor: base.ejercicios[i].reemplazaPor || null,
        muscleLabel: K.MUSCLE_LABELS[e.muscle] || 'Funcional', zonaDolor: r ? r.zona : null, // sin zona: se elige al registrar un dolor (no se supone una)
        restriccion: r ? { zona: r.zona, texto: r.texto, sustituciones: r.sustituciones } : null,
      });
    });
    const omitidos = cambios.filter(c => !c.a).map(c => ({ regla: c.motivo, texto: `"${c.de}" no se hace hoy: ${seEvita(c)} y no hay otra variante para cambiarlo.` }));
    const avisos = [].concat(omitidos, base.avisos || []);
    return { planSesion, sesionBase: base, ejercicios, avisos, restricciones, elecciones };
  }

  // DEC-054: la sugerencia de carga de cada ejercicio de un día del plan, con la variante con la que abriría la sesión. Va por la posición del ejercicio en
  // el plan guardado; null en el que hoy no se hace (se evita y no hay otra variante).
  function sugerenciasDelDia(perfil, indiceDia, hoy) {
    const guardada = perfil.planGuardado.plan.sesiones[indiceDia];
    const omitidos = new Set(SESION.sustituirExcluidos(guardada, perfil.data, perfil.workouts || []).cambios.filter(c => !c.aId).map(c => c.indice));
    const listos = prepararSesion(perfil, indiceDia, { hoy }).ejercicios.slice();
    return guardada.ejercicios.map((e, i) => {
      if (omitidos.has(i)) return null;
      const ej = listos.shift();
      return Object.assign(PROGRESION.sugerir(ej, perfil, null, hoy), { variante: ej.exerciseId === e.varianteId ? null : ej.name });
    });
  }

  /* DEC-046: una sesión en curso puede traer un ejercicio que hoy se evita por lesión. Sin series registradas en él, se cambia; si no hay
   * variante, queda sin series (no se quita: las claves de las series van por posición); con series registradas, solo se avisa.
   * Modifica `rec`. */
  function corregirSesionEnCurso(rec, perfil, hoy) {
    // Lo que la sesión tiene puesto en cada lugar (puede no ser la variante del plan). Manda la lista de ejercicios de la sesión.
    const puesta = Object.assign({}, rec.planSesion, { ejercicios: rec.exercises.map((ex, i) => Object.assign({}, rec.planSesion.ejercicios[i], { varianteId: ex.exerciseId, nombre: ex.name, patron: ex.pattern, series: ex.sets.length })) });
    const banderas = perfil.painFlags || {};
    SESION.sustituirExcluidos(puesta, perfil.data, perfil.workouts || []).cambios.forEach(c => {
      const i = c.indice, ex = rec.exercises[i];
      if (!ex.sets.length) return; // ya quedó sin series en una reanudación anterior
      if (rec.values[i].some(v => v.done)) { if (c.motivo === 'lesion') ex.avisoEvitado = `"${ex.name}" ahora se evita por tu lesión. Ya registraste series: te recomendamos no hacer más.`; return; }
      const fijar = e => [rec.planSesion, rec.sesionBase].forEach(x => { if (x) x.ejercicios[i] = e; });
      if (rec.elecciones) delete rec.elecciones[i];
      if (!c.aId) {
        ex.avisoEvitado = `"${ex.name}" no se hace hoy: ${seEvita(c)} y no hay otra variante para cambiarlo.`; ex.sets = []; rec.values[i] = [];
        fijar(Object.assign({}, puesta.ejercicios[i], { topSet: null, omitido: true }));
        return;
      }
      const v = CATALOGO.variantePorId(c.aId);
      const elegido = Object.assign({}, puesta.ejercicios[i], { varianteId: v.id, nombre: v.nombre, tipo: v.tipo, grupo: CATALOGO.grupoDe(v.id), topSet: null, reemplazaA: c.de, reemplazaPor: c.motivo });
      fijar(elegido);
      const r = DOLOR.restriccionesPorDolor(rec.planSesion, banderas, perfil.data).find(x => x.indice === i);
      const armado = SESION.ejerciciosParaSesion({ ejercicios: [elegido] })[0];
      rec.exercises[i] = Object.assign(armado, {
        reemplazaA: c.de, reemplazaPor: c.motivo, muscleLabel: K.MUSCLE_LABELS[armado.muscle] || 'Funcional', zonaDolor: r ? r.zona : null,
        restriccion: r ? { zona: r.zona, texto: r.texto, sustituciones: r.sustituciones } : null,
      });
      rec.values[i] = armado.sets.map(() => ({ weight: '', reps: '', done: false, pain: '', doneAt: null }));
    });
  }

  /* DEC-058: al marcar una zona en plena sesión, la regla de DEC-034 vale desde ya. Los ejercicios que más la cargan y no tienen series registradas quedan sin
   * top set y con sus variantes más suaves a la vista; los que ya empezaron conservan sus series y solo dejan de subir. Nunca se cambia un ejercicio solo. Modifica `sm`. */
  function aplicarZonaMarcada(sm, perfil) {
    const banderas = perfil.painFlags || {};
    const puesta = Object.assign({}, sm.planSesion, { ejercicios: sm.exercises.map((ex, i) => Object.assign({}, sm.planSesion.ejercicios[i], { varianteId: ex.exerciseId, nombre: ex.name, patron: ex.pattern, series: ex.sets.length })) });
    DOLOR.restriccionesPorDolor(puesta, banderas, perfil.data).forEach(r => {
      const i = r.indice, ex = sm.exercises[i];
      if (!ex.sets.length) return;
      ex.restriccion = { zona: r.zona, texto: r.texto, sustituciones: r.sustituciones }; ex.zonaDolor = r.zona;
      if (sm.values[i].some(v => v.done) || !ex.sets.some(s => s.setType === 'top')) return;
      sm.planSesion = Object.assign({}, sm.planSesion, { ejercicios: sm.planSesion.ejercicios.map((e, j) => (j === i ? Object.assign({}, e, { topSet: null }) : e)) });
      ex.sets = SESION.ejerciciosParaSesion({ ejercicios: [Object.assign({}, puesta.ejercicios[i], { topSet: null })] })[0].sets;
      const dolor = sm.values[i].find(v => v.pain !== '' && v.pain != null);
      sm.values[i] = ex.sets.map((_, j) => ({ weight: '', reps: '', done: false, pain: j === 0 && dolor ? dolor.pain : '', doneAt: null }));
    });
  }

  // A5: al registrar un back-off, si no pesa menos que el top set ya registrado del mismo ejercicio, se guarda como serie de trabajo.
  function tipoDeSerie(ex, valores, setIdx, peso) {
    const st = ex.sets[setIdx];
    if (st.setType !== 'backoff') return { tipo: st.setType, aviso: null };
    const topIdx = ex.sets.findIndex((s, i) => s.setType === 'top' && valores[i].done);
    if (topIdx < 0) return { tipo: 'backoff', aviso: null };
    const r = DOLOR.corregirBackoffs([{ setType: 'top', weight: parseFloat(valores[topIdx].weight) || 0 }, { setType: 'backoff', weight: peso, setNumber: st.setNumber }]);
    return r.avisos.length ? { tipo: 'normal', aviso: r.avisos[0].texto } : { tipo: 'backoff', aviso: null };
  }

  /* ---------- Lo que queda escrito en la serie que toca (DEC-058) ---------- */
  const num = v => String(round2(Number(v) || 0)).replace('.', ',');
  const lee = t => { const v = parseFloat(String(t).replace(',', '.')); return isFinite(v) ? Math.max(0, v) : null; };
  const rangoDe = st => (String(st.repsLabel).match(/\d+/g) || [0]).map(Number);
  const conDolorHoy = (sm, i) => CIERRE.conDolor(sm, i);
  // La sugerencia de carga de un ejercicio de la sesión (DEC-054). `PROGRESION` solo ve el dolor de las series guardadas: el que se anota antes de hacer la serie, o una zona
  // marcada, también quita la subida.
  function sugerenciaDe(sm, i, perfil, hoy) {
    const s = PROGRESION.sugerir(sm.exercises[i], perfil, sm.sessionId, hoy);
    if (!conDolorHoy(sm, i) || !s.bloques.some(b => b.estado === 'sube')) return s;
    const ultima = SESION.ultimaVez(perfil.workouts || [], sm.exercises[i].exerciseId, sm.sessionId), unit = perfil.data.plateUnit || 'kg';
    const bloques = s.bloques.map(b => {
      if (b.estado !== 'sube') return b;
      const l = delBloque(ultima, { setType: b.bloque === 'top' ? 'top' : 'normal' }), peso = l.length ? l[l.length - 1].weight : null;
      return { bloque: b.bloque, estado: 'repite', peso, titulo: peso ? `Repite ${num(peso)} ${unit}` : 'Repite', texto: 'Hoy anotaste dolor en este ejercicio.' };
    });
    return { estado: 'repite', bloques };
  }
  const bloqueDe = (sugerencia, st) => sugerencia.bloques.find(b => (b.bloque === 'top') === (st.setType === 'top')) || sugerencia.bloques[0];
  const delBloque = (ultima, st) => (ultima ? ultima.sets.filter(x => (x.setType === 'top') === (st.setType === 'top')) : []);

  // El peso y las repeticiones con los que se abre la serie `k` del ejercicio `i`: los de la serie anterior de hoy; si es la primera, lo que dice la sugerencia de
  // carga (DEC-054). Con dolor, nunca más que la última vez. Sin datos, el peso queda vacío: la app no inventa uno. Devuelve { weight, reps } como texto.
  function prellenar(sm, i, k, perfil, hoy) {
    const ex = sm.exercises[i], st = ex.sets[k], r = rangoDe(st), tope = r[r.length - 1];
    const antes = delBloque(SESION.ultimaVez(perfil.workouts || [], ex.exerciseId, sm.sessionId), st);
    const ultimo = antes.length ? antes[antes.length - 1].weight : null, dolor = conDolorHoy(sm, i);
    const previas = sm.values[i].slice(0, k).filter((v, j) => v.done && (ex.sets[j].setType === 'top') === (st.setType === 'top'));
    if (previas.length) {
      const p = previas[previas.length - 1], peso = Number(p.weight) || 0;
      return { weight: String(dolor && ultimo != null ? Math.min(peso, ultimo) : peso), reps: String(p.reps) };
    }
    const b = bloqueDe(sugerenciaDe(sm, i, perfil, hoy), st), sube = b.estado === 'sube' && !dolor;
    const peso = dolor ? ultimo : b.peso != null ? b.peso : ultimo;
    // Al subir de peso, el objetivo baja las repeticiones de más que pidió la regla (DEC-048).
    const reps = antes.length ? (sube ? Math.max(r[0], antes[0].reps - REGISTRO.valor('PROGRESION_REPETICIONES_EXTRA')) : antes[0].reps) : Math.round((r[0] + tope) / 2);
    return { weight: peso == null || (!(peso > 0) && !esPesoCorporal(ex.exerciseId)) ? '' : String(peso), reps: String(Math.max(1, Math.min(reps, tope))) };
  }
  const esPesoCorporal = id => { const v = CATALOGO.variantePorId(id); return !!(v && v.pesoCorporal); };
  /* DEC-074: ¿el peso parece mal anotado? Devuelve la pregunta, o null. Solo pregunta: nunca corrige ni bloquea. Los dos números son criterio de interfaz, sin respaldo
   * científico: 1,5 veces deja pasar cualquier subida normal (el tope es 10 %, DEC-048) y ataja lo doble, la mitad y kilos por libras; la diferencia mínima evita
   * preguntar por un paso de mancuerna liviana. Con dolor hoy no pregunta por bajar: bajar es lo que se pide. */
  const SALTO_RARO = 1.5, DIFERENCIA_MINIMA = { kg: 2.5, lb: 5 };
  function pesoRaro(sm, i, k, peso, perfil) {
    const ex = sm.exercises[i], v = CATALOGO.variantePorId(ex.exerciseId), st = ex.sets[k], eq = equipoDe(perfil), u = eq.unidad;
    if (!(peso > 0) || v.pesoCorporal) return null;
    const mismo = (_, j) => (ex.sets[j].setType === 'top') === (st.setType === 'top');
    const hoy = sm.values[i].filter((x, j) => x.done && Number(x.weight) > 0 && mismo(x, j)), previas = delBloque(SESION.ultimaVez(perfil.workouts || [], ex.exerciseId, sm.sessionId), st).filter(x => x.weight > 0);
    const antes = hoy.length ? Number(hoy[hoy.length - 1].weight) : previas.length ? previas[previas.length - 1].weight : null;
    if (hoy.concat(previas).some(x => Number(x.weight) === peso)) return null; // ya lo usó, hoy o la última vez: no se le vuelve a preguntar
    const anota = `Aquí anotas ${queAnotar(v)}.`;
    if (v.anota === 'barra' && v.patron !== 'curl_biceps' && peso < eq.barra) return `Pusiste ${num(peso)} ${u} y tu barra sola pesa ${num(eq.barra)} ${u}. ${anota}`;
    if (antes == null || Math.abs(peso - antes) < DIFERENCIA_MINIMA[u]) return null;
    const sube = peso >= antes * SALTO_RARO, baja = peso * SALTO_RARO <= antes && !conDolorHoy(sm, i);
    return sube || baja ? `Pusiste ${num(peso)} ${u} y la vez anterior fueron ${num(antes)} ${u}. ${anota}` : null;
  }
  // La primera serie sin registrar de un ejercicio, o -1.
  const pendienteDe = (sm, i) => sm.values[i].findIndex(v => !v.done);
  // Deja escrita la serie que toca: cada número, solo si el usuario no lo cambió.
  function preparar(sm, perfil, hoy) {
    const k = pendienteDe(sm, sm.exIndex);
    if (k < 0) return;
    const v = sm.values[sm.exIndex][k];
    const p = prellenar(sm, sm.exIndex, k, perfil, hoy);
    if (!v.pesoPropio) v.weight = p.weight;
    if (!v.repsPropias) v.reps = p.reps;
  }

  /* ---------- HTML ---------- */
  const SET_ETIQUETA = (ex, k) => { const st = ex.sets[k]; return st.setType === 'top' ? 'Top set' : st.setType === 'backoff' ? `Back-off ${st.setNumber}` : `Serie ${k + 1}`; };
  const SET_HECHA = (ex, k) => `${SET_ETIQUETA(ex, k)} ${ex.sets[k].setType === 'normal' ? 'hecha' : 'hecho'}`;
  const evidencia = `<span class="ver">${icon('lupa')}Evidencia por verificar</span>`;
  const porVerificar = id => CATALOGO.evidenciaPorVerificar(id);
  const plural = (n, uno, varios) => (n === 1 ? uno : varios);

  // Las series del ejercicio, en fila: las hechas se tocan para corregirlas; la que toca va marcada.
  function htmlSeries(sm, i) {
    const ex = sm.exercises[i], toca = pendienteDe(sm, i);
    return `<div class="pasos">${ex.sets.map((st, k) => {
      const v = sm.values[i][k];
      if (v.done) return `<button class="sm-set done" data-set="${k}" data-sm-edit="${k}" aria-label="Corregir ${esc(SET_ETIQUETA(ex, k).toLowerCase())}"><b>${esc(num(v.weight))}×${esc(v.reps)}</b><span>Hecha</span></button>`;
      return `<div class="sm-set${k === toca ? ' ya' : ''}" data-set="${k}" data-tipo="${esc(st.setType)}"><b>${st.setType === 'normal' ? k + 1 : st.setType === 'top' ? 'Top set' : 'Back-off'}</b><span>${esc(st.repsLabel)}</span></div>`;
    }).join('')}</div>`;
  }

  // Avisos del ejercicio en un solo bloque. La indicación técnica, la lesión, el dolor marcado y los de peligro se ven completos; los demás, a un toque.
  function htmlAvisosEjercicio(sm, i, perfil) {
    const ex = sm.exercises[i], e4 = ' <span class="ev-tag">E4 · heurística</span>';
    const tecnica = SESION.indicacionTecnica(ex.exerciseId, perfil.data); // DEC-047: sale de la variante puesta, también si entró como sustituta
    const peligro = [], avisos = [];
    if (ex.avisoEvitado) peligro.push(esc(ex.avisoEvitado));
    // La restricción por dolor se lee completa, con sus variantes a un toque, hasta que empieza el ejercicio.
    const libre = !sm.values[i].some(v => v.done), restriccion = ex.restriccion ? `${esc(ex.restriccion.texto)}${e4} Sin top set ni subida de carga mientras siga marcado.` : '';
    if (restriccion && libre) peligro.push(`${restriccion}${ex.restriccion.sustituciones.length ? ' <button class="liso" data-sm-ver-variantes>Ver las más suaves</button>' : ''}`);
    else if (restriccion) avisos.push(restriccion);
    if (ex.reemplazaA) avisos.push(`Cambiamos "${esc(ex.reemplazaA)}" por este ejercicio ${ex.reemplazaPor === 'preferencia' ? 'porque lo excluiste' : 'por tu lesión'}. Tu plan guardado no cambió.`);
    (sm.avisos || []).forEach(a => avisos.push(esc(a.texto)));
    return `${tecnica ? `<p class="sm-aviso sm-tecnica">${icon('mano')}<span>${esc(tecnica)}${e4}</span></p>` : ''}${peligro.map(t => `<p class="sm-aviso sm-aviso-peligro">${icon('alerta')}<span>${t}</span></p>`).join('')}${avisos.length ? `<details class="sm-avisos"${sm.avisosAbiertos ? ' open' : ''}><summary>${icon('alerta')}<span class="sm-aviso-corto">${avisos[0]}</span><b>${avisos.length === 1 ? 'Ver' : `Ver ${avisos.length}`}</b></summary>${avisos.map(t => `<p>${t}</p>`).join('')}</details>` : ''}`;
  }

  // La franja: una sola frase sobre el peso. El porqué completo está a un toque.
  function htmlFranja(sm, i, k, sugerencia, ultima, unit) {
    const ex = sm.exercises[i], st = ex.sets[k], b = bloqueDe(sugerencia, st), antes = delBloque(ultima, st), ult = antes.length ? antes[antes.length - 1].weight : 0;
    const caja = (clase, ico, grande, chico) => `<button class="franja ${clase}" id="sm-detalle" data-sugerencia="${esc(sugerencia.estado)}">${icon(ico)}<span><b class="g">${esc(grande)}</b><small>${esc(chico)}</small></span>${icon('chevron')}</button>`;
    if (conDolorHoy(sm, i)) return caja('cuida', 'mano', ult > 0 ? `Quédate en ${num(ult)} ${unit}` : 'Hoy no subas', ex.restriccion ? `Marcaste dolor en ${DOLOR_EN[ex.restriccion.zona]}. No subas mientras siga.` : 'Hoy anotaste dolor en este ejercicio.');
    if (b.estado === 'sube') return caja('sube', 'arrow-up', b.titulo, sm.values[i].some((v, j) => v.done && ex.sets[j].setType === st.setType) ? 'Ya lo hiciste una vez. Otra igual.' : 'Con buena técnica y sin llegar al fallo.');
    if (b.estado === 'sin_datos') return caja('', 'sin-datos', 'Sin datos todavía', 'Elige un peso con el que te sobren repeticiones.');
    return caja('', 'repite', b.titulo, 'Toca para ver por qué y cuándo subes.');
  }

  // Lo que se lee debajo de cada cifra: contra la última vez y, con barra, los discos por lado.
  function textosMando(tipo, sm, i, k, perfil, ultima) {
    const ex = sm.exercises[i], st = ex.sets[k], v = sm.values[i][k], antes = delBloque(ultima, st), unit = perfil.data.plateUnit || 'kg';
    if (tipo === 'reps') return { a: `Meta ${st.repsLabel}`, b: antes.length ? `Antes ${antes[0].reps}` : '', mas: false };
    const kg = v.weight === '' ? null : Number(v.weight), max = antes.length ? Math.max(...antes.map(x => x.weight)) : null;
    const a = kg == null ? 'Toca + o escribe' : !kg && esPesoCorporal(ex.exerciseId) ? 'Tu propio peso' : max == null ? '' : kg > max ? `+${num(kg - max)} que antes` : kg < max ? `${num(max - kg)} menos que antes` : 'Igual que antes';
    if (!conBarra(ex.exerciseId)) return { a, b: '', mas: max != null && kg > max };
    const eq = equipoDe(perfil), r = kg == null ? null : platesForWeight(kg, eq.barra, eq.discos);
    const b = !r ? `La barra pesa ${num(eq.barra)}` : kg < eq.barra ? 'Menos que la barra' : Math.abs(r.diff) > 0.01 ? `Con tus discos: ${num(r.achieved)} ${unit}` : r.plates.length ? `${r.plates.map(num).join(' + ')} por lado` : 'Solo la barra';
    return { a, b, mas: max != null && kg > max };
  }
  const ancho = t => { const s = t === '' ? '0' : num(t); return `${(s.replace(',', '').length * 0.98 + (s.includes(',') ? 0.45 : 0) + 0.15).toFixed(2)}ch`; };
  function htmlMando(tipo, sm, i, k, perfil, ultima) {
    const v = sm.values[i][k], kg = tipo === 'peso', valor = kg ? v.weight : v.reps, unit = kg ? perfil.data.plateUnit || 'kg' : 'reps', t = textosMando(tipo, sm, i, k, perfil, ultima);
    return `<div class="mando" data-mando="${tipo}"><label class="v"><input type="text" ${kg ? `inputmode="decimal" data-sm-weight="${k}"` : `inputmode="numeric" data-sm-reps="${k}"`} autocomplete="off" placeholder="0" value="${valor === '' ? '' : esc(num(valor))}" style="--w:${ancho(valor)}" aria-label="${kg ? `Peso (${esc(unit)})` : 'Repeticiones'}">${esc(unit)}</label>
      <p class="a${t.mas ? ' mas' : ''}">${esc(t.a)}</p><p class="b">${esc(t.b)}</p>
      <div class="bt"><button data-sm-paso="${tipo},-1" aria-label="Menos ${kg ? 'peso' : 'repeticiones'}">${icon('menos')}</button><button data-sm-paso="${tipo},1" aria-label="Más ${kg ? 'peso' : 'repeticiones'}">${icon('mas')}</button></div></div>`;
  }

  // Un ejercicio de la sesión: su nombre, sus series, la escena, la franja y los dos mandos. `k` es la serie que toca; sin ninguna, solo se puede corregir o seguir.
  function htmlEjercicioSesion(sm, perfil, ultima, hoy) {
    const i = sm.exIndex, ex = sm.exercises[i], k = pendienteDe(sm, i), descanso = sm.rest;
    const cabeza = `<div class="cab">${descanso && descanso.nuevo ? '<p class="sigue">Sigue</p>' : ''}<div class="cab-tit"><h2 class="sm-exname">${esc(ex.name)}</h2>${GUIA.boton(ex.exerciseId)}<button class="vg" id="sm-mas" aria-label="Detalle del ejercicio y cambiar a otro">${icon('lista')}Detalle</button></div>
      <div class="sm-exmeta">${ex.sets.length && porVerificar(ex.exerciseId) ? evidencia : ''}<span>${esc(ex.muscleLabel || '')}</span>${k >= 0 && ex.sets[k].setType === 'top' ? '<span>La serie más pesada del día</span>' : k >= 0 && ex.sets[k].setType === 'backoff' ? '<span>Menos peso que el top set</span>' : ''}</div>
      ${ex.sets.length ? htmlSeries(sm, i) : ''}</div>${htmlAvisosEjercicio(sm, i, perfil)}`;
    // DEC-046: un ejercicio omitido conserva su lugar, sin nada para registrar.
    if (!ex.sets.length) return cabeza;
    const u = descanso && descanso.serie, hecha = u && sm.values[u[0]] && sm.values[u[0]][u[1]];
    const escena = `<div class="escena">${hecha && hecha.done ? `<button class="chip" data-sm-corregir="${u[0]},${u[1]}">${icon('check')}${esc(num(hecha.weight))} × ${esc(hecha.reps)} <u>Corregir</u></button>` : ''}${descanso && descanso.frase ? `<p class="globo">${esc(descanso.frase)}</p>` : ''}</div>`;
    const reloj = descanso ? `<div class="franja desc" id="sm-timer"><b class="cifra" id="sm-timer-num" role="timer" aria-label="Descanso">${fmtTimer(descanso.quedan || 0)}</b><button class="seg" id="sm-timer-plus30">+30 s</button><button class="seg" id="sm-timer-skip">Saltar</button></div>` : '';
    if (k < 0) return `${cabeza}${escena}${reloj || '<div class="franja"><span></span><span><b class="g">Ejercicio completo</b><small>Toca una serie si quieres corregirla.</small></span></div>'}`;
    return `${cabeza}${escena}${reloj || htmlFranja(sm, i, k, sugerenciaDe(sm, i, perfil, hoy), ultima, perfil.data.plateUnit || 'kg')}
      <div class="mandos"><p class="anota">${icon('barbell')}<span><b>Peso:</b> ${esc(queAnotar(CATALOGO.variantePorId(ex.exerciseId)))}</span></p>${htmlMando('peso', sm, i, k, perfil, ultima)}${htmlMando('reps', sm, i, k, perfil, ultima)}</div>`;
  }

  // Selector de variante de un ejercicio: las del mismo patrón, habilitadas y que no estén ya en la sesión.
  function htmlVariantes(opciones, hechas, actual) {
    if (hechas) return '<p class="help">Ya registraste series: hoy no se puede cambiar la variante.</p>';
    if (opciones.length < 2) return '';
    return `<div class="sm-variantes"><p class="fuerte">Cambiar la variante</p>${opciones.map(o => `<button class="seg" data-sm-variante="${esc(o.varianteId)}" aria-pressed="${o.varianteId === actual}"><span>${esc(o.nombre)}${porVerificar(o.varianteId) ? `<br>${evidencia}` : ''}</span><small>${o.varianteId === actual ? 'En uso' : o.ultimaUsada ? 'La última vez' : o.planificada ? 'La del plan' : ''}</small></button>`).join('')}</div>`;
  }

  /* ---------- Hojas: lo que no se necesita en cada serie está a un toque ---------- */
  const hoja = (titulo, cuerpo) => `<div class="velo" data-sm-velo><div class="hoja" role="dialog" aria-modal="true" aria-label="${esc(titulo)}"><div class="hoja-tit"><h3>${esc(titulo)}</h3><button data-sm-cerrar-hoja aria-label="Cerrar">${icon('close')}</button></div>${cuerpo}</div></div>`;

  function htmlHojaDetalle(sm, perfil, opciones, ultima, hoy) {
    const i = sm.exIndex, ex = sm.exercises[i], unit = perfil.data.plateUnit || 'kg', hechas = sm.values[i].some(v => v.done);
    const sugerencia = sugerenciaDe(sm, i, perfil, hoy);
    return hoja(ex.name, `${htmlSugerencia(sugerencia)}
      ${porVerificar(ex.exerciseId) ? `<div>${evidencia}<p class="help">Falta una fuente revisada que confirme cuánto trabaja este músculo.</p></div>` : ''}
      ${ex.cambiadaDe ? `<p class="help">Elegiste esta variante en lugar de "${esc(ex.cambiadaDe)}".</p>` : ''}
      ${ultima ? `<p class="sm-last"><b>Última vez</b> (${fmtDate(ultima.date)}): ${ultima.sets.map(s => `<span class="v">${s.setType === 'top' ? 'top set ' : ''}${esc(num(s.weight))} ${esc(unit)} × ${esc(s.reps)}</span>`).join(' · ')}</p>` : '<p class="sm-last">Primera vez que registras esta variante.</p>'}
      ${htmlPlateBarsForExercise(perfil, { exerciseId: ex.exerciseId, sets: ex.sets }, ultima, sugerencia)}
      ${ex.restriccion && ex.restriccion.sustituciones.length && !hechas ? `<div class="sm-variantes"><p class="fuerte">Variantes más suaves para ${esc(DOLOR_EN[ex.restriccion.zona])}</p>${ex.restriccion.sustituciones.map(s => `<button class="seg" data-sm-variante="${esc(s.varianteId)}">${esc(s.nombre)}</button>`).join('')}</div>` : ''}
      ${htmlVariantes(opciones, hechas, ex.exerciseId)}
      <div class="sm-variantes"><p class="fuerte">¿Máquina ocupada? Ve a otro ejercicio</p>${sm.exercises.map((e, j) => { const h = sm.values[j].filter(v => v.done).length; return `<button class="seg" data-sm-ir="${j}"${j === i ? ' aria-pressed="true"' : ''}><span>${esc(e.name)}</span><small>${!e.sets.length ? 'Hoy no' : h === e.sets.length ? 'Hecho' : `${h} de ${e.sets.length}`}</small></button>`; }).join('')}</div>
      <p class="help">Con la pantalla bloqueada, el aviso del descanso puede no sonar ni vibrar. Al desbloquear verás el tiempo correcto.</p>${sm.rest ? '' : '<button class="liso" data-sm-tutorial>Ver tutorial</button>'}`);
  }
  // `serie`: a qué ejercicio y serie se le anota. `quitar`: si se puede deshacer lo último que anotó.
  function htmlHojaDolor(zona, serie, quitar) {
    return hoja('¿Dónde te duele?', `<p class="help">${esc(serie)}</p>${LOGROS.htmlDondeDuele()}<div class="zonas">${DOLOR.ZONAS.map(z => `<button data-sm-zona="${z}" aria-pressed="${zona === z}">${esc(ZONAS_TITULO[z])}</button>`).join('')}</div>
      <p class="fuerte">${zona ? '¿Cuánto, de 0 a 10?' : 'Elige la zona y después el número, de 0 a 10.'}</p>
      <div class="nivel">${Array.from({ length: 11 }, (_, n) => `<button data-sm-dolor="${n}"${n > REGISTRO.valor('UMBRAL_DOLOR_BANDERA') ? ' class="alto"' : ''}${zona ? '' : ' disabled'}>${n}</button>`).join('')}</div>
      <p class="help">Si pasa de ${REGISTRO.valor('UMBRAL_DOLOR_BANDERA')} o sube de una semana a otra, marco la zona: los ejercicios que más la cargan quedan sin top set ni subidas de peso hasta que otra sesión salga bien y a la mañana siguiente estés como antes. Si sientes dolor en el pecho, falta de aire o mareo, para y busca atención médica.</p>${quitar ? '<button class="liso" data-sm-quitar-dolor>Me equivoqué: quitar lo último que anoté</button>' : ''}`);
  }
  function htmlHojaCuida(sm, zona, motivo) {
    const ex = sm.exercises[sm.exIndex], r = ex.restriccion, libre = !sm.values[sm.exIndex].some(v => v.done), otras = r && libre ? r.sustituciones : [];
    return hoja(`Marqué dolor en ${DOLOR_EN[zona]}`, `${motivo === 'semana' ? '<p>Hoy duele más que la semana anterior.</p>' : ''}<p>${r ? esc(r.texto) : `${esc(ex.name)} no le exige mucho a esa zona. Usa el mismo peso de la última vez, sin subir.`}</p>
      <p>${esc(DOLOR.consejo(zona))}</p>
      <div class="sm-variantes">${otras.map(s => `<button class="gran med" data-sm-variante="${esc(s.varianteId)}">Cambiar a ${esc(s.nombre)}</button>`).join('')}
      <button class="${otras.length ? 'seg' : 'gran med'}" data-sm-cerrar-hoja>${otras.length ? 'Seguir con este, sin subir de peso' : 'Entendido'}</button>
      <button class="liso" data-sm-parar>Parar por hoy</button><button class="liso" data-sm-quitar-dolor>Me equivoqué: quitar lo que anoté</button></div>`);
  }
  function htmlHojaEditar(sm, e, unit) {
    const ex = sm.exercises[e.ex], v = sm.values[e.ex][e.set];
    return hoja(`Corregir ${SET_ETIQUETA(ex, e.set).toLowerCase()}`, `<p class="help">${esc(ex.name)}</p>${setEditorHtml('sm', `${e.ex}:${e.set}`, v.weight, v.reps, unit, queAnotar(CATALOGO.variantePorId(ex.exerciseId)))}`);
  }
  // DEC-042: una sesión terminada no se reabre. Esta hoja es la confirmación: dice cuántas series faltan antes de terminar.
  function htmlHojaSalir(sm, enDescarga) {
    const c = CIERRE.evaluar(sm, { enDescarga });
    return hoja('¿Paras aquí?', `<div class="sm-variantes"><button class="gran med" id="sm-pausa">Pausar y seguir después</button>${c.hechas ? `<button class="seg centro" id="sm-finish">${c.hechas < c.total ? 'Terminar aquí' : 'Terminar y guardar'}</button>` : ''}</div>
      <p class="help">${c.hechas ? `${c.tipo === 'cima' ? '' : c.dolor ? 'Hoy anotaste dolor: parar es una buena decisión. ' : `Te ${plural(c.faltan, 'falta 1 serie', `faltan ${c.faltan} series`)} para la cima. `}Lo que hiciste se guarda, pero una sesión terminada no se puede reabrir.` : 'Todavía no registraste ninguna serie: no hay nada que guardar.'}${!c.hechas && sm.huboDolor ? ' El dolor que anotaste sí queda guardado.' : ''}</p>
      <button class="liso" id="sm-descartar">${c.hechas ? 'Descartar la sesión' : 'Salir sin guardar'}</button>`);
  }

  /* ---------- El cierre ---------- */
  const CASI = 0.8; // desde qué parte de las series el título dice "Casi llegas a la cima". Es solo el texto: no cambia ninguna regla.
  const TITULOS = { cima: '¡Cima!', dolor: 'Paraste a tiempo', casi: 'Casi llegas a la cima', campamento: 'Hoy acampas aquí' };
  // `cierre`: lo que devuelve CIERRE.evaluar. `sem`: la semana ya con esta sesión (CIERRE.semana).
  function htmlResumen(sm, perfil, ahora, cierre, sem, enDescarga) {
    const unit = perfil.data.plateUnit || 'kg', c = cierre, minutos = Math.max(1, Math.round((ahora - sm.startedAt) / 60000)), cima = c.tipo === 'cima';
    const tops = [];
    sm.exercises.forEach((e, i) => e.sets.forEach((st, j) => {
      const v = sm.values[i][j];
      if (st.setType === 'top' && v.done) { const u = SESION.ultimaVez((perfil.workouts || []).filter(w => w.setType === 'top'), e.exerciseId, sm.sessionId); tops.push({ name: e.name, weight: v.weight, reps: v.reps, prior: u && u.sets[0] ? u.sets[0].weight : null }); }
    }));
    const fila = t => {
      let cmp = '';
      if (t.prior != null) { const d = round2(t.weight - t.prior), dir = d > 0 ? 'up' : d < 0 ? 'down' : 'flat'; cmp = `<span class="topset-cmp cmp-${dir}">${icon(dir === 'up' ? 'arrow-up' : dir === 'down' ? 'arrow-down' : 'arrow-flat')} ${d === 0 ? 'igual' : (d > 0 ? '+' : '') + num(d) + ' ' + esc(unit)}</span>`; }
      return `<li><span>${esc(t.name)}</span><b class="cifra">${esc(num(t.weight))} ${esc(unit)} × ${esc(t.reps)}</b>${cmp}</li>`;
    };
    const subidas = Object.keys(sm.subidas || {}).filter(i => sm.exercises[i] && !CIERRE.conDolor(sm, i)).map(i => ({ nombre: sm.exercises[i].name, de: sm.subidas[i][0], a: sm.subidas[i][1] }));
    const tramos = sm.exercises.map(e => e.sets.length).filter(Boolean), H = cima ? 360 : 330;
    const cabeza = ESCENAS.cielo({
      alto: H, semana: sem.numero, dia: sm.dayIndex, tramos, hechas: cima ? c.total : Math.min(c.hechas, Math.max(0, c.total - 1)), escala: 0.62, cimaY: cima ? 196 : 120, sinBandera: cima, desvio: cima ? -20 : 0,
      comp: cima ? { mov: 'bandera', cara: c.dolor ? 'orgullo' : 'fiesta', asa: 1 } : { mov: c.dolor ? 'cuida' : 'sentado', cara: c.dolor ? 'cuida' : 'seco', asa: c.parte },
      tres: { lugar: 'cerca', cima, libre: cima ? 112 : 124 },
      alt: cima ? 'Tu compañero en la cima' : `Tu compañero acampa a ${c.hechas} de ${c.total} series`, antes: c.fiesta ? ESCENAS.rayosDeCima() : '',
      texto: `<h2 class="tit${cima ? ' tit-cima' : ''}">${TITULOS[c.tipo === 'campamento' && c.parte >= CASI ? 'casi' : c.tipo]}</h2><p class="fuerte">${esc(sm.dayName)}${sm.short ? ' · rutina corta' : ''}</p>`,
    });
    const grande = cima ? `${sem.cimas} de ${sem.dias.length} cimas<br>esta semana` : c.dolor ? `Hiciste ${c.hechas} de<br>${c.total} series` : `Te ${plural(c.faltan, 'faltó 1 serie', `faltaron ${c.faltan} series`)}<br>para la cima`;
    const cuenta = `${c.hechas} de ${c.total} series en ${minutos} min.`;
    const chico = cima
      ? `${cuenta}${c.hechas < c.total ? (enDescarga ? ' En descarga, con la mitad basta.' : ' Lo que carga una zona con dolor no cuenta como pendiente.') : ''}`
      : `${c.dolor ? `Fueron ${minutos} min y ya ${plural(c.hechas, 'quedó guardada', 'quedaron guardadas')}.` : `${cuenta} Ya ${plural(c.hechas, 'quedó guardada', 'quedaron guardadas')}.`} Esta semana llevas ${sem.entrenos} ${plural(sem.entrenos, 'entrenamiento', 'entrenamientos')}, ${sem.cimas} con cima.`;
    return `<div class="session-mode sm-fin" data-cierre="${esc(c.tipo)}"><div class="session-mode-body">${cabeza}
      <div class="fin-cuenta"><div><p class="cifra">${grande}</p>${ESCENAS.puntas(sem.dias, '#fff8ee', c.parte)}</div><p class="help">${chico}</p></div>
      ${c.dolor ? '' : LOGROS.premiosDe(perfil, sm.sessionId)}
      ${subidas.length ? `<div class="card"><h3>Hoy subiste de peso</h3><ul class="fin-lista">${subidas.map(u => `<li><span>${esc(u.nombre)}</span><b class="cifra">${esc(num(u.de))} → ${esc(num(u.a))} ${esc(unit)}</b></li>`).join('')}</ul></div>` : ''}
      ${tops.length ? `<div class="card"><h3>Top sets del día</h3><ul class="fin-lista">${tops.map(fila).join('')}</ul></div>` : ''}
      ${c.dolor ? `<div class="card card-aviso"><h3>Hoy te cuidaste</h3><p>Anotaste dolor y no forzaste. Mañana, en Entreno, te pregunto cómo amaneciste si llegó a ${REGISTRO.valor('DOLOR_ACEPTABLE_DESDE')}. Eso dice más que el dolor de hoy.</p></div>` : ''}
      ${c.pendientes.length ? `<div class="card"><h3>Quedó pendiente</h3><ul class="fin-lista">${c.pendientes.map(p => `<li><span>${esc(p.nombre)}</span><b>${p.series} ${plural(p.series, 'serie', 'series')}</b></li>`).join('')}</ul></div>` : ''}
      </div><div class="session-mode-foot"><button class="gran" id="sm-back-to-plan">Volver al plan</button></div></div>`;
  }

  // Lo que dice el compañero en el descanso. Solo ánimo: no da instrucciones de entrenamiento.
  const FRASES = {
    normal: ['Una menos.', 'Respira.', 'Agua.', 'Vamos parejo.', 'Sigo aquí.', 'Fácil no era.'], subio: ['Pesaba. Ya no.', 'Anotado. Siguiente.', 'Se veía más pesado.'],
    campamento: ['Buena vista desde aquí.', 'Otro campamento. Bien.', 'Seguimos con el próximo.'], mitad: ['Mitad. Lo difícil ya pasó.'], record: ['Nunca habías llegado aquí.'],
    dolor: ['El peso puede esperar.', 'Con calma. Así también se avanza.'], ultima: ['Queda una. Hazla bonita.'],
  };
  const fraseDe = (suceso, n) => (suceso === 'normal' && n % 3 ? '' : FRASES[suceso][n % FRASES[suceso].length]);

  /* ---------- Controlador ---------- */
  // `ctx`: { doc (document), storage (con getItem/setItem/removeItem: la sesión en curso, DEC-015), perfiles() → lista, guardar(), ahora() → 'AAAA-MM-DD',
  //          reloj() → ms, id(), aviso(texto), confirmar(mensaje, { confirmLabel, cancelLabel }) → promesa de booleano, alTerminar(), alSalir() }.
  function crearSesion(ctx) {
    const doc = ctx.doc, win = doc.defaultView || window;
    let sm = null, perfil = null, abierta = null, timer = null, bloqueo = null, audio = null, ultimoRegistro = 0, antesDelDolor = null, porPintar = false;
    const raiz = () => { let r = doc.getElementById('session-mode-root'); if (!r) { r = doc.createElement('div'); r.id = 'session-mode-root'; doc.body.appendChild(r); } return r; };
    const $ = sel => doc.querySelector(sel);
    const persistir = () => { if (sm && sm.status === SS.STATUS.ACTIVE && !SS.saveActive(ctx.storage, sm, ctx.reloj())) ctx.aviso('No se pudo guardar la sesión en curso.'); };
    const nav = win.navigator;
    const vibrar = p => { try { if (nav.vibrate) nav.vibrate(p); } catch (e) { /* noop */ } };
    const enDescarga = () => !!DESCARGA.descargaActiva(perfil, ctx.ahora());
    const semanaDe = () => CIERRE.semana(perfil.sessions || [], perfil.planGuardado.plan.sesiones.map(s => s.nombre), ctx.ahora());

    /* Bloqueo de pantalla */
    async function pedirBloqueo() {
      if (!('wakeLock' in nav)) { avisarPantalla(); return; }
      if (bloqueo) return;
      try { const l = await nav.wakeLock.request('screen'); bloqueo = l; l.addEventListener('release', () => { if (bloqueo === l) bloqueo = null; }); } catch (e) { avisarPantalla(); }
    }
    // Una vez por sesión, y sin mover nada de lugar.
    function avisarPantalla() { if (sm && !sm.avisoPantalla) { sm.avisoPantalla = true; persistir(); ctx.aviso('Tu navegador no puede mantener la pantalla encendida. Desactiva el bloqueo automático mientras entrenas.'); } }
    function soltarBloqueo() { try { if (bloqueo) { bloqueo.release(); bloqueo = null; } } catch (e) { /* noop */ } }

    /* Tono y cronómetro de descanso: corre dentro de la pantalla, para poder ajustar la próxima serie mientras tanto */
    function desbloquearAudio() { try { const AC = win.AudioContext || win.webkitAudioContext; if (!AC) return; if (!audio) audio = new AC(); if (audio.state === 'suspended') audio.resume(); } catch (e) { /* sin audio */ } }
    function tono() {
      try {
        if (!audio) return; if (audio.state === 'suspended') audio.resume();
        const t0 = audio.currentTime + 0.02;
        [0, 0.28, 0.56].forEach((dt, i) => { const osc = audio.createOscillator(), g = audio.createGain(); osc.type = 'sine'; osc.frequency.value = i === 2 ? 1175 : 880; g.gain.setValueAtTime(0.0001, t0 + dt); g.gain.exponentialRampToValueAtTime(0.35, t0 + dt + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dt + 0.2); osc.connect(g); g.connect(audio.destination); osc.start(t0 + dt); osc.stop(t0 + dt + 0.22); });
      } catch (e) { /* noop */ }
    }
    function pararReloj() { if (timer) { clearInterval(timer); timer = null; } }
    // Lo que falta sale siempre del timestamp de fin (DEC-015). `silencioso`: el tiempo se cumplió con la pantalla bloqueada; no suena tarde.
    function tic(silencioso) {
      if (!sm || !sm.rest) { pararReloj(); return; }
      const r = SS.restRemaining(sm, ctx.reloj()), numero = $('#sm-timer-num'), boton = $('.gran.carga');
      if (numero) { numero.textContent = fmtTimer(r); numero.classList.toggle('casi', r <= 10 && r > 0); }
      if (boton) boton.style.setProperty('--q', `${Math.min(100, 100 * (1 - r / sm.rest.total)).toFixed(1)}%`);
      if (r > 0) return;
      terminarDescanso();
      if (!silencioso) { tono(); vibrar([200, 100, 200]); }
    }
    function terminarDescanso() {
      SS.clearRest(sm); persistir(); pararReloj();
      // Si está escribiendo un número o tiene una hoja abierta, no se le quita: la pantalla se pone al día cuando termine.
      if (abierta || (doc.activeElement && doc.activeElement.matches('.mando input'))) { const t = $('#sm-timer'); if (t) t.remove(); const b = $('.gran.carga'); if (b) b.style.setProperty('--q', '100%'); porPintar = true; return; }
      render();
    }
    function correrReloj() { pararReloj(); if (sm && sm.rest) { timer = setInterval(tic, 250); tic(); } }
    doc.addEventListener('visibilitychange', () => {
      if (doc.visibilityState !== 'visible' || !sm || sm.status !== SS.STATUS.ACTIVE || sm.finished) return;
      pedirBloqueo();
      if (sm.rest) tic(true);
    });

    /* Variantes */
    const opcionesDe = i => SESION.variantesDelEjercicio(sm.planSesion, i, perfil.data, perfil.workouts || []);
    async function cambiarVariante(i, varianteId) {
      if (sm.values[i].some(v => v.done)) return;
      if (varianteId === sm.exercises[i].exerciseId) { abrir(null); return; }
      const ev = SESION.evaluarCambio(sm.planSesion, i, varianteId, perfil.data);
      if (!ev.permitido) { ctx.aviso(ev.avisos[0].texto); return; }
      if (ev.avisos.length && !(await ctx.confirmar(ev.avisos.map(a => a.texto).join(' ') + ' ¿Cambiar igual?', { confirmLabel: 'Cambiar', cancelLabel: 'Dejar como está' }))) return;
      const prep = prepararSesion(perfil, sm.dayIndex, { sesion: sm.sesionBase || sm.planSesion, hoy: ctx.ahora(), elecciones: Object.assign({}, sm.elecciones, { [i]: varianteId }) });
      sm.elecciones = prep.elecciones; sm.planSesion = prep.planSesion;
      if (CIERRE.doleHoy(sm, i)) sm.dolorEnOtraVariante = true;
      sm.exercises[i] = prep.ejercicios[i];
      sm.values[i] = sm.exercises[i].sets.map(() => ({ weight: '', reps: '', done: false, pain: '', doneAt: null }));
      abierta = null; antesDelDolor = null; persistir(); render();
    }

    /* Dolor (DEC-034): se anota con la zona y un número de 0 a 10. Descansando es de la serie que acaba de hacer; si no, de la que está por hacer. */
    function serieDelDolor() {
      if (sm.rest && sm.rest.serie && sm.values[sm.rest.serie[0]][sm.rest.serie[1]].done) return sm.rest.serie;
      const k = pendienteDe(sm, sm.exIndex);
      return [sm.exIndex, k < 0 ? sm.values[sm.exIndex].length - 1 : k];
    }
    // `serie`: la que se fijó al abrir la hoja, aunque el descanso venza mientras tanto.
    function anotarDolor(serie, zona, dolor) {
      const [i, k] = serie, ex = sm.exercises[i], v = sm.values[i][k];
      antesDelDolor = JSON.stringify({ serie: [i, k], painFlags: perfil.painFlags || {}, exercises: sm.exercises, values: sm.values, planSesion: sm.planSesion, huboDolor: !!sm.huboDolor, exIndex: sm.exIndex });
      perfil.painFlags = DOLOR.registrarDolor(perfil.painFlags || {}, { zona, dolor }, sm.sessionId, ctx.ahora());
      v.pain = dolor; ex.zonaDolor = zona;
      // Corregir un número a la baja, o a 0, también corrige lo que se sabe de hoy.
      ex.dolorHoy = Math.max(0, ...sm.values[i].map(x => Number(x.pain) || 0));
      sm.huboDolor = !!sm.dolorEnOtraVariante || sm.exercises.some((_, j) => CIERRE.doleHoy(sm, j));
      if (v.done) SS.syncRow(sm, perfil.workouts = perfil.workouts || [], i, k, ctx.ahora());
      const marcada = perfil.painFlags[zona].marcada && perfil.painFlags[zona].marcadaEn === sm.sessionId && dolor >= REGISTRO.valor('DOLOR_ACEPTABLE_DESDE'); // por el número o porque subió de una semana a la otra (DEC-073)
      if (marcada) { aplicarZonaMarcada(sm, perfil); sm.exIndex = i; }
      soltarPrellenado();
      if (sm.rest) { sm.rest.suceso = 'dolor'; sm.rest.frase = dolor > 0 ? fraseDe('dolor', dolor) : sm.rest.frase; }
      perfil.updatedAt = ctx.ahora(); ctx.guardar(); persistir();
      abierta = marcada ? { t: 'cuida', zona } : null; render();
      if (!marcada) ctx.aviso(dolor > 0 ? `Dolor ${dolor} de 10 anotado. En este ejercicio hoy no subas de peso.` : 'Anotado: sin dolor.');
    }
    // Vuelve a como estaba antes de anotar. Por eso solo vale mientras no se toque nada más: registrar, corregir, borrar o ajustar un número lo cierran.
    function quitarDolor() {
      if (!antesDelDolor) return;
      const a = JSON.parse(antesDelDolor), [i, k] = a.serie; // la serie en la que se anotó, aunque el descanso ya haya terminado
      perfil.painFlags = a.painFlags; Object.assign(sm, { exercises: a.exercises, values: a.values, planSesion: a.planSesion, huboDolor: a.huboDolor, exIndex: a.exIndex });
      if (sm.values[i][k].done) SS.syncRow(sm, perfil.workouts, i, k, ctx.ahora());
      if (sm.rest) { sm.rest.suceso = 'normal'; sm.rest.frase = ''; }
      antesDelDolor = null; abierta = null; soltarPrellenado();
      perfil.updatedAt = ctx.ahora(); ctx.guardar(); persistir(); render(); ctx.aviso('Listo: quité el dolor que anotaste.');
    }
    // Lo que la app dejó escrito y el usuario no tocó se vuelve a calcular.
    const soltarPrellenado = () => sm.values.forEach(vs => vs.forEach(v => { if (v.done) return; if (!v.pesoPropio) v.weight = ''; if (!v.repsPropias) v.reps = ''; }));

    /* Registrar series */
    async function registrarSerie(k) {
      const i = sm.exIndex, ex = sm.exercises[i], st = ex.sets[k], v = sm.values[i][k];
      if (!v || v.done || (sm.rest && ctx.reloj() - ultimoRegistro < DOBLE_TOQUE_MS)) return;
      const reps = Math.round(lee(v.reps) || 0);
      if (reps <= 0) { ctx.aviso('Pon las repeticiones hechas.'); return; }
      // DEC-042: en un ejercicio de barra, un peso vacío suele ser un olvido (en peso corporal es válido, y ahí no se pregunta).
      if (String(v.weight).trim() === '' && conBarra(ex.exerciseId)) {
        if (!(await ctx.confirmar('No pusiste el peso. ¿Registrar la serie con 0?', { confirmLabel: 'Registrar', cancelLabel: 'Poner el peso' }))) return;
        if (v.done) return;
      }
      const c = SS.validateSetValues({ weight: v.weight, reps });
      if (!c.ok) { ctx.aviso(c.error); return; }
      const raro = pesoRaro(sm, i, k, c.weight, perfil); // DEC-074
      if (raro) {
        if (!(await ctx.confirmar(raro, { confirmLabel: `Sí, son ${num(c.weight)} ${equipoDe(perfil).unidad}`, cancelLabel: 'Corregir el peso' }))) { const campo = raiz().querySelector('[data-mando="peso"] input'); if (campo) campo.focus(); return; }
        if (!sm || v.done) return;
      }
      const t = tipoDeSerie(ex, sm.values[i], k, c.weight);
      if (t.aviso) { ctx.aviso(t.aviso); st.setType = 'normal'; } // A5: queda como serie de trabajo
      const logro = logroDe(i, k, c.weight, reps);
      SS.markDone(sm, i, k, { weight: c.weight, reps, pain: v.pain === '' ? null : v.pain }, ctx.reloj());
      perfil.workouts = perfil.workouts || [];
      SS.upsertWorkout(perfil.workouts, SS.workoutRow(sm, i, k, ctx.ahora()));
      ultimoRegistro = ctx.reloj(); antesDelDolor = null;
      perfil.updatedAt = ctx.ahora(); ctx.guardar();
      if (!avanzar()) { persistir(); terminar(); return; } // la última serie cierra la sesión, sin un toque más
      const pr = SS.progress(sm), listo = sm.values[i].every(x => x.done), dolor = CIERRE.conDolor(sm, i);
      const suceso = dolor ? 'dolor' : logro ? logro.suceso : pr.total - pr.done === 1 ? 'ultima' : pr.total > 5 && pr.done === Math.ceil(pr.total / 2) ? 'mitad' : listo ? 'campamento' : 'normal';
      SS.startRest(sm, parseRestSeconds(st.restLabel), ctx.reloj());
      Object.assign(sm.rest, { serie: [i, k], suceso, nuevo: sm.exIndex !== i, frase: fraseDe(suceso, pr.done) });
      persistir(); desbloquearAudio(); vibrar(suceso === 'record' ? [60, 50, 90] : suceso === 'subio' ? [30, 40, 50] : 18);
      render(true);
      if (logro && !dolor) ESCENAS.golpe($('.escena'), logro.grande, logro.chico); else if (suceso === 'campamento') ESCENAS.chispas($('.escena'), 22, 300);
    }
    // ¿Subió de peso o hizo un récord de top set? Se festeja una vez por ejercicio, solo si hay con qué comparar y nunca con dolor.
    function logroDe(i, k, peso, reps) {
      const ex = sm.exercises[i], st = ex.sets[k], unit = perfil.data.plateUnit || 'kg';
      if (!(peso > 0) || CIERRE.conDolor(sm, i) || esPesoCorporal(ex.exerciseId)) return null;
      const antes = delBloque(SESION.ultimaVez(perfil.workouts || [], ex.exerciseId, sm.sessionId), st), max = antes.length ? Math.max(...antes.map(x => x.weight)) : null;
      const subio = max > 0 && peso > max && !(sm.subidas || {})[i];
      if (subio) sm.subidas = Object.assign({}, sm.subidas, { [i]: [max, peso, st.setType === 'top'] });
      let record = false;
      if (st.setType === 'top' && !(sm.recordShown || []).includes(ex.exerciseId)) {
        const epley = (w, r) => w * (1 + r / 30), previos = (perfil.workouts || []).filter(w => w.exerciseId === ex.exerciseId && w.setType === 'top' && w.sessionId !== sm.sessionId);
        record = previos.length > 0 && epley(peso, reps) > Math.max(...previos.map(w => epley(w.weight, w.reps)));
        if (record) sm.recordShown = (sm.recordShown || []).concat(ex.exerciseId);
      }
      if (!subio && !record) return null;
      return { suceso: record ? 'record' : 'subio', grande: subio ? `+${num(peso - max)} ${unit}` : `${num(peso)} × ${reps}`, chico: record ? 'Nuevo récord' : 'Subiste' };
    }
    // Pasa a la próxima serie sin registrar: la de este ejercicio o la del siguiente que tenga. Devuelve false si no queda ninguna.
    function avanzar() {
      const n = sm.exercises.length;
      for (let j = 0; j < n; j++) { const i = (sm.exIndex + j) % n; if (pendienteDe(sm, i) >= 0) { sm.exIndex = i; return true; } }
      return false;
    }
    function editarSerie(ex, set, vals) {
      const r = SS.editActiveSet(sm, ex, set, { weight: String(vals.weight).replace(',', '.'), reps: vals.reps }, ctx.reloj());
      if (!r.ok) return r;
      // A5 también al corregir el peso de un back-off.
      const t = tipoDeSerie(sm.exercises[ex], sm.values[ex], set, parseFloat(sm.values[ex][set].weight) || 0);
      if (t.aviso) { ctx.aviso(t.aviso); sm.exercises[ex].sets[set].setType = 'normal'; }
      antesDelDolor = null; soltarPrellenado(); persistir(); SS.syncRow(sm, perfil.workouts = perfil.workouts || [], ex, set, ctx.ahora());
      perfil.updatedAt = ctx.ahora(); ctx.guardar(); abierta = null; render(); return r;
    }
    function borrarSerie(ex, set) {
      const r = SS.deleteActiveSet(sm, ex, set);
      if (!r.ok) { ctx.aviso(r.error); return; }
      if (sm.rest && sm.rest.serie && sm.rest.serie.join() === `${ex},${set}`) SS.clearRest(sm);
      sm.exIndex = ex; antesDelDolor = null; soltarPrellenado(); persistir(); SS.removeRow(perfil.workouts = perfil.workouts || [], r.key);
      perfil.updatedAt = ctx.ahora(); ctx.guardar(); abierta = null; render();
    }

    /* Terminar */
    // DEC-058: sin ninguna serie no se guarda nada; con series, la sesión se cierra con su resultado (cima, campamento o "paraste a tiempo").
    function terminar() {
      const c = CIERRE.evaluar(sm, { enDescarga: enDescarga() });
      if (c.tipo === 'vacia') { descartar(sm.huboDolor ? 'No registraste series, así que la sesión no se guardó. El dolor que anotaste sí.' : 'No registraste series, así que no se guardó nada.'); return; }
      SS.clearRest(sm); pararReloj();
      perfil.sessions = perfil.sessions || []; perfil.workouts = perfil.workouts || [];
      SS.complete(sm, perfil.sessions, perfil.workouts, ctx.reloj(), ctx.ahora());
      const meta = perfil.sessions.find(s => s.sessionId === sm.sessionId);
      meta.cima = c.tipo === 'cima'; meta.diasPlan = perfil.planGuardado.plan.sesiones.length; // DEC-060: para saber si la semana quedó completa aunque después cambie el plan
      if (enDescarga()) meta.descarga = perfil.descarga.inicio; // DEC-069: para la medalla de la descarga. No sale en el export (DEC-057)
      perfil.painFlags = DOLOR.cerrarSesion(perfil.painFlags || {}, sm.exercises.filter((_, i) => sm.values[i].some(v => v.done)).map(e => e.exerciseId), sm.sessionId, ctx.ahora()); // DEC-073
      if (c.dolor) meta.conDolor = true; // DEC-060: esta sesión no da medallas de peso. Es dato de salud: no sale en el export (DEC-009)
      perfil.updatedAt = ctx.ahora(); ctx.guardar(); SS.clearActive(ctx.storage);
      corregirSubidas(); sm.finished = true; sm.cierre = c; abierta = null; render();
      if (c.fiesta) { ESCENAS.chispas($('.sm-fin .cielo'), 90, 560); vibrar([40, 60, 40, 60, 120]); } else vibrar(18);
    }
    // Lo que subió se cuenta con las series como quedaron: una corregida o borrada ya no suma.
    function corregirSubidas() {
      Object.keys(sm.subidas || {}).forEach(i => {
        const [antes, , top] = sm.subidas[i], pesos = sm.values[i].filter((v, j) => v.done && (sm.exercises[i].sets[j].setType === 'top') === top).map(v => Number(v.weight) || 0), max = Math.max(0, ...pesos);
        if (max > antes) sm.subidas[i] = [antes, max, top]; else delete sm.subidas[i];
      });
    }
    function descartar(texto) {
      const p = perfil;
      if (SS.discard(sm, p.workouts = p.workouts || [])) p.updatedAt = ctx.ahora();
      ctx.guardar(); SS.clearActive(ctx.storage); cerrar(); ctx.aviso(texto); ctx.alSalir && ctx.alSalir();
    }
    function cerrar() { pararReloj(); soltarBloqueo(); const r = doc.getElementById('session-mode-root'); if (r) r.remove(); sm = null; abierta = null; antesDelDolor = null; }

    /* Pintar */
    function escenaDeHoy(camina) {
      const caja = $('.escena');
      if (!caja) return;
      const ex = sm.exercises[sm.exIndex], k = pendienteDe(sm, sm.exIndex), st = ex.sets[Math.max(0, k)], pr = SS.progress(sm);
      const conSeries = sm.exercises.map((e, i) => i).filter(i => sm.exercises[i].sets.length), v = sm.values[sm.exIndex][Math.max(0, k)], eq = equipoDe(perfil);
      ESCENAS.pintar(caja, {
        semana: semanaDe().numero, dia: sm.dayIndex, tramos: conSeries.map(i => sm.exercises[i].sets.length), listos: conSeries.map(i => sm.values[i].every(x => x.done)), hechas: pr.done, total: pr.total,
        variante: { id: ex.exerciseId, patron: ex.pattern, nombre: ex.name, discos: conBarra(ex.exerciseId) && v && v.weight ? platesForWeight(Number(v.weight), eq.barra, eq.discos).plates.slice(0, 4).map(d => d / Math.max(...eq.discos)) : null },
        dolor: CIERRE.conDolor(sm, sm.exIndex), pesado: !!st && st.setType === 'top', descanso: sm.rest ? { suceso: sm.rest.suceso || 'normal' } : null,
      }, camina);
    }
    function htmlHoja() {
      if (!abierta) return '';
      const unit = perfil.data.plateUnit || 'kg', i = sm.exIndex, ultima = SESION.ultimaVez(perfil.workouts || [], sm.exercises[i].exerciseId, sm.sessionId);
      return { detalle: () => htmlHojaDetalle(sm, perfil, opcionesDe(i), ultima, ctx.ahora()), dolor: () => { const [a, b] = abierta.serie; return htmlHojaDolor(abierta.zona, `Se anota en ${sm.exercises[a].name}, ${SET_ETIQUETA(sm.exercises[a], b).toLowerCase()}.`, !!antesDelDolor); }, cuida: () => htmlHojaCuida(sm, abierta.zona, (perfil.painFlags[abierta.zona] || {}).motivo), editar: () => htmlHojaEditar(sm, abierta, unit), salir: () => htmlHojaSalir(sm, enDescarga()) }[abierta.t]();
    }
    function abrir(h) { abierta = h; if (!h && porPintar) render(); else pintarHoja(); }
    function pintarHoja() {
      const c = $('#sm-hoja');
      if (!c) return;
      const ya = c.querySelector('.hoja'), y = ya ? ya.scrollTop : 0;
      c.innerHTML = htmlHoja();
      const h = c.querySelector('.hoja');
      if (!h) return;
      if (ya) { h.style.animation = 'none'; h.scrollTop = y; } else { const b = h.querySelector('button, input'); if (b) b.focus({ preventScroll: true }); }
      conectarHoja(c);
    }
    function render(camina) {
      const r = raiz();
      if (!sm) return;
      if (sm.finished) {
        r.innerHTML = htmlResumen(sm, perfil, ctx.reloj(), sm.cierre, semanaDe(), enDescarga());
        ESCENAS.animar(); LOGROS.girar();
        $('#sm-back-to-plan').onclick = () => { cerrar(); ctx.alTerminar && ctx.alTerminar(); };
        return;
      }
      porPintar = false; preparar(sm, perfil, ctx.ahora());
      const i = sm.exIndex, ex = sm.exercises[i], k = pendienteDe(sm, i), pr = SS.progress(sm);
      const ultima = SESION.ultimaVez(perfil.workouts || [], ex.exerciseId, sm.sessionId);
      if (sm.rest) sm.rest.quedan = SS.restRemaining(sm, ctx.reloj());
      const texto = k >= 0 ? `${icon('check')}${esc(SET_HECHA(ex, k))}` : '', queda = pr.done < pr.total;
      const pie = k >= 0
        ? `<button class="gran${sm.rest ? ' carga' : ''}" data-sm-done="${k}" style="--q:0%"><span class="l">${texto}</span>${sm.rest ? `<span class="l o" aria-hidden="true">${texto}</span>` : ''}</button>`
        : `<button class="gran" id="${queda ? 'sm-seguir' : 'sm-cerrar-sesion'}">${queda ? 'Seguir con lo que falta' : 'Terminar la sesión'}</button>`;
      // DEC-041: volver a pintar el mismo ejercicio conserva dónde estaba la pantalla.
      const clave = `${sm.sessionId}:${i}`, anterior = r.dataset.ejercicio === clave && r.querySelector('.session-mode-body'), desplazado = anterior ? anterior.scrollTop : 0;
      r.innerHTML = `<div class="session-mode">
        <div class="session-mode-head"><button id="sm-close" aria-label="Pausar o terminar">${icon('close')}</button>
          <div class="prog"><div class="tramos" aria-hidden="true">${sm.exercises.map((q, j) => (q.sets.length ? `<i class="${j === i ? 'ya' : ''}" style="flex:${q.sets.length};--q:${(100 * sm.values[j].filter(x => x.done).length) / q.sets.length}%"></i>` : '')).join('')}</div><p>${sm.short ? 'Rutina corta · ' : ''}${pr.done} de ${pr.total} series</p></div>
          <button id="sm-duele"${ex.sets.length ? '' : ' disabled'}>${icon('bolt')}Me duele</button></div>
        <div class="session-mode-body">
          ${htmlEjercicioSesion(sm, perfil, ultima, ctx.ahora())}
        </div>
        <div class="session-mode-foot">${pie}</div><div id="sm-hoja"></div></div>`;
      r.dataset.ejercicio = clave;
      if (desplazado) r.querySelector('.session-mode-body').scrollTop = desplazado;
      conectar(); pintarHoja(); escenaDeHoy(camina); correrReloj();
    }
    // Cambia un número sin volver a pintar la pantalla (se está escribiendo o manteniendo apretado un botón).
    function refrescarMando(tipo, sinCampo) {
      const i = sm.exIndex, k = pendienteDe(sm, i), c = raiz().querySelector(`[data-mando="${tipo}"]`);
      if (!c || k < 0) return;
      const v = sm.values[i][k], valor = tipo === 'peso' ? v.weight : v.reps, campo = c.querySelector('input'), t = textosMando(tipo, sm, i, k, perfil, SESION.ultimaVez(perfil.workouts || [], sm.exercises[i].exerciseId, sm.sessionId));
      if (!sinCampo) campo.value = valor === '' ? '' : num(valor);
      campo.style.setProperty('--w', ancho(valor));
      c.querySelector('.a').textContent = t.a; c.querySelector('.a').classList.toggle('mas', t.mas); c.querySelector('.b').textContent = t.b;
    }
    function ajustar(tipo, dir) {
      const i = sm.exIndex, k = pendienteDe(sm, i);
      if (k < 0) return;
      const v = sm.values[i][k];
      v[tipo === 'reps' ? 'repsPropias' : 'pesoPropio'] = true; antesDelDolor = null;
      if (tipo === 'reps') v.reps = String(Math.max(1, Math.min(999, (parseInt(v.reps, 10) || 0) + dir)));
      else v.weight = String(siguienteAjuste(sm.exercises[i].exerciseId, v.weight, dir, equipoDe(perfil)));
      persistir(); refrescarMando(tipo);
    }
    function conectar() {
      const r = raiz(), en = (sel, f) => { const e = r.querySelector(sel); if (e) e.onclick = f; };
      en('#sm-close', () => abrir({ t: 'salir' }));
      en('#sm-duele', () => { const serie = serieDelDolor(); abrir({ t: 'dolor', serie, zona: sm.exercises[serie[0]].zonaDolor || null }); });
      en('[data-sm-ver-variantes]', () => abrir({ t: 'detalle' }));
      en('#sm-detalle', () => abrir({ t: 'detalle' }));
      en('#sm-mas', () => abrir({ t: 'detalle' }));
      en('#sm-seguir', () => { avanzar(); persistir(); render(); });
      en('#sm-cerrar-sesion', terminar);
      en('#sm-timer-plus30', () => { SS.extendRest(sm, 30); persistir(); tic(); });
      en('#sm-timer-skip', () => { SS.clearRest(sm); persistir(); pararReloj(); render(); });
      en('[data-sm-corregir]', e => { const [ex, set] = e.currentTarget.dataset.smCorregir.split(',').map(Number); abrir({ t: 'editar', ex, set }); });
      const av = r.querySelector('.sm-avisos'); if (av) av.ontoggle = () => { sm.avisosAbiertos = av.open; };
      r.querySelectorAll('[data-sm-edit]').forEach(b => b.onclick = () => abrir({ t: 'editar', ex: sm.exIndex, set: Number(b.dataset.smEdit) }));
      r.querySelectorAll('[data-sm-done]').forEach(b => b.onclick = () => registrarSerie(Number(b.dataset.smDone)));
      const escribir = (campo, clave, tipo) => {
        const k = pendienteDe(sm, sm.exIndex), v = sm.values[sm.exIndex][k], x = lee(campo.value);
        v[clave] = x == null ? '' : String(clave === 'reps' ? Math.round(x) : x); v[clave === 'reps' ? 'repsPropias' : 'pesoPropio'] = true; antesDelDolor = null;
        persistir(); refrescarMando(tipo, true);
      };
      r.querySelectorAll('.mando input').forEach(c => {
        const peso = c.dataset.smWeight != null;
        c.oninput = () => escribir(c, peso ? 'weight' : 'reps', peso ? 'peso' : 'reps');
        c.onfocus = () => c.select();
        c.onkeydown = e => { if (e.key === 'Enter') c.blur(); };
        c.onblur = () => { if (porPintar) setTimeout(() => { if (porPintar && sm && !sm.finished && !abierta) render(); }, 300); }; // con aire, para no quitarle el botón al dedo que ya lo está tocando
      });
      // Mantener apretado + o − cambia de corrido.
      r.querySelectorAll('[data-sm-paso]').forEach(b => {
        const [tipo, d] = b.dataset.smPaso.split(','), dir = Number(d);
        let espera = null, tocado = false;
        const soltar = () => { clearTimeout(espera); espera = null; };
        b.onpointerdown = e => { if (e.button) return; tocado = true; ajustar(tipo, dir); let z = 170; const seguir = () => { if (!sm || !b.isConnected) return; ajustar(tipo, dir); z = Math.max(55, z - 14); espera = setTimeout(seguir, z); }; soltar(); espera = setTimeout(seguir, 420); };
        b.onpointerup = b.onpointercancel = b.onpointerleave = soltar;
        b.oncontextmenu = e => e.preventDefault();
        b.onclick = () => { if (tocado) { tocado = false; return; } ajustar(tipo, dir); }; // con teclado o lector de pantalla no hay puntero
      });
    }
    function conectarHoja(c) {
      const en = (sel, f) => { const e = c.querySelector(sel); if (e) e.onclick = f; }, cerrarHoja = () => abrir(null);
      c.querySelectorAll('[data-sm-cerrar-hoja]').forEach(b => b.onclick = cerrarHoja);
      c.querySelector('[data-sm-velo]').onclick = e => { if (e.target === e.currentTarget) cerrarHoja(); };
      c.querySelectorAll('[data-sm-variante]').forEach(b => b.onclick = () => cambiarVariante(sm.exIndex, b.dataset.smVariante));
      c.querySelectorAll('[data-sm-ir]').forEach(b => b.onclick = () => { sm.exIndex = Number(b.dataset.smIr); if (sm.rest) sm.rest.nuevo = true; abierta = null; persistir(); render(); });
      if (abierta.t === 'dolor') LOGROS.conectarDondeDuele(c, abierta.zona, zona => abrir({ t: 'dolor', serie: abierta.serie, zona }));
      c.querySelectorAll('[data-sm-zona]').forEach(b => b.onclick = () => abrir({ t: 'dolor', serie: abierta.serie, zona: b.dataset.smZona }));
      c.querySelectorAll('[data-sm-dolor]').forEach(b => b.onclick = () => anotarDolor(abierta.serie, abierta.zona, Number(b.dataset.smDolor)));
      en('[data-sm-tutorial]', () => { abrir(null); TUTORIAL.aPedido('sesion', perfil, ctx.guardar); }); // DEC-074
      en('[data-sm-quitar-dolor]', quitarDolor);
      en('[data-sm-parar]', () => abrir({ t: 'salir' })); // DEC-042: terminar siempre dice antes cuánto falta y que no se reabre
      en('#sm-pausa', () => { cerrar(); ctx.alSalir && ctx.alSalir(); });
      en('#sm-finish', terminar);
      en('#sm-descartar', async () => {
        const n = SS.progress(sm).done;
        if (n && !(await ctx.confirmar(`Se descartará la sesión y se ${n === 1 ? 'borrará su serie registrada' : `borrarán sus ${n} series registradas`}. ¿Continuar?`, { confirmLabel: 'Descartar', cancelLabel: 'Cancelar' }))) return;
        descartar(n ? 'Sesión descartada' : 'Saliste sin guardar');
      });
      if (abierta.t === 'editar') { const { ex, set } = abierta; wireSetEditor(c, { onSave: vals => editarSerie(ex, set, vals), onDelete: () => borrarSerie(ex, set), onCancel: cerrarHoja }, ctx); }
    }
    doc.addEventListener('keydown', e => { if (e.key === 'Escape' && sm && abierta && !doc.querySelector('.modal-overlay')) abrir(null); });
    win.addEventListener('resize', () => { if (sm && !sm.finished) escenaDeHoy(); });

    /* Empezar y reanudar */
    // `minutos`: "hoy tengo X min" (rutina corta); sin él, la sesión completa del plan guardado.
    function iniciar(p, indiceDia, minutos) {
      if (SS.loadActive(ctx.storage)) { ctx.aviso('Tienes una sesión en curso: reanúdala o descártala primero.'); ofrecerReanudar(); return; }
      const prep = prepararSesion(p, indiceDia, { minutos: minutos || 0, hoy: ctx.ahora() });
      if (!prep.ejercicios.length) { ctx.aviso(minutos ? 'Con ese tiempo no entra ningún ejercicio.' : 'Esta sesión no tiene ejercicios que puedas hacer con tu lesión. Regenera el plan.'); return; }
      perfil = p;
      sm = SS.newSession({ profileId: p.id, sessionId: ctx.id(), dayIndex: indiceDia, dayName: prep.planSesion.nombre, short: !!minutos, exercises: prep.ejercicios, now: ctx.reloj() });
      sm.planSesion = prep.planSesion; sm.sesionBase = prep.sesionBase; sm.elecciones = prep.elecciones; sm.avisos = prep.avisos; sm.minutos = minutos || 0;
      persistir(); pedirBloqueo(); render();
      TUTORIAL.primeraVez('sesion', p, ctx.guardar); // DEC-074: solo al empezar, sin series ni descanso
    }
    // La sesión guardada que se puede reanudar, con su perfil; descarta la que ya no sirve.
    function enCurso() {
      if (SS.peekCorrupt(ctx.storage)) { ctx.aviso('Hay una sesión guardada que no se pudo leer.'); return null; }
      const rec = SS.loadActive(ctx.storage);
      if (!rec) return null;
      // Una sesión guardada por el modo sesión anterior no trae el plan de la sesión: no se puede reanudar (DEC-023: sin migraciones).
      if (!rec.planSesion || !Array.isArray(rec.planSesion.ejercicios)) { const pv = ctx.perfiles().find(x => x.id === rec.profileId); if (pv) SS.discard(rec, pv.workouts = pv.workouts || []); SS.clearActive(ctx.storage); ctx.aviso('Había una sesión guardada de una versión anterior y se descartó.'); return null; }
      const p = ctx.perfiles().find(x => x.id === rec.profileId);
      if (!p) { SS.clearActive(ctx.storage); return null; }
      return { rec, p };
    }
    function reanudar() {
      const x = enCurso(); if (!x) return;
      const { rec, p } = x, ov = doc.getElementById('resume-prompt'); if (ov) ov.remove();
      perfil = p;
      if (SS.reconcile(rec, p.workouts = p.workouts || [], ctx.ahora())) { p.updatedAt = ctx.ahora(); ctx.guardar(); }
      sm = rec; corregirSesionEnCurso(sm, p, ctx.ahora());
      if (sm.rest && !(SS.restRemaining(sm, ctx.reloj()) > 0)) SS.clearRest(sm); // el descanso terminó con la app cerrada
      persistir(); pedirBloqueo(); render();
    }
    function ofrecerReanudar() {
      if (doc.getElementById('resume-prompt')) return;
      const x = enCurso(); if (!x) return;
      const { rec, p } = x;
      const pr = SS.progress(rec);
      const ov = doc.createElement('div'); ov.id = 'resume-prompt'; ov.className = 'card accent'; ov.setAttribute('role', 'alertdialog');
      ov.innerHTML = `<h3>Tienes una sesión en curso</h3><p>${esc(rec.dayName)}${rec.short ? ' · rutina corta' : ''} · ${pr.done}/${pr.total} series hechas · empezó ${esc(new Date(rec.startedAt).toLocaleString('es'))}.</p>
        <div class="btn-row"><button class="btn btn-primary" id="resume-yes">Reanudar</button><button class="btn" id="resume-no">Descartar</button></div>`;
      doc.body.appendChild(ov);
      $('#resume-yes').onclick = reanudar;
      $('#resume-no').onclick = async () => {
        const n = pr.done;
        if (!(await ctx.confirmar(n ? `Se descartará la sesión y se borrarán sus ${n} series registradas. ¿Continuar?` : '¿Descartar la sesión en curso?', { confirmLabel: 'Descartar', cancelLabel: 'Cancelar' }))) return;
        ov.remove();
        if (SS.discard(rec, p.workouts = p.workouts || [])) { p.updatedAt = ctx.ahora(); ctx.guardar(); }
        SS.clearActive(ctx.storage); ctx.aviso('Sesión descartada'); ctx.alSalir && ctx.alSalir();
      };
    }
    return { iniciar, ofrecerReanudar, reanudar, hayEnCurso: idPerfil => { const r = SS.loadActive(ctx.storage); return !!r && r.profileId === idPerfil; }, idEnCurso: () => (SS.loadActive(ctx.storage) || {}).sessionId || null, estado: () => sm };
  }

  return { crearSesion, htmlVariantes, prepararSesion, sugerenciasDelDia, corregirSesionEnCurso, aplicarZonaMarcada, prellenar, pesoRaro, siguienteAjuste, tipoDeSerie, htmlEjercicioSesion, htmlHojaDetalle, htmlHojaSalir, htmlResumen, platesForWeight, parseRestSeconds };
});
