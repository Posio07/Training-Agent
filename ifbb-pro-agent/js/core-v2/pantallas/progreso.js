/* Núcleo del generador · núcleo v2 (B-039, paso 3.8). Pantalla de PROGRESO POR VARIANTE del núcleo nuevo: lo único de la pestaña Progreso que cambia con el registro por
 * variante (el `exerciseId` de cada serie es el id de la variante): la sección "Fuerza" (selector de variante y gráfico del top set) y las "Sesiones registradas"
 * (historial con editor de series). Copiado y adaptado de `app.js` (`strengthSection`, `strengthChart`, `htmlSessionHistory`, `wireSessionHistory`), que se borra en el
 * corte. El peso, las medidas y el gráfico de peso NO cambian y se quedan en `app.js` (no se copian): `app.js` monta esta sección
 * dentro de su pestaña Progreso. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../../sessionStore.js'), require('../catalogo.js'), require('../cierre.js'), require('../../cumbre/escenas.js'), require('./comun.js'), require('./editor.js'), require('./logros.js'));
  else root.CORE_V2_PROGRESO = factory(root.SESSION_STORE, root.CORE_V2_CATALOGO, root.CORE_V2_CIERRE, root.CUMBRE_ESCENAS, root.CORE_V2_COMUN, root.CORE_V2_EDITOR, root.CORE_V2_LOGROS_PANTALLA);
})(typeof self !== 'undefined' ? self : this, function (SS, CATALOGO, CIERRE, ESCENAS, COMUN, EDITOR, LOGROS) {
  'use strict';
  const { esc, n1, icon } = COMUN;
  const { setEditorHtml, wireSetEditor } = EDITOR;
  const fmtDate = iso => { const d = new Date(iso + 'T00:00:00'); return isNaN(d) ? iso : d.toLocaleDateString('es', { day: 'numeric', month: 'short', year: 'numeric' }); };
  const fechaCorta = iso => { const d = new Date(iso + 'T00:00:00'); return isNaN(d) ? String(iso || '') : d.toLocaleDateString('es', { day: 'numeric', month: 'short' }); };
  const num = v => String(Math.round((Number(v) || 0) * 100) / 100).replace('.', ',');
  const LIMITE_HISTORIAL = 30;

  /* ---------- Fuerza por variante ---------- */

  // Variantes con series registradas (de más a menos recientes), con su nombre del catálogo (si la fila es de una variante que ya no existe, el nombre guardado).
  function variantesRegistradas(workouts) {
    const vistas = new Map();
    (workouts || []).forEach(w => {
      if (!w.exerciseId) return;
      const antes = vistas.get(w.exerciseId);
      if (!antes || (w.date || '') >= antes.fecha) vistas.set(w.exerciseId, { id: w.exerciseId, nombre: (CATALOGO.variantePorId(w.exerciseId) || { nombre: w.exercise || w.exerciseId }).nombre, fecha: w.date || '' });
    });
    return [...vistas.values()].sort((a, b) => b.fecha.localeCompare(a.fecha) || a.nombre.localeCompare(b.nombre));
  }

  // Un punto por día: el top set o, si no hubo, la serie más pesada (como en app.js), solo de ESA variante.
  function puntosDeFuerza(workouts, varianteId) {
    const porDia = {};
    (workouts || []).filter(w => w.exerciseId === varianteId).forEach(w => { (porDia[w.date] = porDia[w.date] || []).push(w); });
    return Object.keys(porDia).sort().map(date => {
      const series = porDia[date];
      const mejor = series.find(s => s.setType === 'top') || series.slice().sort((a, b) => b.weight - a.weight)[0];
      return { date, weight: mejor.weight, reps: mejor.reps, short: series.some(s => s.short) };
    });
  }

  function graficoFuerza(points, unit) {
    const W = 340, H = 160, L = 36, R = 8, T = 10, B = 24;
    const xs = points.map(p => new Date(p.date + 'T00:00:00').getTime());
    const ys = points.map(p => p.weight);
    const x0 = Math.min(...xs), x1 = Math.max(...xs, x0 + 7 * 86400000);
    const yMin = Math.min(...ys) - 2.5, yMax = Math.max(...ys) + 2.5;
    const X = x => L + (x - x0) / (x1 - x0) * (W - L - R);
    const Y = y => T + (yMax - y) / (yMax - yMin) * (H - T - B);
    const path = points.map((p, i) => `${i ? 'L' : 'M'}${X(xs[i]).toFixed(1)},${Y(ys[i]).toFixed(1)}`).join(' ');
    const dots = points.map((p, i) => `<circle class="${p.short ? 'dot-short' : 'dot'}" cx="${X(xs[i]).toFixed(1)}" cy="${Y(ys[i]).toFixed(1)}" r="3.5"><title>${fmtDate(p.date)}: ${n1(p.weight)} ${esc(unit)} × ${p.reps}${p.short ? ' (sesión de X min)' : ''}</title></circle>`).join('');
    const ticks = [yMin + 1, (yMin + yMax) / 2, yMax - 1].map(v => `<text x="${L - 4}" y="${Y(v) + 3}" text-anchor="end">${n1(v)}</text>`).join('');
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Evolución del top set">
      <line class="axis" x1="${L}" y1="${T}" x2="${L}" y2="${H - B}"/><line class="axis" x1="${L}" y1="${H - B}" x2="${W - R}" y2="${H - B}"/>
      ${ticks}<path class="line" pathLength="100" d="${path}"/>${dots}
      <text x="${L}" y="${H - 6}">${fmtDate(points[0].date)}</text><text x="${W - R}" y="${H - 6}" text-anchor="end">${fmtDate(points[points.length - 1].date)}</text>
    </svg>`;
  }


  // Cuánto subió cada variante desde su primera sesión, de la que más subió (en proporción) a la que menos. El peso corporal no entra: ahí el número puede ser ayuda (DEC-054).
  function cambiosDeFuerza(workouts) {
    return variantesRegistradas(workouts).filter(v => !(CATALOGO.variantePorId(v.id) || {}).pesoCorporal).map(v => {
      const puntos = puntosDeFuerza(workouts, v.id), primero = puntos[0].weight, ultimo = puntos[puntos.length - 1].weight;
      return Object.assign({}, v, { puntos, primero, ultimo, cambio: Math.round((ultimo - primero) * 100) / 100 });
    }).sort((a, b) => (b.primero ? b.cambio / b.primero : 0) - (a.primero ? a.cambio / a.primero : 0) || b.fecha.localeCompare(a.fecha));
  }
  const VISIBLES = 5; // ejercicios a la vista antes de "Ver todos"

  // Arriba de Progreso: cuántos ejercicios subieron y la cresta del elegido. `semana`: el número de semana, para el compañero.
  function htmlFuerza(workouts, varianteId, unit = 'kg', semana = 1, todos = false) {
    const lista = cambiosDeFuerza(workouts), otras = variantesRegistradas(workouts).filter(v => !lista.some(x => x.id === v.id));
    if (!lista.length) {
      const titulo = '<h2 class="tit">Tu primera huella será hoy</h2><p class="fuerte">Con dos sesiones del mismo ejercicio empieza tu gráfica de fuerza.</p>', comp = { mov: 'saluda', cara: 'neutro' };
      return { cabeza: ESCENAS.tresD() ? ESCENAS.cielo({ alto: 330, semana, comp, texto: titulo, tres: { lugar: 'carpa', libre: 140 }, alt: 'Tu compañero en el campamento' }) : `<div class="lomo">${titulo}${ESCENAS.cresta([{ weight: 0 }], { n: () => '', alt: 'Tu compañero al pie de la montaña', desde: '', hasta: '', semana, comp })}</div>`, detalle: '' };
    }
    const f = lista.find(v => v.id === varianteId) || lista[0], subieron = lista.filter(v => v.cambio > 0).length, p = f.puntos;
    const conCorta = p.some(x => x.short), titulo = subieron ? `Ya levantas más en ${subieron} de ${lista.length} ${lista.length === 1 ? 'ejercicio' : 'ejercicios'}` : 'Esta es tu base';
    const texto = `<h2 class="tit">${titulo}</h2><p class="fuerte lomo-nombre">${esc(f.nombre)}</p>
      <p class="cifra lomo-cifra">${f.cambio > 0 ? `+${num(f.cambio)}` : num(f.ultimo)} ${esc(unit)}</p>
      <p class="fuerte">${p.length < 2 ? 'Completa dos sesiones con esta variante para ver tu evolución de fuerza.' : f.cambio ? `De ${num(f.primero)} a ${num(f.ultimo)} ${esc(unit)} en ${p.length} sesiones` : `Mismo peso en ${p.length} sesiones`}</p>`;
    const c = { n: num, alt: `${f.nombre}: de ${num(f.primero)} a ${num(f.ultimo)} ${unit} en ${p.length} ${p.length === 1 ? 'sesión' : 'sesiones'}`, desde: fechaCorta(p[0].date), hasta: fechaCorta(p[p.length - 1].date), semana, comp: f.cambio > 0 ? { mov: 'flexiona', cara: 'orgullo', asa: 0.6 } : { mov: 'mira', cara: 'neutro' } };
    const cabeza = ESCENAS.tresD()
      ? ESCENAS.cielo({ alto: 430, semana, comp: c.comp, texto, alt: c.alt, tres: { lugar: 'cresta', libre: 205, pesos: p.map(x => x.weight), n: num, desde: esc(c.desde), hasta: esc(c.hasta) } })
      : `<div class="lomo">${texto}${ESCENAS.cresta(p, c)}</div>`;
    const orden = [f, ...lista.filter(v => v !== f)];
    const detalle = `<div class="card"><h3>Fuerza por ejercicio</h3><div id="fuerza-variantes">${orden.slice(0, todos ? orden.length : VISIBLES).map(v => `<button class="fz" data-variante="${esc(v.id)}" aria-pressed="${v === f}"><b>${esc(v.nombre)}</b><span class="cifra${v.cambio > 0 ? ' sube' : ''}">${v.puntos.length < 2 ? '1 sesión' : v.cambio ? `${v.cambio > 0 ? '+' : '−'}${num(Math.abs(v.cambio))} ${esc(unit)}` : 'sin cambio'}</span><small>${num(v.primero)}${v.puntos.length > 1 ? ` → ${num(v.ultimo)}` : ''} ${esc(unit)}</small>${CATALOGO.evidenciaPorVerificar(v.id) ? `<span class="ver">${icon('lupa')}Evidencia por verificar</span>` : ''}</button>`).join('')}</div>
      ${orden.length > VISIBLES ? `<button class="liso" data-fuerza-todos>${todos ? 'Ver menos' : `Ver los ${orden.length}`}</button>` : ''}
      ${otras.length ? `<p class="help">Sin gráfica, porque el peso que anotas puede ser ayuda: ${esc(otras.map(v => v.nombre).join(', '))}.</p>` : ''}
      ${p.length > 1 ? `<details><summary>Gráfica con fechas</summary>${graficoFuerza(p, unit)}<p class="help">${conCorta ? 'Marca hueca: sesión corta, la que armaste con «Rutina corta». ' : ''}El progreso es de cada variante: si cambias de variante, empieza su propia línea.</p></details>` : ''}</div>`;
    return { cabeza, detalle };
  }

  // Las últimas ocho semanas: un triángulo por sesión, lleno si llegó a la cima y a medias si quedó a medias (DEC-058).
  function htmlSemanas(sesiones, hoy) {
    const l = CIERRE.ultimasSemanas(sesiones, hoy, 8), total = (sesiones || []).filter(s => s.setsDone > 0 && CIERRE.parteDe(s) === 1).length, alto = Math.max(3, ...l.map(s => s.partes.length));
    if (!l.some(s => s.partes.length)) return '';
    const tri = (v, i) => { const y = alto * 13 + 8 - i * 13; return `${v ? `<path d="M3 ${y}L${3 + 14 * v} ${y - 15 * v}L${31 - 14 * v} ${y - 15 * v}L31 ${y}Z" fill="#ff8a4c"/>` : ''}<path d="M3 ${y}L17 ${y - 15}L31 ${y}Z" fill="none" stroke="${v ? '#ffc58f' : '#41707b'}" stroke-width="2" stroke-linejoin="round"/>`; };
    return `<div class="card"><h3>${total} ${total === 1 ? 'cima' : 'cimas'}</h3><div class="sems">${l.map((s, i) => `<div${i === l.length - 1 ? ' class="hoy"' : ''}><svg viewBox="0 0 34 ${alto * 13 + 12}" aria-hidden="true">${(s.partes.length ? s.partes : [0]).map(tri).join('')}</svg><span>${i === l.length - 1 ? 'Hoy' : s.numero}</span><span class="oculto">: ${s.partes.length} sesiones</span></div>`).join('')}</div><p class="help">Una columna por semana y un triángulo por sesión.${l.some(s => s.partes.some(v => v < 1)) ? ' Los que están a medias son sesiones que no terminaste: también cuentan como entrenamiento.' : ''}</p></div>`;
  }

  /* ---------- Historial de sesiones ---------- */

  // Las primeras sesiones a la vista y las demás en un plegable, que queda abierto mientras se usa.
  const plegar = (filas, e) => filas.slice(0, VISIBLES).join('') + (filas.length > VISIBLES ? `<details class="hist-mas"${e.anterioresAbiertas ? ' open' : ''}><summary>Ver ${filas.length - VISIBLES} anteriores</summary>${filas.slice(VISIBLES).join('')}</details>` : '');

  // `estado`: { editandoId (fila en edición), abiertaId (sesión desplegada), sesionActivaId (la sesión en curso no se lista) }.
  function htmlHistorial(perfil, estado) {
    const e = estado || {};
    const lista = SS.listSessions(perfil.workouts || [], perfil.sessions || [], e.sesionActivaId || null);
    const unit = perfil.data.plateUnit || 'kg';
    if (!lista.length) return '<div class="card"><h3>Sesiones registradas</h3><p class="muted">Todavía no has registrado ninguna sesión.</p></div>';
    const fila = w => {
      const id = SS.rowId(w);
      const etiqueta = { top: 'Top set', backoff: 'Back-off', normal: `Serie ${w.setNumber}` }[w.setType] || `Serie ${w.setNumber}`;
      if (e.editandoId === id) return `<li class="hist-row editing"><div class="muted">${esc(w.exercise)} · ${esc(etiqueta)}</div>${setEditorHtml('hist', id, w.weight, w.reps, unit, COMUN.queAnotar(CATALOGO.variantePorId(w.exerciseId)))}</li>`;
      return `<li class="hist-row"><button class="btn btn-ghost" data-hist-edit="${esc(id)}" aria-label="Editar o borrar: ${esc(w.exercise)}, ${esc(etiqueta)}"><b>${esc(w.exercise)}</b> · ${esc(etiqueta)} · ${num(w.weight)} ${esc(unit)} × ${esc(w.reps)}${w.editedAt ? ' <span class="muted">(editada)</span>' : ''}</button></li>`;
    };
    return `<div class="card"><h3>Sesiones registradas</h3>
      <p class="help">Toca una serie para corregir su peso o repeticiones, o para borrarla.</p>
      ${plegar(lista.slice(0, LIMITE_HISTORIAL).map(x => `<details class="hist-session" data-sid="${esc(x.sessionId)}"${x.sessionId === e.abiertaId || x.rows.some(r => SS.rowId(r) === e.editandoId) ? ' open' : ''}>
        <summary>${fmtDate(x.date)} · ${esc(x.dayName)} · ${x.rows.length} series${x.status === 'sin_estado' ? ' <span class="muted">(sin estado)</span>' : ''}</summary>
        <ul class="hist-rows">${x.rows.length ? x.rows.map(fila).join('') : '<li class="muted">Sin series.</li>'}</ul>
      </details>`), e)}
      ${lista.length > LIMITE_HISTORIAL ? `<p class="muted">Se muestran las ${LIMITE_HISTORIAL} sesiones más recientes.</p>` : ''}
    </div>`;
  }

  /* ---------- Montaje ---------- */
  // `ctx`: { perfil() → el perfil activo, guardar(), ahora(), reloj(), aviso(texto), confirmar(mensaje, opciones) → promesa, sesionActivaId() → id o null,
  //          cabeza() → el elemento donde va la cresta, o null }.
  function montarProgreso(raiz, ctx) {
    let varianteId = null, editandoId = null, abiertaId = null, todos = false, anterioresAbiertas = false;
    function render() {
      const p = ctx.perfil();
      if (!p) { raiz.innerHTML = '<div class="empty"><p>Abre un perfil para ver su progreso.</p></div>'; return; }
      const fuerza = htmlFuerza(p.workouts, varianteId, p.data.plateUnit || 'kg', CIERRE.semana(p.sessions, [], ctx.ahora()).numero, todos);
      raiz.innerHTML = `${LOGROS.htmlDeSemana(p, ctx.ahora(), ctx.enPausa(p))}${fuerza.detalle}${htmlSemanas(p.sessions, ctx.ahora())}${LOGROS.htmlDeMedallas(p)}${htmlHistorial(p, { editandoId, abiertaId, anterioresAbiertas, sesionActivaId: ctx.sesionActivaId() })}`;
      LOGROS.conectar(raiz, p, ctx.ahora(), ctx.enPausa(p));
      const cabeza = ctx.cabeza && ctx.cabeza(); // la cresta va arriba de toda la pantalla, que la pone app.js
      if (cabeza) { cabeza.innerHTML = fuerza.cabeza; ESCENAS.animar(); }
      raiz.querySelectorAll('[data-variante]').forEach(b => b.onclick = () => { varianteId = b.dataset.variante; render(); if (cabeza) cabeza.scrollIntoView({ block: 'end', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); });
      const ver = raiz.querySelector('[data-fuerza-todos]'); if (ver) ver.onclick = () => { todos = !todos; render(); };
      raiz.querySelectorAll('.hist-session').forEach(d => d.ontoggle = () => { if (d.open) abiertaId = d.dataset.sid; else if (abiertaId === d.dataset.sid) abiertaId = null; });
      const mas = raiz.querySelector('.hist-mas'); if (mas) mas.ontoggle = () => { anterioresAbiertas = mas.open; };
      raiz.querySelectorAll('[data-hist-edit]').forEach(b => b.onclick = () => { editandoId = b.dataset.histEdit; render(); });
      if (!editandoId) return;
      const id = editandoId;
      wireSetEditor(raiz, {
        onSave: vals => {
          const r = SS.editRow(p.workouts || [], id, vals, ctx.reloj());
          if (r.ok) { p.updatedAt = ctx.ahora(); ctx.guardar(); editandoId = null; render(); }
          return r;
        },
        onDelete: () => {
          const r = SS.deleteRow(p.workouts || [], p.sessions = p.sessions || [], id, ctx.reloj());
          if (!r.ok) { ctx.aviso(r.error); return; }
          p.updatedAt = ctx.ahora(); ctx.guardar(); editandoId = null; ctx.aviso('Serie borrada'); render();
        },
        onCancel: () => { editandoId = null; render(); },
      }, ctx);
    }
    render();
    return { render };
  }

  return { variantesRegistradas, puntosDeFuerza, htmlFuerza, htmlHistorial, montarProgreso };
});
