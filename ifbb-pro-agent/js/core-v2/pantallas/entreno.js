/* Núcleo del generador · núcleo v2 (B-039, paso 3.6). Pantalla de PLAN, pestaña "Entreno", del núcleo nuevo: arma el HTML desde el plan guardado
 * (`core-v2/plan.js`). Viene de las tarjetas de sesión de `app.js` (`htmlSessionCard`, `htmlExRow`, `htmlExercise`,
 * `htmlTraining`), que el corte borró. Resumen, dieta, medidas y suplementos NO se tocan: siguen en `app.js` junto a esta pestaña.
 *
 * Todo son funciones puras que devuelven HTML; los eventos los conecta `montaje.js` con los atributos `data-*`:
 *   data-descarga="empezar|ahora-no|deshacer" · data-regenerar · data-aplicar-version · data-ahora-no · data-entendido · data-salida="mas-tiempo|mas-dias|aceptar" · data-toggle-day · data-start-session.
 * DEC-058: se ve un día a la vez, con su montaña arriba (`cumbre/escenas.js`); lo que no hace falta para empezar está plegado. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../../knowledge.js'), require('../registro.js'), require('../catalogo.js'), require('../plan.js'), require('../aviso.js'), require('../textos.js'), require('../cardio.js'), require('./comun.js'), require('../sesion.js'), require('../cierre.js'), require('../../cumbre/escenas.js'), require('./guia.js'), require('../exclusiones.js'), require('./tutorial.js'));
  else root.CORE_V2_ENTRENO = factory(root.KNOWLEDGE, root.CORE_V2_REGISTRO, root.CORE_V2_CATALOGO, root.CORE_V2_PLAN, root.CORE_V2_AVISO, root.CORE_V2_TEXTOS, root.CORE_V2_CARDIO, root.CORE_V2_COMUN, root.CORE_V2_SESION, root.CORE_V2_CIERRE, root.CUMBRE_ESCENAS, root.CORE_V2_GUIA, root.CORE_V2_EXCLUSIONES, root.CORE_V2_TUTORIAL);
})(typeof self !== 'undefined' ? self : this, function (K, REGISTRO, CATALOGO, PLAN, AVISO, TEXTOS, CARDIO, COMUN, SESION, CIERRE, ESCENAS, GUIA, EXCLUSIONES, TUTORIAL) {
  'use strict';
  const { esc, n1, icon, htmlSugerencia } = COMUN;
  const cite = ids => (Array.isArray(ids) ? ids : [ids]).map(id => `<span class="cite" title="${esc(K.SOURCES[id] ? K.SOURCES[id].short : id)}">${esc(id)}</span>`).join('');
  const rango = r => `${r[0]}-${r[1]}`;
  const etiquetaGrupo = g => K.MUSCLE_LABELS[g] || g || 'Funcional';

  const enLista = xs => esc(xs.join(', '));
  const lesiones = zonas => esc(zonas.map(z => (K.INJURY_LABELS[z] || z).toLowerCase()).join(' y '));

  // DEC-046 y DEC-070: la marca de un ejercicio del plan guardado que hoy se evita, por lesión o porque el usuario lo excluyó.
  const htmlCambio = c => (c ? `<p class="help">${c.motivo === 'preferencia' ? 'Lo excluiste.' : 'Se evita por tu lesión.'} ${c.a ? `Al entrenar se cambia por ${esc(c.a)}, sin top set.` : 'Al entrenar no se hace: no hay otra variante.'}</p>` : '');
  const repsDe = e => { const v = CATALOGO.variantePorId(e.varianteId); return v ? rango(v.reps) : ''; };
  const segundos = id => `${REGISTRO.valor(id)} s`;

  // Un ejercicio del día: su número en la subida, qué hay que hacer y la sugerencia de carga.
  function htmlEjercicio(e, j, cambio, sugerencia) {
    const reps = repsDe(e), backs = e.topSet ? e.topSet.backoffs : 0;
    const series = e.topSet ? `1 top set de ${rango(e.topSet.repeticiones)}${backs > 0 ? `, ${backs} back-off de ${reps}` : ''}` : `${e.series} series de ${reps}`;
    return `<li class="ex-group${sugerencia && sugerencia.estado === 'sube' ? ' sube' : ''}"><span class="n">${j + 1}</span><div>
      <div class="ex-name">${esc(e.nombre)}</div>
      <div class="ex-fields"><span>${esc(series)}</span>${htmlSugerencia(sugerencia, true)}</div>
      ${e.evidenciaPorVerificar ? `<span class="ver" title="La relación de este ejercicio con el músculo no tiene una fuente leída (DEC-038)">${icon('lupa')}Evidencia por verificar</span>` : ''}
      ${htmlCambio(cambio)}</div>${GUIA.boton(e.varianteId)}</li>`;
  }

  // Lo que no hace falta para empezar: el tiempo, el reparto de series por tipo, y el músculo, el descanso y el esfuerzo de cada ejercicio.
  function htmlDetalleDelDia(s, pideMasTiempo) {
    const conteo = { top: 0, compound: 0, isolation: 0 };
    s.ejercicios.forEach(e => {
      const resto = e.topSet ? e.series - 1 : e.series;
      if (e.topSet) conteo.top += 1;
      conteo[e.tipo === 'multiarticular' ? 'compound' : 'isolation'] += resto;
    });
    const pct = n => (s.series ? (n / s.series * 100) : 0);
    // Leyenda de la barra: qué significa cada color y cuántas series hay de cada tipo (solo los tipos que el día tiene).
    const leyenda = [['top', conteo.top, 'top set'], ['compound', conteo.compound, 'multiarticular'], ['isolation', conteo.isolation, 'aislamiento']].filter(x => x[1] > 0);
    // El tiempo de la sesión, con los mismos minutos redondeados que se muestran: cuánto usa, de cuánto, y cuánto sobra (una sesión nunca pasa de su capacidad).
    const usa = Math.round(s.minutos), tiene = Math.round(s.capacidadMin), sobra = tiene - usa;
    const margen = sobra > 0 && !pideMasTiempo ? `<span class="session-spare">${sobra === 1 ? 'sobra 1 min' : `sobran ${sobra} min`}</span>` : '';
    const fila = (nombre, musculo, descanso, rir) => `<tr><td>${esc(nombre)}<br><small>${esc(musculo)}</small></td><td class="num">${esc(descanso)}</td><td class="num">${rir ? esc(rango(rir)) : '—'}</td></tr>`;
    const filas = s.ejercicios.map(e => {
      const multi = segundos('DESCANSO_MULTIARTICULAR_S'), grupo = etiquetaGrupo(e.grupo);
      if (!e.topSet) return fila(e.nombre, grupo, e.tipo === 'multiarticular' ? multi : segundos('DESCANSO_AISLAMIENTO_S'), null);
      return fila(`${e.nombre}, top set`, grupo, segundos('DESCANSO_TOP_SET_S'), e.topSet.rir) + (e.topSet.backoffs > 0 ? fila('Back-off (con menos peso)', grupo, multi, null) : '');
    }).join('');
    return `<details class="card session-detalle"><summary>Tiempo, descansos y esfuerzo</summary>
      <div class="session-time"><span class="session-time-used">${icon('clock')} <b>~${usa}</b> de ${tiene} min</span>${margen}</div>
      <div class="session-bar" aria-hidden="true"><span class="top" style="width:${pct(conteo.top)}%"></span><span class="compound" style="width:${pct(conteo.compound)}%"></span><span class="isolation" style="width:${pct(conteo.isolation)}%"></span></div>
      <div class="session-legend">${leyenda.map(([clase, n, tipo]) => `<span class="ley ${clase}">${n} ${tipo}</span>`).join('')}</div>
      <table><tr><th>Ejercicio</th><th class="num">Descanso</th><th class="num">RIR</th></tr>${filas}</table>
      <p class="help">RIR son las repeticiones que te guardas: cuántas más podrías haber hecho.</p></details>`;
  }

  // Un día del plan. Solo se ve el elegido. `pideMasTiempo`: el aviso único propone alargar este día; ahí no se dice que sobra tiempo.
  function htmlSesion(s, i, ctx) {
    const elegido = i === ctx.elegido, parte = ctx.semana.dias[i], sube = (ctx.sugerencias[i] || []).filter(x => x && x.estado === 'sube').length;
    const nada = !Object.keys(ctx.sugerencias[i] || []).length || (ctx.sugerencias[i] || []).every(x => !x || x.estado === 'sin_datos');
    const guia = parte ? '' : sube ? `Hoy subes de peso en ${sube} ${sube === 1 ? 'ejercicio' : 'ejercicios'}.` : nada && !ctx.conHistorial ? 'Es tu primera vez: elige pesos con los que te sobren repeticiones. Con dos sesiones ya te digo cuándo subir.' : '';
    return `<div class="session${i === ctx.siguiente ? ' session-next' : ''}">
      <div class="session-body" id="day-body-${i}" ${elegido ? '' : 'hidden inert'}>
        ${ctx.aceptada(i) ? '<p class="nota-dia"><span class="day-tag day-tag-aceptada">Aceptada con lo que falta</span></p>' : ''}
        ${guia ? `<p class="nota-dia">${guia}</p>` : ''}
        <ol class="ruta">${s.ejercicios.map((e, j) => htmlEjercicio(e, j, (ctx.cambios[i] || []).find(c => c.indice === j), (ctx.sugerencias[i] || [])[j])).join('')}</ol>
        <div class="session-short">
          <label for="hoy-min-${i}">¿Hoy tienes menos tiempo?</label>
          <div class="session-short-row">
            <input id="hoy-min-${i}" type="number" inputmode="numeric" min="1" step="5" data-hoy-min="${i}" placeholder="Minutos">
            <button class="seg" data-start-session-short="${i}">Rutina corta</button>
          </div>
        </div>
        ${htmlDetalleDelDia(s, ctx.pidenMasTiempo.has(i))}
        <div class="pie"><button class="gran" data-start-session="${i}">${parte ? `Repetir ${esc(diaDe(s.nombre).toLowerCase())}` : i === ctx.siguiente ? 'Empezar a subir' : `Empezar ${esc(diaDe(s.nombre).toLowerCase())}`}</button></div>
      </div>
    </div>`;
  }
  // "Día 1 · Empuje (pecho)" → "Día 1" y "Empuje (pecho)".
  const diaDe = nombre => String(nombre).split(' · ')[0], tituloDe = nombre => String(nombre).split(' · ').slice(1).join(' · ') || String(nombre);

  // El cielo del día elegido: su montaña, con un tramo por serie, y cómo va la semana.
  function htmlCielo(s, i, sem, enDescarga) {
    const parte = sem.dias[i] || 0, tramos = s.ejercicios.map(e => e.series), color = ESCENAS.colorTexto();
    return ESCENAS.cielo({
      alto: 300, semana: sem.numero, dia: i, tramos, hechas: Math.round(parte * s.series), suave: enDescarga, cimaY: enDescarga ? 140 : 108, alt: `Montaña del ${diaDe(s.nombre)}`,
      comp: parte === 1 ? { mov: 'bandera', cara: 'orgullo' } : { mov: sem.numero % 2 ? 'saluda' : 'mira', cara: 'neutro' },
      texto: `<h2 class="tit plan-title">${esc(tituloDe(s.nombre))}</h2><p class="fuerte">Semana ${sem.numero}, ${s.series} series, ~${Math.round(s.minutos)} min</p><div class="cimas">${ESCENAS.puntas(sem.dias, color)}${sem.cimas} de ${sem.dias.length} cimas</div>`,
    });
  }

  // El aviso único (paso 3.2): un solo bloque con las tres salidas.
  function htmlAviso(aviso) {
    if (!aviso.hay) return '';
    const botones = aviso.salidas.filter(s => s.disponible !== false).map(s => {
      const extra = s.id === 'mas-dias' ? ` (${s.dias})` : '';
      return `<button class="btn${s.id === 'mas-tiempo' ? ' btn-primary' : ''}" data-salida="${esc(s.id)}">${esc(s.texto)}${extra}</button>`;
    }).join('');
    return `<details class="card card-aviso" id="aviso-unico"><summary><h3>${esc(aviso.titulo)}</h3></summary>
      <ul>${aviso.lineas.map(l => `<li>${esc(l)}</li>`).join('')}</ul>
      <div class="btn-row">${botones}</div>
    </details>`;
  }

  // Avisos del reparto que el usuario debe ver (lenguaje simple). Los que van al aviso único no se repiten acá.
  function avisosDelPlan(plan, datos) {
    const a = plan.avisos, nombre = id => (CATALOGO.variantePorId(id) || { nombre: id }).nombre;
    const out = [];
    (a.seguridad || []).forEach(x => out.push(`${nombre(x.varianteId)}: no entra en el plan (lesión declarada o variante no habilitada). La seguridad gana sobre la preferencia.`));
    (a.prioritariosSinLugar || []).forEach(id => out.push(`${nombre(id)}: ningún día de este split incluye su patrón, así que no pudo entrar como prioritario.`));
    (a.funcionalesSinLugar || []).forEach(x => out.push(`${x.sesion}: ${nombre(x.varianteId)} no entra (${x.motivo}).`));
    return out.concat(EXCLUSIONES.avisos(plan, datos)); // DEC-070
  }

  // DEC-057: el aviso de descarga. Recomienda; el plan y las series no cambian solos.
  const fecha = iso => { const d = new Date(iso + 'T00:00:00'); return isNaN(d) ? iso : d.toLocaleDateString('es', { day: 'numeric', month: 'short' }); };
  function htmlDescarga(a) {
    if (!a) return '';
    if (a.tipo === 'en-descarga') return `<div class="card card-aviso" id="aviso-descarga"><h3>Semana de descarga hasta el ${esc(fecha(a.hasta))}</h3><p>Haz ${esc(TEXTOS.pautaDescarga())}. Termina la sesión aunque queden series sin marcar.</p><div class="btn-row"><button class="btn" data-descarga="deshacer">Cancelar la descarga</button></div></div>`;
    const titulo = a.tipo === 'rendimiento' ? 'Tu rendimiento bajó' : a.firme ? 'Te toca una descarga' : 'Ya puedes hacer una descarga';
    const porque = a.tipo === 'rendimiento'
      ? `En ${a.bajaron} de los ${a.comparados} ejercicios de esta semana levantaste menos que la vez anterior. Si también te sientes cansado, puedes adelantar la descarga.`
      : `Llevas ${a.semanas} semanas seguidas entrenando.`;
    return `<div class="card card-aviso" id="aviso-descarga"><h3>${titulo}</h3><p>${esc(porque)}</p><p class="help">Es ${esc(TEXTOS.pautaDescarga())}. Es una recomendación: si te sientes bien, sigue. ${cite(TEXTOS.fuentesDeTextos({}, 'descarga'))}</p><div class="btn-row"><button class="btn btn-primary" data-descarga="empezar">Empezarla hoy</button><button class="btn" data-descarga="ahora-no">Ahora no</button></div></div>`;
  }

  // La pestaña. `ctx`: { datos (perfil), guardado (plan guardado), siguiente (índice del día que sigue, por defecto 0),
  // sugerencias (DEC-054, opcional): por día y por ejercicio; avisoDescarga (DEC-057, opcional);
  // elegido (el día que se está viendo; por defecto, el que sigue), semana (CIERRE.semana, opcional), sesionEnCurso (DEC-042, opcional) }.
  function htmlEntreno(ctx) {
    const g = ctx.guardado, plan = g.plan, datos = ctx.datos;
    const estado = PLAN.estadoDelPlan(g, datos);
    const avisoDelPlan = AVISO.construirAviso(plan), aviso = AVISO.avisoPendiente(avisoDelPlan, datos, g);
    // Los días que el aviso propone alargar, si esa salida está disponible. Salen del plan, no de lo pendiente: aceptar la sesión no cambia que le falte.
    const masTiempo = (avisoDelPlan.salidas || []).find(x => x.id === 'mas-tiempo');
    const pidenMasTiempo = new Set(masTiempo && masTiempo.disponible !== false ? masTiempo.sesiones : []);
    const cardio = CARDIO.prescribirCardio(datos);
    const siguiente = ctx.siguiente || 0, elegido = plan.sesiones[ctx.elegido] ? ctx.elegido : siguiente;
    // DEC-058: la semana del calendario, para marcar los días hechos. `ctx.semana` la calcula quien monta (CIERRE.semana); sin ella, nada hecho.
    const semana = ctx.semana || CIERRE.semana([], plan.sesiones.map(x => x.nombre), '2026-01-05'), enDescarga = !!ctx.avisoDescarga && ctx.avisoDescarga.tipo === 'en-descarga';
    const filasSemana = Object.keys(plan.semanal).map(m => `<tr><td>${esc(K.MUSCLE_LABELS[m] || m)}${plan.semanal[m].rezagado ? ' <span class="cite" title="Grupo rezagado: lleva las series completas de tu nivel">rezagado</span>' : ''}</td><td class="num">${n1(plan.semanal[m].cubierto)}</td><td class="num">${n1(plan.semanal[m].objetivo)}</td></tr>`).join('');
    const avisos = avisosDelPlan(plan, datos);
    // DEC-046: ejercicios del plan guardado que hoy se evitan por lesión. Se pregunta si regenerar; con "Ahora no" queda el aviso de versión.
    const cambios = plan.sesiones.map(s => SESION.sustituirExcluidos(s, datos, ctx.workouts || []).cambios);
    const porMotivo = m => [...new Set([].concat(...cambios).filter(c => c.motivo === m).map(c => c.de))];
    const excluidos = porMotivo('lesion');
    const preguntarLesion = excluidos.length > 0 && g.ahoraNo !== PLAN.VERSION_MOTOR;
    // DEC-070: cambiar lo que no quiere no regenera solo. Se pregunta si el plan trae un excluido o si algo volvió a permitirse; "Ahora no" calla hasta que la lista cambie.
    const noQuiere = porMotivo('preferencia'), vuelven = PLAN.exclusionesRetiradas(g, datos).map(id => CATALOGO.variantePorId(id)).filter(Boolean).map(v => v.nombre);
    const preguntarExclusion = (noQuiere.length > 0 || vuelven.length > 0) && g.ahoraNoExcluidos !== PLAN.claveExcluidos(datos);
    const preguntar = preguntarLesion || preguntarExclusion;
    const motivos = [preguntarLesion ? `Tu plan tiene ejercicios que ahora se evitan por tu lesión: ${enLista(excluidos)}.` : '', preguntarExclusion && noQuiere.length ? `Tu plan tiene ejercicios que excluiste: ${enLista(noQuiere)}.` : '', preguntarExclusion && vuelven.length ? `Volviste a permitir: ${enLista(vuelven)}.` : ''].filter(Boolean);
    const porLesion = g.cambioPorLesion;
    const dias = { elegido, siguiente, semana, cambios, pidenMasTiempo, sugerencias: ctx.sugerencias || [], conHistorial: (ctx.workouts || []).length > 0, aceptada: i => PLAN.aceptacionVigente(g, datos, i) };
    return `
      <div id="cielo-dia">${htmlCielo(plan.sesiones[elegido], elegido, semana, enDescarga)}</div>
      ${ctx.dolor || ''}
      ${ctx.sesionEnCurso ? '<div class="card card-aviso"><h3>Tienes una sesión sin terminar</h3><p>Lo que registraste está guardado.</p><button class="gran med" id="btn-reanudar">Reanudar sesión</button></div>' : ''}
      ${semana.completa && !ctx.sesionEnCurso ? `<div class="card card-aviso"><h3>Semana completa</h3><p>Entrenaste los ${semana.dias.length} días${semana.cimas === semana.dias.length ? ' y llegaste a todas las cimas' : ''}. Ahora descansa.</p></div>` : ''}
      ${porLesion ? `<div class="card card-aviso"><h3>Tu plan cambió por tu lesión de ${lesiones(porLesion.zonas)}</h3><ul>${porLesion.salen.length ? `<li>Salen: ${enLista(porLesion.salen)}.</li>` : ''}${porLesion.entran.length ? `<li>Entran: ${enLista(porLesion.entran)}.</li>` : ''}</ul><p class="help">Tus series registradas no se borran.</p><div class="btn-row"><button class="btn btn-primary" data-entendido>Entendido</button></div></div>` : ''}
      ${preguntar ? `<div class="card card-aviso"><h3>¿Quieres regenerar tu plan?</h3>${motivos.map(x => `<p>${x}</p>`).join('')}<p class="help">Si lo regeneras, tus series registradas no se borran; la rutina puede cambiar y se pierden las sesiones que aceptaste con faltantes. Si respondes "Ahora no", ${excluidos.length || noQuiere.length ? 'al entrenar solo se cambian (o se omiten) esos ejercicios' : 'tu plan sigue como está'}.</p><div class="btn-row"><button class="btn btn-primary" data-aplicar-version>Regenerar</button><button class="btn" data-ahora-no>Ahora no</button></div></div>` : ''}
      ${estado.versionNueva && !preguntar ? `<div class="card card-aviso"><p>Hay una versión nueva del generador. Tu plan sigue como está hasta que decidas aplicarla.</p><div class="btn-row"><button class="btn btn-primary" data-aplicar-version>Aplicar la versión nueva</button></div></div>` : ''}
      ${htmlAviso(aviso)}
      ${htmlDescarga(ctx.avisoDescarga)}
      ${avisos.length ? `<details class="card"><summary><h3>Avisos del plan (${avisos.length})</h3></summary><ul>${avisos.map(x => `<li>${esc(x)}</li>`).join('')}</ul></details>` : ''}
      <div class="dias" role="group" aria-label="Días del plan">${plan.sesiones.map((x, i) => `<button type="button" data-toggle-day="${i}" aria-expanded="${i === elegido}" aria-controls="day-body-${i}"><b>${esc(tituloDe(x.nombre).split(' (')[0])}</b><span>${semana.dias[i] === 1 ? 'Hecho' : semana.dias[i] ? 'A medias' : i === siguiente ? 'Siguiente' : esc(diaDe(x.nombre))}</span></button>`).join('')}</div>
      ${plan.sesiones.map((x, i) => htmlSesion(x, i, dias)).join('')}
      <div class="card plegables">
        <details><summary>Cuándo subir de peso y cuándo descansar</summary><ul>
          <li><b>Intensidad:</b> ${esc(TEXTOS.intensidad())} ${cite(TEXTOS.fuentesDeTextos(datos, 'intensidad'))}</li>
          <li><b>Progresión:</b> ${esc(TEXTOS.progresion())} ${cite(TEXTOS.fuentesDeTextos(datos, 'progresion'))}</li>
          <li><b>Descarga:</b> ${esc(TEXTOS.descarga())} ${cite(TEXTOS.fuentesDeTextos(datos, 'descarga'))}</li>
        </ul></details>
        <details><summary>Series semanales por grupo muscular</summary>
          <table><tr><th>Músculo</th><th class="num">Tu plan</th><th class="num">Meta</th></tr>${filasSemana}</table>
          <p class="help">Una serie directa cuenta 1 y una indirecta, 0,5.</p></details>
        <details><summary>Cardio: ${cardio.minutosSemana} min por semana</summary>
          <p><b>${cardio.minutosSemana} min por semana, en ${cardio.sesiones} sesiones o más</b> (por ejemplo, ${cardio.sesiones} de ${cardio.minutos} min)</p>
          <p>${esc(cardio.tipo)}</p>
          ${cardio.aviso && cardio.salud !== 'condicion' ? `<p><b>${esc(cardio.aviso)}</b></p>` : ''}
          <p class="muted">${esc(cardio.regla)} ${cite(cardio.fuentes)}</p></details>
        <details><summary>Sobre este plan</summary>
          <p class="muted">Generado el ${esc(g.creadoEn)} (generador ${esc(g.versionMotor)}). No cambia solo: se regenera cuando cambias el tiempo, los días, el objetivo, el nivel, la división, los rezagados, los prioritarios, las lesiones, el remo con barra o la bandera de salud, o cuando lo pides. Si cambias los ejercicios que no quieres, te pregunta antes.</p>
          <button class="seg" data-regenerar>Regenerar el plan</button></details>
      </div>
      ${cardio.salud === 'condicion' ? `<div class="card card-aviso"><h3>Antes de hacer cardio</h3><p>${esc(cardio.aviso)}</p></div>` : ''}
      <div class="lienzo">${TUTORIAL.boton('entreno')}</div>`;
  }

  return { htmlEntreno, htmlCielo, avisosDelPlan };
});
