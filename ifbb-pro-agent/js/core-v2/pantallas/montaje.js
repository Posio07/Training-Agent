/* Núcleo del generador · núcleo v2 (B-039, paso 3.6). Monta las pantallas de PERFIL (pestaña Datos), PLAN (pestaña Entreno) y PROGRESO POR
 * VARIANTE del núcleo nuevo sobre un elemento del DOM y conecta sus eventos. El formulario y su cableado (división por sexo, discos, zonas de
 * lesión) vienen de `renderData` de `app.js`, que el corte borró: desde el corte `app.js` solo llama a `montar`.
 *
 * `ctx`: { almacen: el estado de `core-v2/almacen.js` (`{ profiles, activeId }`), guardar(almacen), ahora() → 'AAAA-MM-DD', id() → texto,
 *          aviso(texto), reloj() → ms, sesionActivaId() → id de la sesión en curso o null, confirmar(mensaje) → booleano o promesa,
 *          pantallaBloqueo(raiz, perfil, salud), alIniciarSesion(indice, perfil, minutos), alCambiarDatos(perfil, datosAnteriores), vista: la pantalla a mostrar ('perfil' | 'plan' |
 *          'progreso'), editandoId: el perfil que abre el formulario, navegar(vista, id): quién manda en la navegación }.
 * `sesionEnCurso(perfil)` → booleano, idEnCurso() → id de la sesión sin terminar o null (DEC-073), alReanudar(), cabezaProgreso() → elemento (DEC-058): opcionales.
 * `vista` y `navegar` existen porque la app tiene su propia barra de pestañas: con `navegar`, cambiar de pantalla desde acá (guardar el perfil,
 * cancelar) se delega en el anfitrión, que cambia de pestaña y vuelve a montar con la `vista` que corresponde. Sin `navegar`, la navegación es
 * interna (un test puede montar el módulo suelto).
 * `pantallaBloqueo`: el tamizaje de salud (DEC-009) vive en `engine.js` y su pantalla de pausa en `app.js`, que se quedan: si el tamizaje bloquea
 * (síntomas, o condición más sedentarismo, sin autorización médica; o lesiones sin autorización profesional), el plan no se muestra y se llama a
 * esta función. El almacenamiento lo pone quien monta. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../../knowledge.js'), require('../../engine.js'), require('../plan.js'), require('../almacen.js'), require('../aviso.js'), require('./perfil.js'), require('./entreno.js'), require('./progreso.js'), require('./comun.js'), require('./sesion.js'), require('../descarga.js'), require('../cierre.js'), require('../../cumbre/escenas.js'), require('../exclusiones.js'), require('./dolorDiario.js'));
  else root.CORE_V2_MONTAJE = factory(root.KNOWLEDGE, root.ENGINE, root.CORE_V2_PLAN, root.CORE_V2_ALMACEN, root.CORE_V2_AVISO, root.CORE_V2_PERFIL, root.CORE_V2_ENTRENO, root.CORE_V2_PROGRESO, root.CORE_V2_COMUN, root.CORE_V2_SESION_PANTALLA, root.CORE_V2_DESCARGA, root.CORE_V2_CIERRE, root.CUMBRE_ESCENAS, root.CORE_V2_EXCLUSIONES, root.CORE_V2_DOLOR_DIARIO);
})(typeof self !== 'undefined' ? self : this, function (K, ENGINE, PLAN, ALMACEN, AVISO, PERFIL, ENTRENO, PROGRESO, COMUN, SESION_PANTALLA, DESCARGA, CIERRE, ESCENAS, EXCLUSIONES, DOLOR_DIARIO) {
  'use strict';
  const { esc } = COMUN;

  function montar(raiz, ctx) {
    const alm = ctx.almacen;
    const q = sel => raiz.querySelector(sel);
    const activo = () => alm.profiles.find(p => p.id === alm.activeId) || null;
    const guardar = () => ctx.guardar(alm);
    let vista = ctx.vista || (alm.profiles.length ? 'plan' : 'perfil'), editandoId = ctx.editandoId || null, elegido = null; // `elegido`: el día del plan que se está viendo

    // Cambiar de pantalla: si el anfitrión manda la navegación (la barra de pestañas de `app.js`), se la delega.
    function ir(v, id) {
      if (ctx.navegar) { ctx.navegar(v, id || null); return; }
      vista = v; editandoId = id || null; render();
    }
    function render() { (vista === 'perfil' ? renderPerfil : vista === 'progreso' ? renderProgreso : renderPlan)(); }

    /* ---------- Perfil ---------- */
    function renderPerfil() {
      const editando = editandoId ? alm.profiles.find(p => p.id === editandoId) : null;
      raiz.innerHTML = PERFIL.htmlPerfil(editando);
      const form = q('#form');
      const sexo = q('#sex'), division = q('#division');
      const divisiones = Object.values(K.DIVISIONS);
      const opciones = (lista, val) => lista.map(x => `<option value="${esc(x.id)}" ${x.id === val ? 'selected' : ''}>${esc(x.label)}</option>`).join('');
      const edad = q('input[name="age"]'), esMenor = () => Number(edad.value) > 0 && Number(edad.value) < 18; // DEC-061
      const ayuda = () => {
        const dv = K.DIVISIONS[division.value];
        q('#division-help').textContent = dv ? dv.judging + (esMenor() ? '' : ` Grasa en tarima estimada: ${dv.stageBf[0]}-${dv.stageBf[1]} %.`) : '';
        q('#classic-wrap').hidden = division.value !== 'classic_m';
      };
      sexo.onchange = () => {
        const actual = division.value;
        division.innerHTML = opciones(divisiones.filter(x => x.sex === sexo.value), K.DIVISIONS[actual] && K.DIVISIONS[actual].sex === sexo.value ? actual : (sexo.value === 'M' ? 'classic_m' : 'bikini_w'));
        ayuda();
      };
      // DEC-061: a un menor no se le pide el % de grasa ni una meta de grasa; la pregunta de embarazo es solo para mujeres.
      const porPersona = () => {
        const menor = esMenor();
        raiz.querySelectorAll('[data-solo-adulto]').forEach(el => { el.hidden = menor; });
        q('#nota-menor').hidden = !menor; q('#pregunta-embarazo').hidden = sexo.value !== 'F'; ayuda();
      };
      edad.oninput = porPersona; sexo.addEventListener('change', porPersona); porPersona();
      division.onchange = ayuda;
      q('#plateUnit').onchange = () => { const u = q('#plateUnit').value; q('#barWeight').placeholder = u === 'lb' ? '45' : '20'; q('#plates-wrap').innerHTML = PERFIL.platesCheckboxes(u, null); };
      raiz.querySelectorAll('.injury-toggle').forEach(cb => cb.onchange = () => { cb.closest('.injury-zone').querySelector('.injury-sub').style.display = cb.checked ? 'flex' : 'none'; });
      // El tiempo por día solo muestra tantos días como tenga el split elegido.
      const dias = q('select[name="daysPerWeek"]');
      dias.onchange = () => raiz.querySelectorAll('#tiempo-por-dia [data-dia]').forEach(el => { el.hidden = Number(el.dataset.dia) >= Number(dias.value); });
      const borrar = q('#btn-clear-health');
      if (borrar) borrar.onclick = async () => {
        if (!(await ctx.confirmar('¿Borrar todos los datos de salud de este perfil? No afecta el resto de los datos.'))) return;
        const antes = Object.assign({}, editando.data);
        editando.data.health = { screening: { regularExercise: false, cvMetabolicRenal: false, symptoms: false, medicalClearance: false }, diabetes: { type: 'none', medication: false }, diet: { renal: false, pregnancy: false, eatingDisorder: false }, injuries: [] };
        if (ctx.alCambiarDatos) ctx.alCambiarDatos(editando, antes); // DEC-056: si la dieta cambia, la cuenta de pesajes empieza de nuevo
        editando.updatedAt = ctx.ahora(); guardar(); ctx.aviso('Datos de salud borrados'); renderPerfil();
      };
      q('#btn-cancel').onclick = () => ir(alm.profiles.length ? 'plan' : 'perfil');
      form.onsubmit = e => {
        e.preventDefault();
        const fd = new FormData(form), campos = {};
        for (const k of new Set(fd.keys())) campos[k] = PERFIL.CAMPOS_LISTA.includes(k) ? fd.getAll(k) : fd.get(k);
        const r = PERFIL.leerPerfil(campos, editando && editando.data);
        if (r.errores.length) { q('#form-errors').innerHTML = r.errores.map(x => `<div class="alert danger">${esc(x)}</div>`).join(''); return; }
        let mensaje = 'Perfil guardado';
        if (editando) {
          // El plan guardado solo se regenera si cambió algo de lo que lo define (paso 3.1).
          const antes = editando.data;
          const regenerado = ALMACEN.actualizarDatos(editando, r.datos, { planId: ctx.id(), ahora: ctx.ahora() });
          if (regenerado && editando.planGuardado.cambioPorLesion) mensaje = 'Perfil guardado. Tu plan cambió por la lesión: revísalo en Entreno.';
          if (ctx.alCambiarDatos) ctx.alCambiarDatos(editando, antes); // DEC-056: el ajuste de la dieta
          alm.activeId = editando.id;
        } else {
          const p = ALMACEN.crearPerfil(r.datos, { id: ctx.id(), planId: ctx.id(), ahora: ctx.ahora() });
          alm.profiles.push(p); alm.activeId = p.id;
        }
        guardar(); ctx.aviso(mensaje); ir('plan');
      };
    }

    /* ---------- Progreso por variante (la sección de peso y medidas sigue en app.js) ---------- */
    function renderProgreso() {
      raiz.innerHTML = '<div id="progreso"></div>';
      PROGRESO.montarProgreso(q('#progreso'), { perfil: activo, guardar, ahora: ctx.ahora, reloj: ctx.reloj, aviso: ctx.aviso, confirmar: ctx.confirmar, sesionActivaId: ctx.sesionActivaId || (() => null), enPausa: p => ENGINE.computeHealthScreen(ENGINE.normalizeProfile(p.data)).blocked, cabeza: ctx.cabezaProgreso || (() => null) });
    }

    /* ---------- Plan (pestaña Entreno) ---------- */
    function renderPlan() {
      const p = activo();
      if (!p) { raiz.innerHTML = '<div class="empty"><p>Crea un perfil para ver su plan.</p><button class="btn btn-primary" id="e-new">Nuevo perfil</button></div>'; q('#e-new').onclick = () => ir('perfil'); return; }
      // DEC-009: si el tamizaje bloquea, no se muestra el plan. Se normaliza primero, porque un perfil guardado puede
      // no traer `health` (por ejemplo, uno importado) y el tamizaje lo necesita armado.
      const salud = ENGINE.computeHealthScreen(ENGINE.normalizeProfile(p.data));
      if (salud.blocked) { raiz.innerHTML = ''; ctx.pantallaBloqueo(raiz, p, salud); return; }
      const sesiones = p.planGuardado.plan.sesiones, siguiente = ctx.siguiente ? ctx.siguiente(p) : 0;
      if (elegido == null || !sesiones[elegido]) elegido = siguiente;
      const semana = CIERRE.semana(p.sessions, sesiones.map(s => s.nombre), ctx.ahora()), avisoDescarga = DESCARGA.avisoDeDescarga(p, ctx.ahora());
      raiz.innerHTML = `<div id="entreno">${ENTRENO.htmlEntreno({ datos: p.data, workouts: p.workouts, guardado: p.planGuardado, dolor: DOLOR_DIARIO.html(p.painFlags || {}, { hoy: ctx.ahora(), hora: new Date(ctx.reloj()).getHours(), enCurso: ctx.idEnCurso ? ctx.idEnCurso() : null }), avisoDescarga, sugerencias: sesiones.map((s, i) => SESION_PANTALLA.sugerenciasDelDia(p, i, ctx.ahora())), siguiente, elegido, semana, sesionEnCurso: ctx.sesionEnCurso ? ctx.sesionEnCurso(p) : false })}</div>`;
      ESCENAS.animar();
      DOLOR_DIARIO.conectar(raiz, { perfil: p, hoy: ctx.ahora(), aviso: ctx.aviso, repintar: renderPlan, guardar: () => { p.updatedAt = ctx.ahora(); guardar(); } }); // DEC-073
      const reanudar = q('#btn-reanudar'); if (reanudar) reanudar.onclick = () => ctx.alReanudar(); // DEC-042
      const regenerar = () => { p.planGuardado = PLAN.regenerar(p.data, { id: ctx.id(), ahora: ctx.ahora() }); p.updatedAt = ctx.ahora(); guardar(); ctx.aviso('Plan regenerado'); renderPlan(); };
      raiz.querySelectorAll('[data-regenerar], [data-aplicar-version]').forEach(b => b.onclick = regenerar);
      // DEC-046: "Ahora no" calla la pregunta hasta la próxima versión del generador (y la de los excluidos, hasta que cambie la lista, DEC-070); "Entendido" cierra el aviso del cambio por lesión.
      raiz.querySelectorAll('[data-ahora-no]').forEach(b => b.onclick = () => { p.planGuardado.ahoraNo = PLAN.VERSION_MOTOR; p.planGuardado.ahoraNoExcluidos = PLAN.claveExcluidos(p.data); guardar(); renderPlan(); });
      raiz.querySelectorAll('[data-entendido]').forEach(b => b.onclick = () => { delete p.planGuardado.cambioPorLesion; guardar(); renderPlan(); });
      // DEC-057: descarga. Los botones solo anotan la fecha; el plan no cambia.
      raiz.querySelectorAll('[data-descarga]').forEach(b => b.onclick = () => {
        ({ empezar: DESCARGA.empezar, 'ahora-no': DESCARGA.ahoraNo, deshacer: DESCARGA.deshacer })[b.dataset.descarga](p, ctx.ahora());
        p.updatedAt = ctx.ahora(); guardar(); renderPlan();
      });
      raiz.querySelectorAll('[data-salida]').forEach(b => b.onclick = () => {
        const aviso = AVISO.avisoPendiente(AVISO.construirAviso(p.planGuardado.plan), p.data, p.planGuardado);
        const salida = aviso.salidas.find(s => s.id === b.dataset.salida);
        const r = AVISO.aplicarSalida(salida, p.data, p.planGuardado, { ahora: ctx.ahora() });
        // DEC-070: con otros días o minutos, lo que excluyó puede dejar un músculo bajo su mínimo: no se aplica y se dice por qué.
        const noAcepta = r.perfil === p.data ? [] : EXCLUSIONES.errores(r.perfil);
        if (noAcepta.length) { ctx.aviso(noAcepta.join(' ')); return; }
        p.data = r.perfil; p.planGuardado = r.planGuardado;
        // "Más tiempo" y "más días" cambian el perfil: el plan se regenera (y la aceptación, que caduca, se vuelve a pedir si hace falta).
        if (PLAN.estadoDelPlan(p.planGuardado, p.data).regenerar) p.planGuardado = PLAN.regenerar(p.data, { id: ctx.id(), ahora: ctx.ahora() });
        p.updatedAt = ctx.ahora(); guardar(); renderPlan();
      });
      // DEC-058: se ve un día a la vez; tocar otro cambia la lista y la montaña de arriba.
      raiz.querySelectorAll('[data-toggle-day]').forEach(btn => btn.onclick = () => {
        elegido = Number(btn.dataset.toggleDay);
        raiz.querySelectorAll('[data-toggle-day]').forEach(b => {
          const abierto = b === btn, cuerpo = q('#day-body-' + b.dataset.toggleDay);
          b.setAttribute('aria-expanded', String(abierto)); cuerpo.hidden = !abierto; cuerpo.inert = !abierto;
        });
        q('#cielo-dia').innerHTML = ENTRENO.htmlCielo(sesiones[elegido], elegido, semana, !!avisoDescarga && avisoDescarga.tipo === 'en-descarga');
        ESCENAS.animar();
      });
      raiz.querySelectorAll('[data-start-session]').forEach(btn => btn.onclick = () => ctx.alIniciarSesion && ctx.alIniciarSesion(Number(btn.dataset.startSession), p, 0));
      // "Hoy tengo X min": la misma sesión con el tiempo de hoy; no toca el plan guardado.
      raiz.querySelectorAll('[data-start-session-short]').forEach(btn => btn.onclick = () => {
        const i = Number(btn.dataset.startSessionShort), min = parseFloat(raiz.querySelector(`[data-hoy-min="${i}"]`).value);
        if (!(min > 0)) { ctx.aviso('Escribe cuántos minutos tienes hoy.'); return; }
        ctx.alIniciarSesion && ctx.alIniciarSesion(i, p, min);
      });
    }

    render();
    return { render, ir, activo };
  }

  return { montar };
});
