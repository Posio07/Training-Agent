/* Las guías de uso de la app (DEC-074): la primera vez que se abre cada función, Ketti señala los botones de verdad en tres pasos o menos.
 *
 * Salen solas una vez por perfil (`perfil.guiasVistas`, que no se exporta) y siempre se pueden saltar o volver a ver con «Ver tutorial». Nunca salen con una serie
 * empezada ni con el descanso corriendo: la de la sesión solo se abre al empezarla. Enseñan a usar la app; cómo se hace cada ejercicio está en `guia.js`. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../../peso.js'), require('../../cumbre/escenas.js'), require('./comun.js'));
  else root.CORE_V2_TUTORIAL = factory(root.PESO, root.CUMBRE_ESCENAS, root.CORE_V2_COMUN);
})(typeof self !== 'undefined' ? self : this, function (PESO, ESCENAS, COMUN) {
  'use strict';
  const { esc } = COMUN;

  // `en`: lo que señala. Si no está en la pantalla, la guía automática se salta ese paso y «Ver tutorial» lo cuenta sin señalar.
  const TUTORIALES = {
    entreno: { nombre: 'Tu plan', pasos: [
      { en: '.dias', titulo: 'Elige el día', texto: 'Ya está marcado el que sigue. Toca otro si quieres cambiar.' },
      { en: '.session-body:not([hidden]) .ruta .vg', titulo: 'Mira cómo se hace', texto: 'Toca Guía en cualquier ejercicio y te muestro el movimiento.' },
      { en: '.session-body:not([hidden]) [data-start-session]', titulo: 'Empieza aquí', texto: 'Se abre tu sesión y ahí anotas cada serie.' },
    ] },
    sesion: { nombre: 'Anotar tus series', pasos: [
      { en: '.mandos', titulo: 'Pon lo que levantaste', texto: 'Arriba del número dice qué peso anotar. Cambia según el ejercicio.' },
      { en: '[data-sm-done]', titulo: 'Tócalo al terminar la serie', texto: 'Se guarda y empieza el descanso. ¿Te equivocaste? Toca esa serie arriba y corrígela.' },
      { en: '#sm-duele', titulo: 'Si algo te duele', texto: 'Anótalo aquí. Hoy no te propongo subir de peso en ese ejercicio.' },
    ] },
    progreso: { nombre: 'Tu progreso', pasos: [
      { en: '#log-form', titulo: 'Anota tu peso', texto: `En ayunas, ${PESO.PESAJES_POR_SEMANA} días por semana o más. Un día suelto no dice mucho: miro el promedio.` },
      { en: '#progreso-variante .hist-session', titulo: 'Revisa lo que anotaste', texto: '¿Un peso quedó mal? Abre esa sesión y toca la serie para corregirla.' },
    ] },
    dolor: { nombre: 'Cómo amaneció la zona', pasos: [
      { en: '[data-dolor-pregunta]', titulo: 'Compara con antes de entrenar', texto: 'Si está peor, cuido esa zona: sin subir de peso en lo que más la carga.' },
    ] },
  };

  const vista = (perfil, id) => !!(perfil && perfil.guiasVistas && perfil.guiasVistas[id]);

  /* ---------- HTML (puro) ---------- */
  const boton = id => `<button type="button" class="liso" data-tutorial="${esc(id)}">Ver tutorial</button>`;
  const htmlLista = () => `<details id="d-tutoriales"><summary>Cómo usar la app (${Object.keys(TUTORIALES).length})</summary><div class="g-lista">${Object.keys(TUTORIALES).map(id => `<button type="button" class="seg" data-tutorial="${esc(id)}">${esc(TUTORIALES[id].nombre)}</button>`).join('')}</div></details>`;
  function htmlPaso(pasos, k) {
    const p = pasos[k], ultimo = k === pasos.length - 1;
    return `<svg class="tuto-ketti" viewBox="-85 -165 175 175" aria-hidden="true">${ESCENAS.companero({ mov: 'saluda', cara: 'neutro' })}</svg>
      <div><h3 id="tuto-tit">${esc(p.titulo)}</h3><p id="tuto-txt">${esc(p.texto)}</p></div>
      <div class="tuto-pie">${pasos.length > 1 ? `<span>${k + 1} de ${pasos.length}</span>` : '<span></span>'}${ultimo ? '' : '<button type="button" class="liso" data-tuto-saltar>Saltar</button>'}<button type="button" class="seg" data-tuto-sigue>${ultimo ? 'Entendido' : 'Siguiente'}</button></div>`;
  }

  /* ---------- En la pantalla ---------- */
  let abierto = null; // { pasos, k, volverA }
  const visible = sel => Array.from(document.querySelectorAll(sel)).find(e => e.getClientRects().length) || null;
  const raiz = () => document.getElementById('tuto');

  // `pedida`: la pidió el usuario, así que se ve aunque no esté lo que señala. Devuelve si se abrió.
  function abrir(id, pedida) {
    if (abierto || !TUTORIALES[id]) return false;
    const pasos = TUTORIALES[id].pasos.filter(p => pedida || visible(p.en));
    if (!pasos.length) return false;
    abierto = { pasos, k: 0, volverA: document.activeElement };
    const r = document.createElement('div'); r.id = 'tuto';
    r.innerHTML = '<div class="tuto-foco" aria-hidden="true"></div><div class="tuto-caja" role="dialog" aria-modal="true" aria-labelledby="tuto-tit" aria-describedby="tuto-txt" aria-live="polite"></div>';
    document.body.append(r);
    r.addEventListener('click', ev => { const b = ev.target.closest('button'); if (!b) return; if ('tutoSaltar' in b.dataset || abierto.k === abierto.pasos.length - 1) cerrar(); else { abierto.k++; pintar(); } });
    pintar();
    return true;
  }
  function cerrar() {
    const r = raiz(), a = abierto; abierto = null;
    if (r) r.remove();
    if (a && a.volverA && a.volverA.isConnected) a.volverA.focus({ preventScroll: true });
  }
  function pintar() {
    const e = visible(abierto.pasos[abierto.k].en);
    raiz().querySelector('.tuto-caja').innerHTML = htmlPaso(abierto.pasos, abierto.k); ESCENAS.animar(); // pone a Ketti en su pose
    if (e) e.scrollIntoView({ block: e.offsetHeight > innerHeight / 2 ? 'start' : 'center' });
    ubicar();
    raiz().querySelector('[data-tuto-sigue]').focus({ preventScroll: true });
  }
  // El hueco va sobre lo que señala y la caja, del lado donde queda más pantalla libre.
  function ubicar() {
    if (!abierto || !raiz()) return;
    const e = visible(abierto.pasos[abierto.k].en), foco = raiz().querySelector('.tuto-foco'), caja = raiz().querySelector('.tuto-caja');
    foco.classList.toggle('sin', !e); caja.classList.remove('arriba');
    if (!e) return;
    const c = e.getBoundingClientRect(), m = 6, arriba = Math.max(4, c.top - m), libre = innerHeight - caja.offsetHeight - 28;
    const abajo = Math.min(innerHeight - 4, c.bottom + m), cajaArriba = innerHeight - abajo < arriba;
    caja.classList.toggle('arriba', cajaArriba);
    // Algo más alto que la pantalla se señala hasta donde deja ver la caja.
    const y0 = cajaArriba ? Math.max(arriba, innerHeight - libre) : arriba, y1 = cajaArriba ? abajo : Math.min(abajo, libre);
    Object.assign(foco.style, { left: `${Math.max(4, c.left - m)}px`, top: `${y0}px`, width: `${Math.min(innerWidth - 8, c.width + 2 * m)}px`, height: `${Math.max(0, y1 - y0)}px` });
  }

  // La primera vez de cada función. Se anota al abrirla: si la app se cierra a medias, no vuelve a salir sola. Devuelve si se abrió.
  function primeraVez(id, perfil, guardar) {
    if (!perfil || vista(perfil, id) || !abrir(id, false)) return false;
    anotar(id, perfil, guardar); return true;
  }
  const anotar = (id, perfil, guardar) => { if (perfil && !vista(perfil, id)) { perfil.guiasVistas = Object.assign({}, perfil.guiasVistas, { [id]: true }); guardar(); } };
  // «Ver tutorial»: también cuenta como vista, para que después no salga sola.
  function aPedido(id, perfil, guardar) { if (abrir(id, true)) anotar(id, perfil, guardar); }

  if (typeof document !== 'undefined') {
    window.addEventListener('resize', ubicar);
    document.addEventListener('scroll', ubicar, { capture: true, passive: true }); // si la página de atrás se mueve, el hueco la sigue
    document.addEventListener('keydown', ev => {
      if (!abierto) return;
      if (ev.key === 'Escape') { cerrar(); return; }
      if (ev.key !== 'Tab') return; // el foco no sale de la guía
      const l = raiz().querySelectorAll('button'), a = l[0], z = l[l.length - 1], f = document.activeElement;
      if (!raiz().contains(f) || (ev.shiftKey && f === a)) { ev.preventDefault(); z.focus(); } else if (!ev.shiftKey && f === z) { ev.preventDefault(); a.focus(); }
    }, true);
  }

  return { TUTORIALES, vista, boton, htmlLista, htmlPaso, aPedido, primeraVez };
});
