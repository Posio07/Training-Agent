/* Interfaz. Los perfiles se guardan en localStorage del dispositivo (nunca salen
 * del teléfono) y se pueden exportar/importar en JSON.
 *
 * El plan de entrenamiento, el formulario del perfil, la sesión y el progreso por
 * variante los pinta el núcleo nuevo (`js/core-v2/pantallas/`), que este archivo
 * monta; acá se quedan los perfiles, la dieta, las medidas, los suplementos, el
 * progreso de peso y medidas, y las fuentes (B-047). Son cuatro pestañas (DEC-058).
 *
 * El almacenamiento es el de `core-v2/almacen.js`: clave nueva y sin migración
 * (DEC-032 y DEC-023). Los datos de la app anterior (`ifbb-agent:v1`) quedan en el
 * dispositivo, ignorados, hasta que un PR aparte los borre (B-046). */
(function () {
  'use strict';

  const ALMACEN = window.CORE_V2_ALMACEN;
  const MONTAJE = window.CORE_V2_MONTAJE;
  const SESION_PANTALLA = window.CORE_V2_SESION_PANTALLA;
  const SS = window.SESSION_STORE;
  const CIERRE = window.CORE_V2_CIERRE;
  const ESCENAS = window.CUMBRE_ESCENAS;
  const GUIA = window.CORE_V2_GUIA;
  const TUTORIAL = window.CORE_V2_TUTORIAL;
  const ROPA = window.CUMBRE_ROPA, VESTUARIO = window.CORE_V2_VESTUARIO;
  const $ = sel => document.querySelector(sel);
  const view = $('#view');

  /* ---------- Estado y persistencia ---------- */
  // La fecha de HOY en el teléfono, no en UTC (DEC-041): al oeste de Greenwich, una sesión de la noche quedaba con la fecha de mañana.
  const todayIso = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  // El almacenamiento, sin lógica propia: la clave, la forma y el guardado con aviso salen de core-v2/almacen.js.
  const state = ALMACEN.cargar(storageOrNull());
  const save = ALMACEN.guardador(storageOrNull(), state, msg => toast(msg));
  let ui = { tab: 'profiles', editingId: null, medidasAbiertas: false };

  // localStorage si el navegador lo permite; si no, un almacenamiento en memoria (la app sigue funcionando sin guardar).
  function storageOrNull() {
    try { localStorage.setItem('__probe', '1'); localStorage.removeItem('__probe'); return localStorage; }
    catch (e) { const mem = {}; return { getItem: k => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: k => { delete mem[k]; } }; }
  }
  const active = () => ALMACEN.activo(state);
  let deferredPrompt = null; // la instalación que ofrece el navegador (ver PWA)
  // El plan de nutrición y medidas de un perfil, con el ajuste de calorías que aceptó (DEC-056).
  const planDe = p => ENGINE.buildPlan(p.data, todayIso(), AJUSTE_DIETA.estado(p).kcal, PESO.reciente(p.log, todayIso()));

  /* ---------- Utilidades ---------- */
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const n1 = v => (Math.round(v * 10) / 10).toLocaleString('es');
  const n0 = v => Math.round(v).toLocaleString('es');
  const n2 = v => (Math.round(v * 100) / 100).toLocaleString('es', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const icon = (name, cls) => `<svg class="icon${cls ? ' ' + cls : ''}" aria-hidden="true"><use href="#icon-${name}"></use></svg>`;

  const semanaDe = p => CIERRE.semana(p.sessions || [], p.planGuardado.plan.sesiones.map(s => s.nombre), todayIso());
  const FASE = { cut: 'Definición', bulk: 'Volumen', maintain: 'Mantenimiento' };
  const fmtDate = iso => { const d = new Date(iso + 'T00:00:00'); return isNaN(d) ? iso : d.toLocaleDateString('es', { day: 'numeric', month: 'short', year: 'numeric' }); };
  const cite = ids => (Array.isArray(ids) ? ids : [ids]).map(id => `<span class="cite" title="${esc(KNOWLEDGE.SOURCES[id] ? KNOWLEDGE.SOURCES[id].short : id)}">${esc(id)}</span>`).join('');

  let toastTimer;
  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
  }

  /* Modal de confirmación con botones a medida (en vez de confirm() nativo,
   * para poder rotular "Recalcular"/"Cancelar" como pide la Fase 6). */
  function confirmModal(message, { confirmLabel = 'Continuar', cancelLabel = 'Cancelar' } = {}) {
    return new Promise(resolve => {
      const root = document.createElement('div');
      root.className = 'modal-overlay';
      root.innerHTML = `<div class="modal-card" role="dialog" aria-modal="true">
        <p>${esc(message)}</p>
        <div class="btn-row">
          <button class="btn" id="modal-cancel">${esc(cancelLabel)}</button>
          <button class="btn btn-primary" id="modal-confirm">${esc(confirmLabel)}</button>
        </div>
      </div>`;
      document.body.appendChild(root);
      const close = ok => { document.removeEventListener('keydown', tecla, true); root.remove(); resolve(ok); }, abierto = Date.now();
      const tecla = e => { // Escape cancela y el foco no sale del diálogo
        if (e.key === 'Escape') { e.stopImmediatePropagation(); close(false); return; }
        if (e.key !== 'Tab') return;
        const [a, z] = ['#modal-cancel', '#modal-confirm'].map(s => root.querySelector(s)), f = document.activeElement;
        if (!root.contains(f) || (e.shiftKey && f === a)) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && f === z) { e.preventDefault(); a.focus(); }
      };
      document.addEventListener('keydown', tecla, true);
      root.querySelector('#modal-cancel').focus(); // si no, un segundo Enter repite el botón de atrás
      root.querySelector('#modal-cancel').onclick = () => close(false);
      root.querySelector('#modal-confirm').onclick = () => close(true);
      root.addEventListener('click', e => { if (e.target === root && Date.now() - abierto > 600) close(false); }); // el segundo toque de un doble toque no lo cierra (DEC-074)
    });
  }

  /* ---------- Navegación ---------- */
  const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Cuatro pestañas (DEC-058): Entreno (plan), Progreso, Dieta y Perfil. El formulario de datos y las fuentes se abren desde Perfil.
  const PESTANA_DE = { data: 'profiles', ropa: 'profiles' };
  document.querySelectorAll('.tab').forEach(b => b.addEventListener('click', () => go(b.dataset.tab)));
  // El ícono de la pestaña a la que llegas da una vuelta: 16 cuadros dibujados antes en Blender.
  function girar(b) {
    const i = b.querySelector('.i3'), t0 = performance.now(), paso = t => { const u = Math.max(0, Math.min(1, (t - t0) / 620)), k = Math.round((1 - (1 - u) ** 3) * 16) % 16; i.style.backgroundPosition = `${((k % 4) * 100) / 3}% ${(Math.floor(k / 4) * 100) / 3}%`; if (u < 1) requestAnimationFrame(paso); };
    if (!prefersReducedMotion()) requestAnimationFrame(paso);
  }
  let llegaTimer;
  function llega() { view.classList.remove('llega'); void view.offsetWidth; view.classList.add('llega'); clearTimeout(llegaTimer); llegaTimer = setTimeout(() => view.classList.remove('llega'), 400); }
  function go(tab) {
    ui.tab = tab;
    const apply = () => {
      const actual = PESTANA_DE[tab] || tab;
      document.querySelectorAll('.tab').forEach(b => { const a = b.dataset.tab === actual; if (a && !b.classList.contains('active')) girar(b); b.classList.toggle('active', a); if (a) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
      render();
      window.scrollTo({ top: 0 });
    };
    // Fundido corto entre pestañas con la View Transitions API; si el
    // navegador no la soporta (o el usuario pide menos movimiento), el
    // cambio es instantáneo, sin fallback animado propio.
    // Con 3D no hace falta: la cámara vuela y las tarjetas suben (`llega`).
    if (ESCENAS.tresD()) { apply(); llega(); } else if (document.startViewTransition && !prefersReducedMotion()) {
      // Si la transición se aborta (recarga, pestaña oculta) la promesa se rechaza: se ignora, el cambio igual se aplica.
      const vt = document.startViewTransition(apply);
      [vt.ready, vt.finished, vt.updateCallbackDone].forEach(pr => pr && pr.catch && pr.catch(() => {}));
    } else apply();
  }

  // El mundo 3D es el del día que sigue (DEC-059): así la cámara vuela entre las pestañas de un mismo perfil.
  function mundoDe(p) {
    const dias = p.planGuardado.plan.sesiones, sem = semanaDe(p), i = SS.siguienteDia(p.workouts || [], p.sessions || [], dias.map(x => x.nombre)), d = dias[i];
    return { clave: `${p.id}|${p.planGuardado.id}`, dia: i, semana: sem.numero, tramos: d.ejercicios.map(e => e.series), hechas: Math.round((sem.dias[i] || 0) * d.series) };
  }
  function render() {
    const p = active(); if (p) ESCENAS.fijarMundo(mundoDe(p));
    ROPA.usar(p && p.ketti); // DEC-067: cada perfil viste a Ketti a su gusto
    ({ profiles: renderProfiles, ropa: renderRopa, data: renderData, plan: renderPlan, progress: renderProgress, diet: renderDiet })[ui.tab]();
    ESCENAS.animar(); tutorialDe(ui.tab, pedidoTutorial); pedidoTutorial = null;
  }
  // DEC-074: la primera vez en cada pestaña, su guía, cuando ya terminó de llegar y si no hay nada más abierto.
  let esperaTutorial, pedidoTutorial = null; // `pedidoTutorial`: el que se pidió desde Perfil, para cuando llegue a su pestaña
  function tutorialDe(tab, pedido) {
    clearTimeout(esperaTutorial);
    esperaTutorial = setTimeout(() => {
      if (ui.tab !== tab || document.hidden || document.querySelector('.modal-overlay, .velo, .velo-hoja, #resume-prompt, .session-mode')) return;
      const p = active(), ver = id => TUTORIAL.primeraVez(id, p, save);
      if (pedido) { TUTORIAL.aPedido(pedido, p, save); return; }
      if (tab === 'plan') { if (!ver('entreno')) ver('dolor'); } else if (tab === 'progress') ver('progreso');
    }, 500);
  }
  // «Ver tutorial»: desde Perfil lleva primero a su pestaña. Los de la sesión y el dolor no tienen pantalla propia y se cuentan ahí mismo.
  document.addEventListener('click', ev => {
    const b = ev.target.closest && ev.target.closest('[data-tutorial]'); if (!b) return;
    const id = b.dataset.tutorial, tab = { entreno: 'plan', progreso: 'progress' }[id];
    if (!tab || ui.tab === tab) { TUTORIAL.aPedido(id, active(), save); return; }
    pedidoTutorial = id; go(tab);
  });

  // Sin perfil, cada pestaña muestra el campamento y el botón para crear el primero.
  function sinPerfil(titulo, texto) {
    view.innerHTML = `${ESCENAS.cielo({ alto: 420, semana: 1, x: 190, escala: 0.95, tres: { lugar: 'carpa', x: 190, escala: 0.9, libre: 30 }, comp: { mov: 'duerme', cara: 'duerme', asa: 0 }, alt: 'Tu compañero duerme en el campamento' })}
      <div class="lienzo"><h2 class="tit">${titulo}</h2><p>${texto}</p><button class="gran" id="btn-new">Crear mi perfil</button></div>`;
    $('#btn-new').onclick = () => { ui.editingId = null; go('data'); };
  }
  // DEC-009: con el tamizaje bloqueando, ni el plan ni la dieta se muestran.
  function enPausa(p, plan) {
    if (!plan.health.blocked) return false;
    view.innerHTML = htmlHealthBlock(plan); wireHealthBlock(p); return true;
  }
  const notaDeSalud = plan => (plan.health.disclaimer ? `<p class="nota lienzo">${esc(plan.health.disclaimer)}</p>` : '');
  // Lo que declaró en Salud y los avisos graves de sus datos (menor de edad, peso muy bajo): se ven en Entreno y en Perfil.
  const graves = plan => plan.metrics.warnings.filter(w => w.level === 'danger');
  const avisosDeSalud = plan => { const l = graves(plan).concat(plan.health.warnings); return l.length ? `<div class="card card-aviso"><h3>Avisos de salud</h3>${alerts(l)}</div>` : ''; };

  /* ---------- Perfil ---------- */
  function renderProfiles() {
    const p = active(), plan = p && planDe(p);
    const items = state.profiles.map(x => {
      const div = KNOWLEDGE.DIVISIONS[x.data.division];
      return `<div class="profile-item ${x.id === state.activeId ? 'active' : ''}" data-id="${x.id}">
        <div>
          <div class="name">${esc(x.data.name)}</div>
          <div class="meta">${esc(div ? div.label : '')} · ${FASE[x.data.goal] || ''} · ${n1(x.data.weightKg)} kg · actualizado ${fmtDate(x.updatedAt)}</div>
        </div>
        <button class="btn" data-act="open">Abrir</button>
      </div>`;
    }).join('');
    const importar = '<button class="btn" id="btn-import">Importar copia</button><input type="file" id="file-import" accept="application/json" hidden>';
    const pie = `<button id="btn-install" class="seg ancho" ${deferredPrompt ? '' : 'hidden'}>Instalar la app en este teléfono</button>`;
    if (!p) {
      view.innerHTML = `${ESCENAS.cielo({ alto: 420, semana: 1, x: 190, escala: 0.95, tres: { lugar: 'carpa', x: 190, escala: 0.9, libre: 30 }, comp: { mov: 'duerme', cara: 'duerme', asa: 0 }, alt: 'Tu compañero duerme en el campamento' })}
        <div class="lienzo"><h2 class="tit">Todavía no hay montaña</h2><p>Crea tu perfil y te armo la primera subida. Todo se guarda solo en este teléfono.</p>
        <button class="gran" id="btn-new">Crear mi perfil</button><div class="btn-row">${importar}</div>${pie}</div>
        <div class="card plegables">${htmlFuentes()}</div>`;
    } else {
      const sem = semanaDe(p).numero, div = KNOWLEDGE.DIVISIONS[p.data.division], hs = plan.health;
      view.innerHTML = `${ESCENAS.cielo({ alto: 236, semana: sem, tres: { lugar: 'carpa', alto: 290 }, comp: { mov: 'saluda', cara: 'neutro', asa: Math.min(1, sem / 10) }, alt: 'Tu compañero saluda en el mirador', texto: `<h2 class="tit" id="active-profile-label">${esc(p.data.name)}</h2><p class="fuerte corto">${FASE[p.data.goal] || ''}${plan.pausaDeficit ? ' en pausa' : ''}, semana ${sem}<br>${esc(div ? div.label : '')}</p>` })}
      <div class="lienzo"><button class="gran med" id="btn-edit">Editar mis datos</button><button class="seg ancho vest-abrir" id="btn-vestir">${ROPA.icono('gorra')}Vestir a Ketti</button></div>
      ${hs.anyCondition ? `<p class="nota lienzo">${esc(hs.disclaimer)}</p>` : ''}
      ${avisosDeSalud(plan)}
      ${hs.blocked || !plan.targets ? '' : htmlTargets(plan)}
      <div class="card plegables">
        <details id="d-perfiles" ${state.profiles.length > 1 ? 'open' : ''}><summary>Perfiles (${state.profiles.length})</summary>
          <p class="help">Puedes guardar varios: tú en distintas fases u otras personas.</p>
          ${items}
          <div class="btn-row btn-row-2"><button class="btn" id="btn-new">Nuevo perfil</button><button class="btn" id="btn-dup">Duplicar este</button></div></details>
        <details id="d-copia"><summary>Copia de seguridad</summary>
          <p class="help">Todo se guarda en este teléfono. La copia no incluye tus datos de salud.</p>
          <div class="btn-row btn-row-2"><button class="btn" id="btn-export">Exportar copia</button>${importar}</div>
          ${hs.blocked || !plan.targets ? '' : '<div class="btn-row"><button class="btn" id="btn-share">Compartir un resumen del plan</button></div>'}
          <div class="btn-row"><button class="btn btn-danger" id="btn-del">Eliminar este perfil</button></div></details>
        ${TUTORIAL.htmlLista()}
        ${GUIA.htmlLista()}
        ${htmlFuentes()}
      </div>
      <div class="lienzo">${pie}<p class="nota">${esc(plan.disclaimer)}</p><p class="nota">Training Agent · datos guardados solo en este dispositivo.</p></div>`;
    }

    $('#btn-new').onclick = () => { ui.editingId = null; go('data'); };
    $('#btn-import').onclick = () => $('#file-import').click();
    $('#file-import').onchange = importJson;
    $('#btn-install').onclick = instalar;
    if (!p) return;
    GUIA.conectarLista();
    view.querySelectorAll('.profile-item').forEach(el => {
      el.querySelector('[data-act="open"]').onclick = () => { state.activeId = el.dataset.id; save(); go('plan'); };
    });
    $('#btn-vestir').onclick = () => go('ropa');
    $('#btn-edit').onclick = () => { ui.editingId = state.activeId; go('data'); };
    $('#btn-dup').onclick = () => {
      const copy = ALMACEN.crearPerfil(Object.assign({}, p.data, { name: p.data.name + ' (copia)' }), { id: uid(), planId: uid(), ahora: todayIso() });
      copy.ketti = p.ketti; state.profiles.push(copy); state.activeId = copy.id; save(); toast('Perfil duplicado'); render();
    };
    $('#btn-export').onclick = exportJson;
    const share = $('#btn-share'); if (share) share.onclick = () => sharePlan(plan, p);
    $('#btn-del').onclick = async () => {
      if (!(await confirmModal(`¿Eliminar el perfil "${p.data.name}" y todo lo que registraste en él? No se puede deshacer.`, { confirmLabel: 'Eliminar', cancelLabel: 'Cancelar' }))) return;
      state.profiles = state.profiles.filter(x => x.id !== p.id);
      state.activeId = state.profiles.length ? state.profiles[0].id : null;
      save(); toast('Perfil eliminado'); render();
    };
  }

  // DEC-067: el vestuario del compañero. Se guarda con cada toque.
  function renderRopa() {
    const p = active(); if (!p) { ui.tab = 'profiles'; renderProfiles(); return; }
    const medallas = window.CORE_V2_LOGROS_PANTALLA.medallasDe(p);
    view.innerHTML = VESTUARIO.html(p.ketti, medallas);
    VESTUARIO.conectar(view, p.ketti, medallas, x => { p.ketti = x; save(); }, () => go('profiles'), toast);
  }

  function exportJson() {
    const p = active(); if (!p) return;
    // DEC-009 (Privacidad): los datos de salud nunca salen del dispositivo.
    const blob = new Blob([JSON.stringify(ENGINE.exportProfile(p), null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `ifbb-agent-${p.data.name.replace(/[^\w-]+/g, '_')}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  function importJson(ev) {
    const file = ev.target.files[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const obj = JSON.parse(reader.result);
        const list = Array.isArray(obj) ? obj : Array.isArray(obj.profiles) ? obj.profiles : [obj];
        let count = 0, droppedHealth = false, cancelled = false, restoredSets = 0, droppedRows = 0;
        list.forEach(item => {
          if (!item || !item.data || !item.data.name) return;
          const errs = ENGINE.validateProfile(item.data);
          if (errs.length) return;
          // DEC-009 (Privacidad): el import nunca pisa un perfil existente (siempre
          // crea uno nuevo) y nunca trae datos de salud; si ya hay un perfil con
          // lesiones declaradas que se parece, se avisa antes de importar.
          const conflicts = ENGINE.localHealthConflicts(state.profiles, item);
          if (conflicts.length && !confirm(`Ya tienes un perfil "${conflicts[0].data.name}" con lesiones declaradas. Este archivo no trae datos de salud (por privacidad no se exportan), así que se va a importar como un perfil NUEVO sin lesiones declaradas. Tu perfil actual no se modifica y conserva sus lesiones. ¿Importar de todos modos?`)) { cancelled = true; return; }
          const newId = uid();
          const prepared = ENGINE.prepareImportedProfile(item, todayIso(), newId);
          droppedHealth = droppedHealth || prepared.droppedHealth;
          const imported = ALMACEN.crearPerfil(prepared.data, { id: newId, planId: uid(), ahora: todayIso() });
          imported.createdAt = prepared.createdAt; imported.updatedAt = prepared.updatedAt;
          imported.log = prepared.log; imported.ketti = ROPA.leer(item.ketti);
          imported.ajusteDieta = { kcal: 0, desde: todayIso() }; // DEC-056: el ajuste no se exporta, así que los pesajes del archivo no dicen cómo va esta dieta
          // B-001: el entrenamiento registrado (series y sesiones, sin dolor) vuelve con el perfil.
          imported.workouts = prepared.workouts; imported.sessions = prepared.sessions;
          restoredSets += prepared.workouts.length; droppedRows += prepared.droppedRows;
          state.profiles.push(imported);
          count++;
        });
        let guardado = true;
        if (count) { state.activeId = state.profiles[state.profiles.length - 1].id; guardado = save(); }
        // B-022: si no se pudo guardar, queda a la vista ese aviso, no el de importado.
        if (guardado) toast(count ? `${count} perfil(es) importado(s)${restoredSets ? ` · ${restoredSets} series restauradas` : ''}${droppedRows ? ` · ${droppedRows} fila(s) dañada(s) no entraron` : ''}${droppedHealth ? ' · se ignoraron los datos de salud del archivo' : ''} · vuelve a llenar Salud en tus datos y tus alergias en Dieta` : cancelled ? 'Importación cancelada' : 'El archivo no contiene perfiles válidos');
        render();
      } catch (e) { toast('Archivo JSON no válido'); }
    };
    reader.readAsText(file);
  }

  /* ---------- Datos (formulario del perfil) ---------- */
  // El formulario y su cableado viven en core-v2/pantallas/perfil.js; acá solo se monta.
  function renderData() { montarNucleo('perfil', ui.editingId); }

  /* ---------- Entreno ---------- */
  function renderPlan() {
    const p = active();
    if (!p) { sinPerfil('Todavía no hay montaña', 'Crea tu perfil y te armo la primera subida.'); return; }
    const plan = planDe(p);
    if (enPausa(p, plan)) return;
    view.innerHTML = '<div id="plan-body"></div>' + avisosDeSalud(plan) + notaDeSalud(plan);
    montarNucleo('plan', null, $('#plan-body')); // lo pinta core-v2/pantallas/entreno.js
  }

  /* ---------- Dieta ---------- */
  function renderDiet() {
    const p = active();
    if (!p) { sinPerfil('Tu dieta sale de tus datos', 'Primero crea tu perfil.'); return; }
    const plan = planDe(p);
    if (enPausa(p, plan)) return;
    if (!plan.nutrition) { view.innerHTML = htmlSinDieta(plan) + notaDeSalud(plan); $('#btn-edit-health').onclick = () => { ui.editingId = p.id; go('data'); }; return; }
    const conComidas = !!plan.targets; // DEC-063: a los menores no se les pide contar lo que comen; las alergias sí las pueden marcar
    view.innerHTML = htmlNutrition(plan, htmlAjusteDieta(p) + htmlCumplimiento(p, plan), semanaDe(p).numero, conComidas ? PANTALLA_COMIDAS.html(p, plan, mealTable(plan.nutrition, plan.input), ctxComidas(p), ui.alergiasAbiertas) : PANTALLA_COMIDAS.htmlAlergias(p, ctxComidas(p), ui.alergiasAbiertas), COMIDAS.hay(COMIDAS.alergiasDe(p.data))) + htmlSenales(p, plan) + htmlSupps(plan, COMIDAS.alergiasDe(p.data).marcadas) + notaDeSalud(plan);
    wireAjusteDieta(p); wireCumplimiento(p); wireSenales(p);
    PANTALLA_COMIDAS.wire(view, p, plan, ctxComidas(p)); $('#d-alergias').ontoggle = e => { if (e.target.id === 'd-alergias') ui.alergiasAbiertas = e.target.open; };
  }
  // Guardar repinta la pestaña sin moverla de sitio ni perder el foco.
  // DEC-072: el día que se está viendo. Al cambiar la fecha del teléfono vuelve a hoy, para no anotar en el día equivocado con la app abierta de ayer.
  let diaComidas = {};
  const verComidas = p => { const hoy = todayIso(); if (diaComidas.hoy !== hoy || diaComidas.perfil !== p.id) diaComidas = { hoy, perfil: p.id, dia: hoy }; return diaComidas; };
  const repintar = () => { const y = window.scrollY; render(); window.scrollTo(0, y); };
  document.addEventListener('visibilitychange', () => { if (!document.hidden && ui.tab === 'diet' && diaComidas.hoy && diaComidas.hoy !== todayIso() && !document.querySelector('.velo-hoja, .modal-overlay')) repintar(); });
  const ctxComidas = p => ({ dia: verComidas(p).dia, hoy: verComidas(p).hoy, cambioElDia: (hoy => () => hoy !== todayIso())(diaComidas.hoy), repintar, diasAbiertos: diaComidas.abiertos, alAbrirDias: si => { diaComidas.abiertos = si; }, verDia: dia => { diaComidas.dia = dia; repintar(); }, esc, n0, cite, aviso: toast, confirmar: confirmModal, guardar: () => { p.updatedAt = todayIso(); save(); const y = window.scrollY, t = $('#d-tolerados'), abierto = t && t.open, f = document.activeElement, dato = f && [...f.attributes].find(a => a.name.startsWith('data-')); render(); if (abierto && $('#d-tolerados')) $('#d-tolerados').open = true; const v = dato && view.querySelector(`[${dato.name}="${dato.value}"]`); if (v && !document.querySelector('.velo-hoja')) v.focus({ preventScroll: true }); window.scrollTo(0, y); } });

  /* ---------- Montaje del núcleo nuevo ----------
   * Perfil, entreno y progreso por variante los pinta core-v2/pantallas/montaje.js.
   * La navegación sigue siendo de esta barra de pestañas: `navegar` traduce el cambio
   * de pantalla que pide el núcleo a la pestaña que le corresponde. */
  function montarNucleo(vista, editandoId, raiz) {
    const destino = raiz || view;
    if (!raiz) destino.innerHTML = '';
    MONTAJE.montar(destino, {
      almacen: state, guardar: save, ahora: todayIso, reloj: () => Date.now(), id: uid, aviso: toast,
      confirmar: (msg, opciones) => confirmModal(msg, opciones),
      vista, editandoId,
      navegar: (v, id) => {
        if (v === 'perfil') { ui.editingId = id; go('data'); }
        else if (v === 'progreso') go('progress');
        else { ui.editingId = null; go('plan'); }
      },
      siguiente: p => SS.siguienteDia(p.workouts || [], p.sessions || [], p.planGuardado.plan.sesiones.map(x => x.nombre)),
      sesionEnCurso: p => sesion.hayEnCurso(p.id), alReanudar: () => sesion.reanudar(), // DEC-042
      cabezaProgreso: () => $('#cabeza-progreso'),
      idEnCurso: () => sesion.idEnCurso(), // también la pausada antes de cerrar la app (DEC-073)
      sesionActivaId: () => { const st = sesion.estado(); return st ? st.sessionId : null; },
      pantallaBloqueo: (destinoRaiz, perfil, salud) => { destinoRaiz.innerHTML = htmlHealthBlock({ health: salud }); wireHealthBlock(perfil); },
      alCambiarDatos: (perfil, antes) => AJUSTE_DIETA.alCambiarDatos(perfil, antes, todayIso()), // DEC-056
      alIniciarSesion: (indice, perfil, minutos) => sesion.iniciar(perfil, indice, minutos),
    });
  }

  /* DEC-009: pantalla de bloqueo cuando el tamizaje lo exige. El motor
   * igual calculó el plan completo (buildPlan es puro); acá se decide no
   * mostrarlo hasta que el usuario marque la autorización médica. */
  function htmlHealthBlock(plan) {
    const h = plan.health;
    const screeningBlocked = !!h.blockReason;
    // Mismo patrón para las dos causas de pausa: advertencia → derivación a un
    // profesional → confirmación explícita. Las lesiones piden la confirmación
    // zona por zona (DEC-011).
    const screeningPart = screeningBlocked ? `
        <p><b>${esc(h.blockReason)}</b></p>
        <p class="muted">Esto no es un diagnóstico: es el resultado del tamizaje previo al ejercicio (ACSM/Riebe 2015) que completaste en tus datos. Si ya consultaste y tienes autorización para entrenar a intensidad vigorosa, márcala para continuar.</p>
        <div class="btn-row"><button class="btn btn-primary" id="btn-medical-clearance">Tengo autorización médica</button></div>` : '';
    // Zonas que se piden de nuevo por haber empeorado (no la primera autorización).
    const reauthZones = ENGINE.zonesPendingReauthorization(h).map(z => KNOWLEDGE.INJURY_LABELS[z] || z);
    const injuryPart = h.injuryBlockReason ? `
        ${reauthZones.length ? `<div class="alert warn">Se pide de nuevo porque registraste dolor o cambiaste el diagnóstico en ${esc(reauthZones.join(', '))}.</div>` : ''}
        <p><b>${esc(h.injuryBlockReason)}</b> ${evTag('E4')}</p>
        <p class="muted">Derivación: un médico o fisioterapeuta puede decirte si puedes entrenar y cómo. La app no reemplaza esa valoración.</p>
        ${h.injuryClearance.pendingZones.map(z => `
        <div class="card card-interior">
          <strong>${esc(KNOWLEDGE.INJURY_LABELS[z] || z)}</strong>
          <p class="muted">¿Un profesional te autorizó a entrenar con esta lesión? Se guarda con la fecha de hoy.</p>
          <button class="btn btn-primary" data-injury-clearance="${esc(z)}">Sí, un profesional me autorizó</button>
        </div>`).join('')}` : '';
    return `${ESCENAS.cielo({ alto: 230, semana: 1, x: 195, escala: 0.9, tres: { lugar: 'mirador', altura: 0.12, libre: 0 }, comp: { mov: 'cuida', cara: 'cuida' }, alt: 'Tu compañero descansa: el plan está en pausa' })}
      <div class="card card-aviso">
        <h2>Plan en pausa</h2>
        ${screeningPart}
        ${injuryPart}
        <div class="btn-row"><button class="btn" id="btn-edit-health">Revisar mis respuestas</button></div>
      </div>`;
  }
  function wireHealthBlock(profile) {
    const med = $('#btn-medical-clearance');
    if (med) med.onclick = () => {
      profile.data.health = profile.data.health || { screening: {}, diabetes: { type: 'none' }, injuries: [] };
      profile.data.health.screening.medicalClearance = true;
      profile.updatedAt = todayIso(); save(); toast('Autorización registrada'); render();
    };
    view.querySelectorAll('[data-injury-clearance]').forEach(btn => btn.onclick = () => {
      const inj = ((profile.data.health && profile.data.health.injuries) || []).find(i => i.zone === btn.dataset.injuryClearance);
      if (!inj) return;
      inj.clearanceDate = todayIso();
      delete inj.clearanceInvalidated;
      profile.updatedAt = todayIso(); save(); toast('Autorización registrada'); render();
    });
    $('#btn-edit-health').onclick = () => { ui.editingId = profile.id; go('data'); };
  }

  function evTag(level) { return `<span class="ev-tag">${esc(level)} · ${level === 'E3' ? 'preprint' : 'heurística'}</span>`; }
  function alerts(list) { return list.map(w => `<div class="alert ${w.level}">${esc(w.text)}${w.evidence ? ' ' + evTag(w.evidence) : ''}</div>`).join(''); }

  // DEC-061: con diabetes, enfermedad renal, embarazo o un trastorno alimentario no hay dieta: se deriva. No hay botón para saltarlo.
  function htmlSinDieta(plan) {
    return `${ESCENAS.cielo({ alto: 230, semana: 1, x: 195, escala: 0.9, tres: { lugar: 'mirador', altura: 0.12, libre: 0 }, comp: { mov: 'saluda', cara: 'neutro' }, alt: 'Tu compañero te acompaña: la dieta la define un profesional' })}
      <div class="card card-aviso" id="sin-dieta">
        <h2>Tu dieta va con un profesional</h2>
        <p>${esc(plan.health.dietBlock.texto)}</p>
        <p>Habla con tu médico y pídele que te refiera a un nutricionista. Puedes seguir registrando tu entrenamiento aquí.</p>
        <div class="btn-row"><button class="btn" id="btn-edit-health">Revisar mis respuestas</button></div>
      </div>`;
  }

  /* DEC-056: la propuesta de ajuste, arriba de la dieta. Solo propone: las calorías cambian cuando el usuario confirma. */
  function htmlAjusteDieta(p) {
    const r = AJUSTE_DIETA.proponer(p, todayIso()), e = AJUSTE_DIETA.estado(p);
    if (r.tipo === 'menor' || r.tipo === 'deficit-en-pausa') return ''; // DEC-061 y DEC-062: ahí las calorías no se ajustan
    const cambio = v => (Math.abs(v) < 0.05 ? 'tu peso no cambia' : `${v < 0 ? 'bajas' : 'subes'} ${n2(Math.abs(v))} kg por semana`);
    const aceptado = e.kcal ? `<p class="help">Tu dieta incluye un ajuste de ${e.kcal > 0 ? '+' : '−'}${n0(Math.abs(e.kcal))} kcal desde el ${fmtDate(e.desde)}.</p><div class="btn-row"><button class="btn" id="ajuste-quitar">Quitar el ajuste</button></div>` : '';
    if (r.tipo === 'propuesta') {
      return `<div class="card card-aviso" id="ajuste-dieta"><h3>Propuesta: ${r.a < r.de ? 'bajar' : 'subir'} de ${n0(r.de)} a ${n0(r.a)} kcal</h3>
        <p>Según tus promedios semanales, ${cambio(r.ritmoKg)}${r.a < r.de ? ': más comida de la que tu meta necesita' : ': menos comida de la que tu meta necesita'}.</p>
        <p class="help">Acéptala solo si comiste lo del plan la mayoría de los días. ${r.a < r.de ? 'Si no, primero cumple el plan 2 semanas.' : 'Las primeras semanas de dieta parte de lo que bajas es agua.'} No cambia nada hasta que confirmes.</p>
        ${r.deficitAlto ? `<div class="alert warn">Tu déficit quedaría en ${n0(r.deficitAlto)} kcal. Para conservar músculo se aconseja no pasar de unas 500.</div>` : ''}
        <div class="btn-row"><button class="btn btn-primary" id="ajuste-aplicar">Revisar y aplicar</button><button class="btn" id="ajuste-ahora-no">Ahora no</button></div>${aceptado}</div>`;
    }
    const texto = {
      'en-ritmo': () => `Vas bien: ${cambio(r.ritmoKg)}. No hace falta cambiar la dieta.`,
      'faltan-pesajes': () => `Para proponerte ajustes necesito ${AJUSTE_DIETA.DIAS_MINIMOS / 7} semanas de pesajes con la dieta actual, ${PESO.PESAJES_POR_SEMANA} por semana o más. Anótalos en Progreso.`,
      'pesaje-viejo': () => 'Tu último pesaje tiene más de una semana. Pésate de nuevo para revisar la dieta.',
      tope: () => `Bajas menos de lo previsto, pero no propongo comer menos: ya estás en el mínimo de la app (${n0(r.de)} kcal). Revisa las porciones o consulta a un nutricionista.`,
      'en-pausa': () => 'Dejaste una propuesta para después. Vuelvo a revisar en una semana.',
      'tope-arriba': () => `Bajas más rápido de lo recomendado y ya comes tu gasto calculado (${n0(r.de)} kcal). Come un poco más y, si sigue, consulta a un médico o nutricionista.`,
      esperar: () => `Bajas más lento de lo previsto, pero todavía es pronto para comer menos: hacen falta ${AJUSTE_DIETA.SEMANAS_PARA_BAJAR} semanas seguidas de pesajes con esta dieta.`,
      'falta-cumplimiento': () => `Bajas más lento de lo previsto. Para saber si toca comer menos, contesta aquí abajo si cumpliste la dieta: llevas ${r.contestados} de ${AJUSTE_DIETA.DIAS_CONTESTADOS_MINIMOS} días.`,
      'sin-cumplir': () => `Bajas más lento de lo previsto, pero la dieta se cumplió cerca del ${n0(r.parte * 100)} %. Antes de comer menos, busca una forma más fácil de cumplir esta: otro reparto u otro número de comidas, en tus datos.`,
      'falta-cintura': () => 'Bajas más lento de lo previsto. Antes de comer menos, mide tu cintura y vuelve a medirla en 2 semanas: puedes estar perdiendo grasa y ganando músculo. Anótala en Progreso.',
      'cintura-baja': () => `Tu peso casi no baja, pero tu cintura sí: ${n1(r.cm)} cm menos. Es buena señal, así que no hace falta comer menos.`,
      meta: () => 'Ya llegaste a tu meta de peso. Cambia el objetivo en tu perfil cuando quieras.',
      'bajo-peso': () => 'Tu peso es bajo para tu estatura: la app no te propone comer menos.',
    }[r.tipo]();
    return texto || aceptado ? `<div class="card" id="ajuste-dieta">${texto ? `<p>${texto}</p>` : ''}${aceptado}</div>` : '';
  }
  function wireAjusteDieta(p) {
    const guardar = msg => { p.updatedAt = todayIso(); save(); toast(msg); render(); };
    const aplicar = $('#ajuste-aplicar'), no = $('#ajuste-ahora-no'), quitar = $('#ajuste-quitar');
    if (aplicar) aplicar.onclick = async () => {
      const r = AJUSTE_DIETA.proponer(p, todayIso());
      if (r.tipo !== 'propuesta' || !(await confirmModal(`Tu dieta pasa de ${n0(r.de)} a ${n0(r.a)} kcal desde hoy. ¿Aplicar?`, { confirmLabel: 'Aplicar', cancelLabel: 'Cancelar' }))) return;
      AJUSTE_DIETA.aplicar(p, r, todayIso()); guardar('Dieta ajustada');
    };
    if (no) no.onclick = () => { AJUSTE_DIETA.ahoraNo(p, todayIso()); guardar('Sin cambios en la dieta'); };
    if (quitar) quitar.onclick = async () => {
      if (!(await confirmModal('¿Quitar el ajuste y volver a las calorías calculadas?', { confirmLabel: 'Quitar', cancelLabel: 'Cancelar' }))) return;
      AJUSTE_DIETA.quitar(p, todayIso()); guardar('Ajuste quitado');
    };
  }

  /* DEC-062: un toque al día. Solo en definición, que es donde se usa: para no proponer comer menos a quien no cumplió la dieta. */
  const ayerIso = () => { const d = new Date(todayIso() + 'T12:00:00'); d.setDate(d.getDate() - 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  function htmlCumplimiento(p, plan) {
    if (plan.input.goal !== 'cut' || !plan.targets || plan.targets.enMinimo) return '';
    const c = p.cumplimiento || {}, hoy = todayIso(), ayer = ayerIso();
    const fila = (fecha, titulo) => `<p class="fuerte">${titulo}</p><div class="tres-opciones">${[['si', 'Cumplí'], ['medio', 'Más o menos'], ['no', 'No']].map(([v, l]) => `<button type="button" class="seg" data-cumplio="${v}" data-fecha="${fecha}" aria-pressed="${c[fecha] === v}">${l}</button>`).join('')}</div>`;
    return `<div class="card" id="cumplimiento"><h3>¿Cumpliste la dieta?</h3>${fila(hoy, 'Hoy')}${!c[ayer] && p.createdAt < hoy ? fila(ayer, 'Ayer') : ''}
      <p class="help">Un día malo no pasa nada. Sirve para no proponerte comer menos si lo que falta es otra cosa. Se queda en este teléfono.</p></div>`;
  }
  function wireCumplimiento(p) {
    view.querySelectorAll('[data-cumplio]').forEach(b => b.onclick = () => {
      AJUSTE_DIETA.anotarCumplimiento(p, b.dataset.fecha, b.dataset.cumplio, todayIso());
      p.updatedAt = todayIso(); save(); const y = window.scrollY; render(); window.scrollTo(0, y);
    });
  }

  /* DEC-062: señales de comer muy poco. Son datos de salud: viven en `data.health`, no salen del dispositivo (DEC-009) y se borran con ellos. */
  function htmlSenales(p, plan) {
    if (p.data.goal !== 'cut' || !plan.metrics.bodyFat) return '';
    const marcadas = (p.data.health && p.data.health.senales) || [];
    if (plan.targets.enMinimo && !marcadas.length) return ''; // no hay déficit que detener
    const visibles = ENGINE.SENALES.filter(s => !s.sexo || s.sexo === p.data.sex), fuertes = visibles.filter(s => s.fuerte).length;
    return `<div class="card plegables"><details id="d-senales" ${ui.senalesAbiertas || marcadas.length ? 'open' : ''}><summary>¿Comes muy poco? Revisa estas señales</summary>
      <p class="help">Marca lo que te pasa desde que haces dieta. Con una de las ${fuertes === 2 ? 'dos' : 'tres'} primeras, o con dos de cualquiera, la app detiene el déficit.</p>
      ${visibles.map(s => `<label class="check"><input type="checkbox" data-senal="${s.id}" ${marcadas.includes(s.id) ? 'checked' : ''}> ${esc(s.texto)}</label>`).join('')}
      <p class="help">Cualquiera puede tener otra causa: esto no es un diagnóstico. Si te preocupa una, consulta a un médico aunque sea la única. ${cite('IOC_REDS')}</p></details></div>`;
  }
  function wireSenales(p) {
    const d = $('#d-senales'); if (!d) return;
    d.ontoggle = () => { ui.senalesAbiertas = d.open; };
    d.querySelectorAll('[data-senal]').forEach(x => x.onchange = () => {
      const antes = p.data, lista = [...d.querySelectorAll('[data-senal]')].filter(c => c.checked).map(c => c.dataset.senal);
      p.data = Object.assign({}, p.data, { health: Object.assign({}, ENGINE.normalizeProfile(p.data).health, { senales: lista }) });
      AJUSTE_DIETA.alCambiarDatos(p, antes, todayIso()); // DEC-056: si cambian las calorías, la cuenta de pesajes empieza de nuevo
      const cambio = !!planDe(p).pausaDeficit !== !!planDe(Object.assign({}, p, { data: antes })).pausaDeficit;
      ui.senalesAbiertas = true; p.updatedAt = todayIso(); save(); const y = window.scrollY; render(); window.scrollTo(0, cambio ? 0 : y);
      if (cambio) toast(planDe(p).pausaDeficit ? 'Déficit detenido' : 'La dieta vuelve a definición');
    });
  }

  function htmlNutrition(plan, ajuste, semana, comidas, conAlergias) {
    const n = plan.nutrition, p = plan.input, m = plan.metrics, t = plan.targets;
    const total = n.protein * 4 + n.carbs * 4 + n.fat * 9;
    const pct = v => Math.round(v / total * 100);
    const contra = Math.round(n.delta) === 0 ? 'kcal, lo mismo que gastas' : `kcal, ${n0(Math.abs(n.delta))} ${n.delta < 0 ? 'menos' : 'más'} de lo que gastas`;
    const hoy = `<h2 class="tit">Hoy comes</h2><p class="cifra lomo-cifra" id="kcal-dia">${n0(n.calories)}</p><p class="fuerte">${contra}</p>`, comp = { mov: 'agua', cara: 'orgullo', asa: 0.3 };
    // Con 3D, la cocina del campamento: tres frascos llenos hasta la parte de las calorías que pone cada uno.
    const cabeza = ESCENAS.tresD()
      ? ESCENAS.cielo({ alto: 352, semana, comp, texto: hoy, tres: { lugar: 'cocina', libre: 162, frascos: [n.protein * 4, n.carbs * 4, n.fat * 9].map(v => v / total) }, alt: `Tres frascos con la parte de tus calorías: proteína ${pct(n.protein * 4)} %, carbohidratos ${pct(n.carbs * 4)} %, grasa ${pct(n.fat * 9)} %` })
      : `<div class="lomo lomo-dieta"><div>${hoy}</div><svg viewBox="-100 -215 200 225" aria-hidden="true">${ESCENAS.companero(Object.assign({ sem: semana }, comp))}</svg></div>`;
    return `
      ${cabeza}
      <div class="card">
        <div class="macro-bar" aria-hidden="true"><span class="p" style="width:${pct(n.protein * 4)}%"></span><span class="c" style="width:${pct(n.carbs * 4)}%"></span><span class="f" style="width:${pct(n.fat * 9)}%"></span></div>
        <div class="macros"><div><b class="cifra">${n.protein} g</b><span><i class="p"></i>Proteína</span><small>${pct(n.protein * 4)} % · ${n1(n.proteinPerKg)} g/kg</small></div><div><b class="cifra">${n.carbs} g</b><span><i class="c"></i>Carbohidratos</span><small>${pct(n.carbs * 4)} % · ${n1(n.carbsPerKg)} g/kg</small></div><div><b class="cifra">${n.fat} g</b><span><i class="f"></i>Grasa</span><small>${pct(n.fat * 9)} %, rango 15-30 %</small></div></div>
        ${alerts(graves(plan).concat(n.warnings))}
      </div>
      ${ajuste}
      <div class="card">
        <h3>En ${n.meals} comidas</h3>
        <table><tr><th>Comida</th><th class="num">Prot.</th><th class="num">Carb.</th><th class="num">Grasa</th></tr>
        ${mealTable(n, p).map(r => `<tr><td>${esc(r.name)}</td><td class="num">${r.p} g</td><td class="num">${r.c} g</td><td class="num">${r.f} g</td></tr>`).join('')}
        </table>
        <p class="help" id="gramos-de-que">Son gramos de proteína, carbohidratos y grasa, <b>no lo que pesa la comida</b>. Una taza de arroz blanco cocido pesa 158 g y tiene unos 45 g de carbohidratos.</p>
        <p class="help">Lo que más cuenta es la proteína del día, en 3 comidas o más. Los carbohidratos y la grasa los acomodas como prefieras. Puedes cambiar el reparto y las comidas en tus datos.</p>
      </div>
      ${comidas}
      <div class="card"><div class="macros macros-2"><div id="agua"><b class="cifra">${n1(n.waterL)} L</b><span>Agua total (bebidas + alimentos)</span><small>Ingesta adecuada (EFSA). Entre 20 y 30 % suele venir de la comida. Más si sudas mucho.</small></div><div><b class="cifra">${n.fiber} g</b><span>Fibra</span><small>14 g por cada 1.000 kcal</small></div></div></div>
      <div class="card plegables">
        ${conAlergias ? '' : `<details><summary>Qué alimentos elegir</summary>
          <b>Proteína</b><ul>${n.foodGuide.protein.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
          <b>Carbohidratos</b><ul>${n.foodGuide.carbs.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
          <b>Grasas</b><ul>${n.foodGuide.fat.map(x => `<li>${esc(x)}</li>`).join('')}</ul></details>`}
        <details><summary>Horarios</summary><ul>${n.timing.map(x => `<li>${esc(x)}</li>`).join('')}</ul></details>
        ${!t || t.sinDeficit || plan.pausaDeficit ? '' : `<details><summary>Cómo ajustar cada semana</summary><ul>
          <li>Pésate en ayunas 3-4 días por semana y usa el promedio de la semana, no un día suelto.</li>
          <li>${p.goal === 'cut' ? `Objetivo: −${n0(t.rateKg * 1000)} g por semana. Si en ${AJUSTE_DIETA.SEMANAS_PARA_BAJAR} semanas bajas menos de la mitad, cumpliste la dieta y tu cintura no baja, la app te propone restar ${AJUSTE_DIETA.PASO_KCAL} kcal. Si en 2 semanas bajas más de 1 % de tu peso por semana, te propone sumarlas.` : p.goal === 'bulk' ? `Objetivo: +${n0(t.rateKg * 1000)} g por semana. Si subes más del doble, la app te propone restar ${AJUSTE_DIETA.PASO_KCAL} kcal; si no subes en 2 semanas, sumarlas.` : `Si el peso se desvía más de 1 % en 2 semanas, la app te propone sumar o restar ${AJUSTE_DIETA.PASO_KCAL} kcal.`}</li>
          <li>Mantén la proteína fija. Ajusta las calorías con los carbohidratos y, después, con la grasa.</li>
          <li>Mide tu cintura cada 2 semanas y anótala en Progreso: si baja el peso pero no la cintura, revisa qué tan exacta es la dieta.</li></ul></details>`}
        <details id="d-calculo"><summary>Cómo se calculó</summary><ul>
          <li>Gasto en reposo: <b>${n0(m.bmr)} kcal</b> (${m.bmrMethod === 'KATCH' ? 'Katch-McArdle sobre masa magra' : 'Mifflin-St Jeor'}) ${cite(m.bmrMethod)}. ${m.bmrKatch == null ? '' : `Mifflin: ${n0(m.bmrMifflin)} · Katch: ${n0(m.bmrKatch)}.`}</li>
          <li>Gasto total: ${n0(m.bmr)} × ${n2(m.activityFactor)} (${esc(m.activityLabel)}) = <b>${n0(m.tdee)} kcal</b>.</li>
          <li>${t && t.sinDeficit ? 'Con estas calorías no hay déficit: están en el mínimo de la app o en tu gasto calculado.' : p.goal === 'cut' ? `Ritmo de pérdida: ${n2(t.ratePct)} % del peso por semana (${n0(t.rateKg * 1000)} g), un déficit de ${n0(-n.delta)} kcal al día ${cite('HELMS_NUT')}.` : p.goal === 'bulk' ? `Superávit de ${n0(n.delta)} kcal al día${t ? ` para subir cerca de ${n2(t.ratePct)} % del peso por semana` : ''} ${cite('IRAKI')}.` : !t ? 'Comes lo que gastas.' : 'Calorías de mantenimiento. Para ganar músculo y perder grasa a la vez hacen falta proteína alta y subir de peso en tus ejercicios.'}</li>
          <li>Proteína: ${esc(n.proteinRule)}.</li></ul>
          <p class="src">Fuentes: ${cite(n.sources)}</p></details>
      </div>`;
  }

  function mealTable(n, p) {
    const pre = p.goal === 'cut' ? 0.35 : 0.3;
    // [comida, parte del carbohidrato, parte de la grasa]: porcentajes propios de la app, solo orientan.
    const reparto = {
      3: [['Desayuno', 0.25, 0.35], ['Almuerzo', 0.4, 0.3], ['Cena', 0.35, 0.35]],
      4: [['Desayuno', 0.2, 0.3], ['Almuerzo, antes de entrenar', pre, 0.15], ['Después de entrenar', pre, 0.15], ['Cena', 1 - 0.2 - 2 * pre, 0.4]],
      5: [['Desayuno', 0.2, 0.25], ['Almuerzo', 0.25, 0.25], ['Antes de entrenar', 0.2, 0.1], ['Después de entrenar', 0.2, 0.1], ['Cena', 0.15, 0.3]],
      6: [['Desayuno', 0.15, 0.2], ['Merienda', 0.15, 0.15], ['Almuerzo', 0.2, 0.25], ['Antes de entrenar', 0.15, 0.05], ['Después de entrenar', 0.2, 0.1], ['Cena', 0.15, 0.25]],
    }[n.meals];
    return reparto.map(([name, c, f]) => ({ name, p: Math.round(n.protein / n.meals), c: Math.round(n.carbs * c), f: Math.round(n.fat * f) }));
  }

  function htmlTargets(plan) {
    const m = plan.metrics, t = plan.targets, p = plan.input;
    const cl = t.classic;
    const whtr = m.whtr;
    return `
      <div class="card" id="medidas">
        <h3>Medidas y meta</h3>
        ${alerts(m.warnings.filter(w => w.level !== 'danger').concat(t.warnings))}
        <table>
          <tr><th></th><th class="num">Hoy</th><th class="num">Meta</th></tr>
          <tr><td>Peso</td><td class="num">${n1(p.weightKg)} kg</td><td class="num">${n1(t.targetWeight)} kg</td></tr>
          <tr><td>Grasa corporal<br><small>${esc(m.bfMethod)}</small></td><td class="num">${n1(m.bodyFat)} %</td><td class="num">${n1(t.targetBf)} %</td></tr>
          <tr><td>Masa grasa</td><td class="num">${n1(m.fatMass)} kg</td><td class="num">${n1(t.targetFatMass)} kg</td></tr>
          <tr><td>Masa magra</td><td class="num">${n1(m.lbm)} kg</td><td class="num">${p.goal === 'bulk' ? '↑ ' : ''}${n1(t.targetLbm)} kg${p.goal === 'cut' ? ' (conservar)' : ''}</td></tr>
          <tr><td>Cintura</td><td class="num">${p.waistCm ? n1(p.waistCm) + ' cm' : '—'}</td><td class="num">&lt; ${n0(t.waistMaxHealth)} cm (salud)</td></tr>
          <tr><td>IMC</td><td class="num">${n1(m.bmi)}</td><td class="num">${n1(t.targetWeight / Math.pow(p.heightCm / 100, 2))}</td></tr>
          <tr><td>FFMI normalizado</td><td class="num">${n1(m.ffmiNormalized)}</td><td class="num">≤ 25 natural</td></tr>
        </table>
        <div class="src">Grasa en tarima por división: estimación a partir de estudios de caso con DXA ${cite('ROSSOW')} y criterios de juicio ${cite('IFBB_RULES')}. Grasa esencial mínima ${cite('ACE_BF')}. Cintura/estatura ${cite('ASHWELL')}. FFMI ${cite('KOURI')}.</div>
      </div>
      ${cl ? `<div class="card">
        <h3>Classic Physique · límite de peso</h3>
        <p>Estatura ${n1(p.heightCm)} cm → límite <b>${cl.lb} lb (${n1(cl.kg)} kg)</b> <span class="muted">(${esc(cl.source)})</span>.</p>
        <p>Peso objetivo ${n1(t.targetWeight)} kg: ${cl.status === 'ok' ? `<b class="estado-ok">dentro del límite</b> con ${n1(cl.marginKg)} kg de margen.` : `<b class="estado-mal">supera el límite</b> en ${n1(-cl.marginKg)} kg.`}</p>
        <p class="help">La tabla de la app es la de agosto de 2023 y hubo cambios para 2025. Confirma el límite en el reglamento vigente de la IFBB Pro League e escríbelo en tus datos si es distinto.</p>
      </div>` : ''}
      <div class="card">
        <h3>Cuánto falta</h3>
        ${p.goal === 'maintain' ? '<p>Fase de mantenimiento: vuelve a medirte cada 4 semanas.</p>' : t.sinDeficit ? '<p>Con tus calorías de hoy no hay déficit, así que no hay ritmo ni fecha estimada. Si quieres bajar de peso, consulta a un nutricionista.</p>' : `
        <ul>
          <li>Ritmo: ${n2(t.ratePct)} % del peso por semana (${n0(t.rateKg * 1000)} g).</li>
          <li>Duración estimada: <b>${n0(t.weeksNeeded)} semanas</b> → ${fmtDate(t.estimatedDate)}.</li>
          ${p.targetDate ? `<li>Fecha que pusiste: ${fmtDate(p.targetDate)} → ${t.dateFeasible === false ? '<b class="estado-mal">no alcanzable con seguridad</b>' : '<b class="estado-ok">alcanzable</b>'}.</li>` : ''}
          ${p.goal === 'cut' ? '<li>Reserva las últimas 1-2 semanas para ajustes finales (peak week) con supervisión: la evidencia sobre manipulación de agua y sodio es limitada y arriesgada.</li><li>Después de competir, sube las calorías poco a poco durante 4-8 semanas ("reverse diet") para recuperar la función hormonal.</li>' : '<li>Cuando alcances el techo de grasa off-season, pasa a una minidefinición de 4-8 semanas antes de seguir en volumen.</li>'}
        </ul>`}
      </div>
      ${whtr ? `<div class="card"><h3>Salud</h3><p>Cintura/estatura actual: <b>${n2(whtr)}</b> (umbral de riesgo: 0,5).</p></div>` : ''}`;
  }

  function htmlSupps(plan, alergias) {
    if (!plan.supplements.length) return ''; // DEC-062: a los menores no se les sugieren
    return `
      <div class="card plegables" id="suplementos">
        <h3>Suplementos con respaldo</h3>
        <p class="help">Ninguno es obligatorio: la comida y el descanso importan mucho más. Solo están los que respalda la International Society of Sports Nutrition o una revisión de estudios.</p>
        ${alergias.length ? `<div class="alert warn">${alergias.includes('gluten') ? 'No puedes comer gluten' : 'Tienes alergias marcadas'}: revisa la etiqueta de cualquier suplemento.${alergias.includes('leche') ? ' El suero y la caseína son leche: no los tomes.' : ''}</div>` : ''}
        ${plan.supplements.map(s => `<details><summary>${esc(s.name)}</summary><p><b>${esc(s.dose)}</b></p><p class="muted">${esc(s.note)} ${cite(s.source)}</p></details>`).join('')}
        <details><summary>Qué no incluye este plan y por qué</summary><ul>
          <li>Quemagrasas, "boosters" hormonales, BCAA solos o glutamina: no tienen un efecto demostrado en quienes ya comen suficiente proteína.</li>
          <li>Fármacos y esteroides anabolizantes: fuera del alcance de la app. El FFMI de referencia (≤25) es de atletas naturales.</li>
          <li>Deshidratarse en la semana final: tiene un riesgo cardiovascular documentado y ningún beneficio consistente.</li>
        </ul></details>
      </div>`;
  }

  function sharePlan(plan, profile) {
    const n = plan.nutrition, t = plan.targets;
    const text = `Training Agent · ${plan.input.name}\n${t.division.label} · ${plan.input.goal}\n` +
      `Calorías: ${n.calories} kcal (P ${n.protein} g · C ${n.carbs} g · G ${n.fat} g)\n` +
      `Grasa ${Math.round(plan.metrics.bodyFat * 10) / 10} % → ${t.targetBf} % · Peso ${plan.input.weightKg} → ${Math.round(t.targetWeight * 10) / 10} kg${t.sinDeficit ? '' : ` en ~${Math.round(t.weeksNeeded)} semanas`}\n` +
      `Entreno: ${profile.planGuardado.plan.sesiones.length} días/semana`;
    if (navigator.share) navigator.share({ title: 'Plan Training Agent', text }).catch(() => {});
    else if (navigator.clipboard) navigator.clipboard.writeText(text).then(() => toast('Resumen copiado'));
  }

  function htmlProgressHeader(log, plan) {
    const t = plan.targets;
    let avg7 = null, totalChange = null;
    const tendencia = PESO.ritmo(log), realRate = tendencia.ritmoKg; // DEC-055: con promedios semanales, no con el primer y el último pesaje
    if (log.length) {
      const lastDate = new Date(log[log.length - 1].date + 'T00:00:00').getTime();
      const windowStart = lastDate - 6 * 86400000;
      const inWindow = log.filter(e => new Date(e.date + 'T00:00:00').getTime() >= windowStart);
      avg7 = inWindow.reduce((s, e) => s + e.weightKg, 0) / inWindow.length;
    }
    if (log.length >= 2) {
      totalChange = log[log.length - 1].weightKg - log[0].weightKg;
    }
    const fmtKg = v => v == null ? '—' : `${v > 0 ? '+' : ''}${n1(v)} kg`;
    const fmtRate = v => v == null ? '—' : `${v > 0 ? '+' : ''}${n2(v)} kg/sem`;
    const previstoLabel = !t ? '' : plan.input.goal === 'maintain' || t.sinDeficit ? 'previsto 0' : `previsto ${plan.input.goal === 'cut' ? '−' : '+'}${n2(Math.abs(t.rateKg))} kg/sem`;
    return `<div class="grid">
      <div class="stat"><div class="v">${avg7 != null ? n1(avg7) + ' kg' : '—'}</div><div class="l">peso actual</div><div class="s">promedio 7 días</div></div>
      <div class="stat"><div class="v">${fmtKg(totalChange)}</div><div class="l">cambio desde el inicio</div></div>
      <div class="stat"><div class="v">${fmtRate(realRate)}</div><div class="l">ritmo real</div><div class="s">${previstoLabel}</div></div>
      ${t ? `<div class="stat"><div class="v">${plan.input.goal === 'maintain' || t.sinDeficit ? '—' : n0(t.weeksNeeded) + ' sem'}</div><div class="l">estimado al objetivo</div></div>` : ''}
    </div>
    <p class="help" id="promedios-semanales">${realRate == null && !t ? '' : realRate == null
    ? `Para medir tu ritmo hacen falta ${PESO.PESAJES_POR_SEMANA} pesajes por semana, ${PESO.SEMANAS_MINIMAS} semanas.`
    : `Promedios semanales: ${tendencia.semanas.map(s => n1(s.promedio)).join(' → ')} kg. El ritmo real sale de aquí, no de un día suelto.`}</p>`;
  }

  /* ---------- Progreso ---------- */
  function renderProgress() {
    const p = active();
    if (!p) { sinPerfil('Aquí verás lo que subes', 'Primero crea tu perfil.'); return; }
    const plan = planDe(p);
    const log = (p.log || []).slice().sort((a, b) => a.date.localeCompare(b.date));
    view.innerHTML = `
      <div id="cabeza-progreso"></div>
      <div id="progreso-variante"></div>
      <div class="card">
        <h3>Peso corporal</h3>
        ${htmlProgressHeader(log, plan)}
        ${weightChart(log, plan)}
        <p class="help">${rateLabel(plan)}</p>
      </div>
      <div class="card">
        <h3>Anotar medidas</h3>
        <form id="log-form">
          <div class="row2">
            <div><label for="log-peso">Peso (kg)</label><input id="log-peso" name="weightKg" type="number" step="0.1" inputmode="decimal" placeholder="En ayunas" required></div>
            <div><label for="log-cintura">Cintura (cm)</label><input id="log-cintura" name="waistCm" type="number" step="0.5" inputmode="decimal" placeholder="Opcional"></div>
          </div>
          <details><summary>Fecha${plan.metrics.bodyFat == null ? '' : ', grasa'}, cuello, cadera y notas</summary>
            <div class="row2">
              <div><label for="log-fecha">Fecha</label><input id="log-fecha" name="date" type="date" max="9999-12-31" value="${todayIso()}" required></div>
              ${plan.metrics.bodyFat == null ? '' : '<div><label for="log-grasa">Grasa (%)</label><input id="log-grasa" name="bodyFatPct" type="number" step="0.1" inputmode="decimal"></div>'}
              <div><label for="log-cuello">Cuello (cm)</label><input id="log-cuello" name="neckCm" type="number" step="0.5" inputmode="decimal"></div>
              <div><label for="log-cadera">Cadera (cm)</label><input id="log-cadera" name="hipCm" type="number" step="0.5" inputmode="decimal"></div>
            </div>
            <label for="log-notas">Notas</label><input id="log-notas" name="notes" placeholder="Energía, fuerza, sueño…"></details>
          <button class="gran med" type="submit">Guardar medidas</button>
        </form>
        ${log.length ? `<details id="d-medidas"><summary>Medidas anotadas (${log.length})</summary><table><tr><th>Fecha</th><th class="num">Peso</th>${plan.metrics.bodyFat == null ? '' : '<th class="num">Grasa</th>'}<th class="num">Cintura</th><th></th></tr>
        ${log.slice().reverse().map((e, i) => `<tr><td>${fmtDate(e.date)}<br><small>${esc(e.notes || '')}</small></td><td class="num">${n1(e.weightKg)} kg</td>${plan.metrics.bodyFat == null ? '' : `<td class="num">${e.bodyFatPct ? n1(e.bodyFatPct) + ' %' : '—'}</td>`}<td class="num">${e.waistCm ? n1(e.waistCm) : '—'}</td><td class="num"><button class="btn btn-ghost" data-del="${log.length - 1 - i}" title="Eliminar" aria-label="Eliminar medición">✕</button></td></tr>`).join('')}</table></details>
        <div class="btn-row"><button class="btn" id="btn-apply">Usar la última medida y recalcular el plan</button></div>` : ''}
      </div>
      <div class="lienzo">${TUTORIAL.boton('progreso')}</div>`;
    // Volver a pintar no cierra la lista que se estaba usando.
    const lista = $('#d-medidas'); if (lista) { lista.open = !!ui.medidasAbiertas; lista.ontoggle = () => { ui.medidasAbiertas = lista.open; }; }

    $('#log-form').onsubmit = e => {
      e.preventDefault();
      const d = Object.fromEntries(new FormData(e.target).entries());
      const num = v => { const x = parseFloat(v); return isFinite(x) && x > 0 ? x : null; };
      const entry = { date: d.date, weightKg: num(d.weightKg), bodyFatPct: num(d.bodyFatPct), waistCm: num(d.waistCm), neckCm: num(d.neckCm), hipCm: num(d.hipCm), notes: (d.notes || '').trim() };
      if (!entry.weightKg) { toast('Indica el peso'); return; }
      const logAntes = (p.log || []).slice(); p.log = logAntes.concat(entry); AJUSTE_DIETA.alCambiarDatos(p, p.data, todayIso(), logAntes); p.updatedAt = todayIso(); save(); toast('Medición guardada'); renderProgress();
    };
    view.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
      const target = log[Number(b.dataset.del)];
      // DEC-041: borrar una medición no se puede deshacer, así que se confirma.
      if (!(await confirmModal(`¿Borrar la medición del ${fmtDate(target.date)}? No se puede deshacer.`, { confirmLabel: 'Borrar', cancelLabel: 'Cancelar' }))) return;
      const logAntes = p.log; p.log = p.log.filter(x => x !== target); AJUSTE_DIETA.alCambiarDatos(p, p.data, todayIso(), logAntes); save(); renderProgress();
    });
    // Fuerza por variante y sesiones registradas: los pinta core-v2/pantallas/progreso.js.
    montarNucleo('progreso', null, $('#progreso-variante'));
    const apply = $('#btn-apply');
    if (apply) apply.onclick = async () => {
      const ok = await confirmModal(plan.nutrition ? 'Esto recalcula calorías y proteína del plan. ¿Continuar?' : 'Esto actualiza las medidas de tu perfil. ¿Continuar?', { confirmLabel: 'Recalcular', cancelLabel: 'Cancelar' });
      if (!ok) return;
      const last = log[log.length - 1], antes = Object.assign({}, p.data);
      p.data.weightKg = last.weightKg;
      if (last.bodyFatPct) p.data.bodyFatPct = last.bodyFatPct;
      if (last.waistCm) p.data.waistCm = last.waistCm;
      if (last.neckCm) p.data.neckCm = last.neckCm;
      if (last.hipCm) p.data.hipCm = last.hipCm;
      AJUSTE_DIETA.alCambiarDatos(p, antes, todayIso()); // DEC-056
      p.updatedAt = todayIso(); save(); toast('Datos actualizados'); go('plan');
    };
  }

  function rateLabel(plan) {
    if (!plan.targets) return ''; // DEC-061: sin metas de peso
    if (plan.targets.sinDeficit) return 'Con tus calorías de hoy no hay déficit.';
    if (plan.input.goal === 'maintain') return 'Mantenimiento: sin ritmo de cambio de peso proyectado.';
    const sign = plan.input.goal === 'cut' ? '−' : '+';
    return `Ritmo previsto: ${sign}${n2(Math.abs(plan.targets.rateKg))} kg/semana · objetivo ${n1(plan.targets.targetWeight)} kg.`;
  }

  function weightChart(log, plan) {
    const W = 340, H = 180, L = 40, R = 10, T = 10, B = 24;
    if (log.length < 2) return !plan.targets ? '' : `<p class="muted">Registra tu peso 3-4 veces por semana, en ayunas, para ver la tendencia.</p>`;
    const t = plan.targets, target = t && t.targetWeight; // DEC-061: sin metas, solo la línea de lo registrado
    const xs = log.map(e => new Date(e.date + 'T00:00:00').getTime());
    const ys = log.map(e => e.weightKg);
    const projecting = !!t && !t.sinDeficit && plan.input.goal !== 'maintain';
    const estDate = projecting ? new Date(t.estimatedDate + 'T00:00:00').getTime() : null;
    const x0 = Math.min(...xs), x1 = Math.max(...xs, x0 + 7 * 86400000, projecting ? estDate : x0);
    const yVals = projecting ? [...ys, target] : ys;
    const yMin = Math.min(...yVals) - 1, yMax = Math.max(...yVals) + 1;
    const X = x => L + (x - x0) / (x1 - x0) * (W - L - R);
    const Y = y => T + (yMax - y) / (yMax - yMin) * (H - T - B);

    // Pesajes casi diarios (mediana del intervalo entre mediciones <= 2 días):
    // la línea principal pasa a ser la media móvil de 7 días, y cada pesaje
    // individual queda como punto tenue de fondo.
    const gaps = []; for (let i = 1; i < xs.length; i++) gaps.push((xs[i] - xs[i - 1]) / 86400000);
    gaps.sort((a, b) => a - b);
    const medianGap = gaps.length ? gaps[Math.floor(gaps.length / 2)] : Infinity;
    const nearDaily = log.length >= 5 && medianGap <= 2;

    let mainPath, dotsHtml;
    if (nearDaily) {
      const ma = log.map((e, i) => {
        const windowStart = xs[i] - 6 * 86400000;
        const inWindow = log.filter((_, j) => xs[j] >= windowStart && xs[j] <= xs[i]);
        return inWindow.reduce((s, x) => s + x.weightKg, 0) / inWindow.length;
      });
      mainPath = ma.map((y, i) => `${i ? 'L' : 'M'}${X(xs[i]).toFixed(1)},${Y(y).toFixed(1)}`).join(' ');
      dotsHtml = log.map((e, i) => `<circle class="dot-faint" cx="${X(xs[i]).toFixed(1)}" cy="${Y(e.weightKg).toFixed(1)}" r="2.2"><title>${fmtDate(e.date)}: ${n1(e.weightKg)} kg</title></circle>`).join('');
    } else {
      mainPath = log.map((e, i) => `${i ? 'L' : 'M'}${X(xs[i]).toFixed(1)},${Y(e.weightKg).toFixed(1)}`).join(' ');
      dotsHtml = log.map((e, i) => `<circle class="dot" cx="${X(xs[i]).toFixed(1)}" cy="${Y(e.weightKg).toFixed(1)}" r="3"><title>${fmtDate(e.date)}: ${n1(e.weightKg)} kg</title></circle>`).join('');
    }
    const projection = projecting ? `<line class="line2" x1="${X(xs[0]).toFixed(1)}" y1="${Y(ys[0]).toFixed(1)}" x2="${X(estDate).toFixed(1)}" y2="${Y(target).toFixed(1)}"/>` : '';
    const ticks = [yMin + 1, (yMin + yMax) / 2, yMax - 1].map(v => `<text x="${L - 4}" y="${Y(v) + 3}" text-anchor="end">${n1(v)}</text>`).join('');
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Evolución del peso">
      <line class="axis" x1="${L}" y1="${T}" x2="${L}" y2="${H - B}"/><line class="axis" x1="${L}" y1="${H - B}" x2="${W - R}" y2="${H - B}"/>
      ${t ? `<line class="target" x1="${L}" y1="${Y(target)}" x2="${W - R}" y2="${Y(target)}"/>` : ''}
      ${projection}
      ${ticks}<path class="line" pathLength="100" d="${mainPath}"/>${dotsHtml}
      <text x="${L}" y="${H - 6}">${fmtDate(log[0].date)}</text><text x="${W - R}" y="${H - 6}" text-anchor="end">${fmtDate(log[log.length - 1].date)}</text>
    </svg>`;
  }

  /* ---------- Fuentes: dos plegables dentro de Perfil ---------- */
  function htmlFuentes() {
    const list = Object.values(KNOWLEDGE.SOURCES);
    return `<details id="d-fuentes"><summary>Fuentes (${list.length})</summary>
          <p class="help">Estas son las referencias de la app y, donde se indica, cuánto se leyó de cada una. No todas las cifras del plan salen de un estudio: algunas vienen de un manual o de opinión experta, y otras son criterio propio de la app. No se usan blogs, foros ni opiniones de influencers.</p>
          ${list.map(s => `<div class="source-item"><div class="k">${esc(s.type)} · ${esc(s.id)}</div><div class="t">${esc(s.short)}</div><div class="muted">${esc(s.title)}</div>${s.url ? `<a href="${esc(s.url)}" target="_blank" rel="noopener">Ver referencia</a>` : ''}</div>`).join('')}</details>
        <details id="d-limites"><summary>Limitaciones conocidas</summary><ul>
          <li>Los rangos de grasa "en tarima" por división son estimaciones basadas en estudios de caso y no un criterio oficial de la IFBB.</li>
          <li>La tabla de peso de Classic Physique es la de 2023 y puede haber cambiado: revísala en el reglamento vigente.</li>
          <li>Las ecuaciones de gasto energético tienen un error individual de ±10 %: mandan la báscula y el ajuste semanal.</li>
          <li>Son reglas de seguridad propias de la app el límite de déficit al ${ENGINE.DEFICIT_MAXIMO * 100} %, no poner déficit con un IMC menor de ${String(ENGINE.IMC_BAJO).replace('.', ',')}, no bajar del gasto en reposo ni de 1200 kcal, y no quitarle calorías a un menor de 18 años.</li>
          <li>No arma dieta con diabetes, enfermedad renal, embarazo, lactancia o un trastorno alimentario: solo lo sabe si lo marcas en Salud.</li>
          <li>La app no sustituye a un médico, un nutricionista ni un entrenador certificado.</li></ul></details>`;
  }

  /* ---------- PWA ---------- */
  // El botón vive en Perfil; si esa pestaña no está a la vista, aparece la próxima vez que se abra.
  const verInstalar = si => { const b = $('#btn-install'); if (b) b.hidden = !si; };
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredPrompt = e; verInstalar(true); });
  async function instalar() {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice; deferredPrompt = null; verInstalar(false);
  }
  window.addEventListener('appinstalled', () => { deferredPrompt = null; verInstalar(false); toast('App instalada'); });
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }

  /* ---------- Modo sesión ----------
   * La pantalla de sesión es la del núcleo nuevo (core-v2/pantallas/sesion.js): registra por VARIANTE y
   * guarda la sesión en curso en su propia clave de sessionStore.js (DEC-015). */
  const sesion = SESION_PANTALLA.crearSesion({
    doc: document, storage: storageOrNull(), perfiles: () => state.profiles, guardar: save,
    ahora: todayIso, reloj: () => Date.now(), id: uid, aviso: toast,
    confirmar: (msg, opciones) => confirmModal(msg, opciones),
    alTerminar: () => go('plan'),
    alSalir: () => render(),
  });

  /* ---------- Arranque ---------- */
  // Todo perfil tiene su plan guardado: si falta o era ilegible, se genera al abrir (DEC-023: sin migraciones).
  if (state.profiles.map(p => ALMACEN.asegurarPlan(p, { planId: uid(), ahora: todayIso() })).some(Boolean)) save();
  if (active()) ui.tab = 'plan';
  go(ui.tab);
  sesion.ofrecerReanudar(); // DEC-015
  setTimeout(() => { const p = active(); if (p) ESCENAS.calentar(mundoDe(p), p.planGuardado.plan.sesiones.map(s => s.ejercicios.map(e => e.series))); }, 1500);
  GUIA.descargarConWifi(); // DEC-059
})();
