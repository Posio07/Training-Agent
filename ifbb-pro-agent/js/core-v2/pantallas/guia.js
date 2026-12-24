/* La guía de un ejercicio (DEC-059): el compañero hace el movimiento, dibujado antes en Blender, con sus pasos y su fuente.
 *
 * No hay 3D en vivo: cada vista es una hoja de 20 cuadros y el teléfono solo cambia de cuadro. Los datos están en `js/guias.js`.
 * Los dibujos pesan unos 10 MB, así que no van en la precarga de la app: se guardan aparte, en `GUARDADO`, una sola vez. Con wifi se descargan solos; con datos
 * del plan, solo si el usuario lo pide desde Perfil; y el que se abre queda guardado. `sw.js` los sirve sin conexión y no los borra al actualizar la app. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../../knowledge.js'), require('../catalogo.js'), require('../../guias.js'), require('./comun.js'), require('./logros.js'));
  else root.CORE_V2_GUIA = factory(root.KNOWLEDGE, root.CORE_V2_CATALOGO, root.GUIAS_EJERCICIOS, root.CORE_V2_COMUN, root.CORE_V2_LOGROS_PANTALLA);
})(typeof self !== 'undefined' ? self : this, function (K, CATALOGO, DATOS, COMUN, LOGROS) {
  'use strict';
  const { esc, icon } = COMUN, { GUIAS, CUADROS, archivo } = DATOS;
  const archivos = () => DATOS.archivos().concat(LOGROS.archivosDeMedallas()); // lo que se guarda para usar sin conexión: las guías y las medallas grandes (DEC-060)
  const GUARDADO = 'cumbre-guias-1'; // si un dibujo cambia, sube el número aquí y en sw.js
  const quieto = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const nombreDe = id => CATALOGO.variantePorId(id).nombre;

  /* ---------- HTML (puro) ---------- */
  const boton = id => (GUIAS[id] ? `<button type="button" class="vg" data-guia="${esc(id)}" aria-label="Guía: cómo se hace ${esc(nombreDe(id))}">${icon('ver')}Guía</button>` : '');
  // `e`: { id, vista (0 o 1), paso (null: todo de corrido) }.
  function htmlGuia(e) {
    const g = GUIAS[e.id], nombre = nombreDe(e.id);
    const fuentes = (g.fuentes || []).map(f => `<span>${esc(K.SOURCES[f].short)}</span>`).join('') + (g.nota ? `<span>${esc(`La fuente lo describe ${g.nota}`)}</span>` : '');
    return `<div class="hoja" role="dialog" aria-modal="true" aria-label="Guía: ${esc(nombre)}"><div class="hoja-tit"><h3>${esc(nombre)}</h3><button data-guia-cerrar aria-label="Cerrar">${icon('close')}</button></div>
      <div class="g-marco"><div class="g-sup"><b class="g-fase" aria-hidden="true"></b><div class="g-vistas" role="group" aria-label="Ángulo">${g.vistas.map((t, i) => `<button data-guia-vista="${i}" aria-pressed="${e.vista === i}">${esc(t)}</button>`).join('')}</div></div>
        <div class="g-caja" role="img" aria-label="${esc(nombre)}, ${esc(g.vistas[e.vista].toLowerCase())}"><i class="g-cuadro"></i><p class="g-sin" hidden>No se pudo cargar el dibujo. Ábrelo una vez con internet y queda guardado.</p></div></div>
      <p class="g-trabaja"><i aria-hidden="true"></i><span>${esc(g.trabaja)}</span></p>${CATALOGO.evidenciaPorVerificar(e.id) ? `<div><span class="ver">${icon('lupa')}Evidencia por verificar</span></div>` : ''}
      <ol class="g-pasos${g.pasos ? '' : ' cortos'}">${g.fases.map((t, i) => `<li><button data-guia-paso="${i}" aria-pressed="${e.paso === i}"><b class="cifra">${i + 1}</b><span><b>${esc(t)}</b>${g.pasos ? esc(g.pasos[i]) : ''}</span></button></li>`).join('')}</ol>
      ${g.pasos ? '' : '<div class="g-falta"><b>Pasos por escribir</b><p>Aquí ves el movimiento, pero todavía no tengo una fuente para explicarlo paso a paso. Si es tu primera vez, pide ayuda a un entrenador.</p></div>'}
      ${g.evita ? `<p class="sm-aviso g-evita">${icon('alerta')}<span><b>Evita</b> ${esc(g.evita)}</span></p>` : ''}
      ${e.paso == null ? '<p class="help">Toca un paso para verlo solo.</p>' : '<button class="seg centro" data-guia-corrido>Ver todo de corrido</button>'}
      ${fuentes ? `<p class="g-fuentes">${fuentes}</p>` : ''}</div>`;
  }
  const suave = t => t * t * (3 - 2 * t);
  // Qué se ve a los `ms` de empezar: [fase, avance de 0 a 1]. Espera, va, aguanta y vuelve; con un paso elegido repite solo ese.
  function cuadroDe(g, paso, ms, sinMover) {
    const [ida, vuelta] = g.ms;
    if (sinMover) return paso === 1 ? [1, 1] : [paso || 0, 0];
    if (paso === 0) return [0, 0];
    if (paso === 1) return [1, suave(Math.min(1, (ms % (ida + 900)) / ida))];
    if (paso === 2) return [2, 1 - suave(Math.min(1, (ms % (vuelta + 900)) / vuelta))];
    if (g.pausa === 0) { // caminar: un pie y el otro, sin parar
      if (ms < 900) return [0, 0];
      const t = (ms - 900) % (ida + vuelta);
      return t < ida ? [1, t / ida] : [2, 1 - (t - ida) / vuelta];
    }
    const pausa = g.pausa == null ? 450 : g.pausa;
    let t = ms % (1300 + ida + pausa + vuelta);
    if (t < 1300) return [0, 0];
    t -= 1300; if (t < ida) return [1, suave(t / ida)];
    t -= ida; if (t < pausa) return [1, 1];
    return [2, 1 - suave((t - pausa) / vuelta)];
  }

  /* ---------- La hoja ---------- */
  let abierta = null, t0 = 0, corriendo = false, volverA = null;
  const raiz = () => document.getElementById('guia-raiz');
  function abrir(id) {
    if (!GUIAS[id]) return;
    volverA = document.activeElement; abierta = { id, vista: 0, paso: null };
    const r = document.createElement('div'); r.id = 'guia-raiz'; r.className = 'velo'; document.body.append(r);
    r.addEventListener('click', tocar);
    pintar(); r.querySelector('[data-guia-cerrar]').focus({ preventScroll: true });
  }
  function cerrar() { const r = raiz(); if (r) r.remove(); abierta = null; if (volverA && volverA.isConnected) volverA.focus({ preventScroll: true }); volverA = null; }
  function tocar(ev) {
    const b = ev.target.closest('button');
    if (ev.target === raiz() || (b && 'guiaCerrar' in b.dataset)) { cerrar(); return; }
    if (!b) return;
    if (b.dataset.guiaVista) abierta.vista = Number(b.dataset.guiaVista);
    else if (b.dataset.guiaPaso) { const p = Number(b.dataset.guiaPaso); abierta.paso = abierta.paso === p ? null : p; }
    else abierta.paso = null;
    const clave = ['guiaVista', 'guiaPaso'].find(k => b.dataset[k]), valor = clave && b.dataset[clave];
    pintar();
    const mismo = clave && Array.from(raiz().querySelectorAll('button')).find(x => x.dataset[clave] === valor); // el foco sigue en lo que tocó
    if (mismo) mismo.focus({ preventScroll: true });
  }
  function pintar() {
    const r = raiz(), ya = r.querySelector('.hoja'), y = ya ? ya.scrollTop : 0;
    r.innerHTML = htmlGuia(abierta);
    const h = r.querySelector('.hoja'), c = r.querySelector('.g-cuadro'), g = GUIAS[abierta.id], u = archivo(g.hoja, abierta.vista), im = new Image();
    if (ya) { h.style.animation = 'none'; h.scrollTop = y; }
    im.onload = () => { if (c.isConnected) { c.style.backgroundImage = `url(${u})`; t0 = performance.now(); } };
    im.onerror = () => { r.querySelector('.g-sin').hidden = false; };
    im.src = u; t0 = performance.now();
    new Image().src = archivo(g.hoja, 1 - abierta.vista); // el otro ángulo queda listo
    if (!corriendo) { corriendo = true; requestAnimationFrame(mover); }
  }
  function mover(t) {
    const c = abierta && document.querySelector('#guia-raiz .g-cuadro');
    if (!c) { corriendo = false; return; }
    const g = GUIAS[abierta.id], [fase, u] = cuadroDe(g, abierta.paso, Math.max(0, t - t0), quieto()), k = Math.round(u * (CUADROS - 1));
    if (c.dataset.k !== String(k)) { c.dataset.k = k; c.style.backgroundPosition = `${(k % 5) * 25}% ${(Math.floor(k / 5) * 100) / 3}%`; }
    const b = document.querySelector('.g-fase');
    if (b.textContent !== g.fases[fase]) { b.textContent = g.fases[fase]; document.querySelectorAll('.g-pasos li').forEach((l, i) => l.classList.toggle('ya', i === fase)); }
    requestAnimationFrame(mover);
  }

  /* ---------- Sin conexión ---------- */
  const puede = () => typeof caches !== 'undefined' && 'serviceWorker' in navigator;
  const lleno = () => archivos().length;
  async function faltan() {
    const c = await caches.open(GUARDADO), ya = new Set((await c.keys()).map(r => new URL(r.url).pathname.split('/').pop()));
    return archivos().filter(u => !ya.has(u.split('/').pop()));
  }
  let bajando = null; // la descarga en curso: una sola a la vez
  let alAvanzar = () => {};
  // Devuelve 'listo' o 'corte'. Lo ya guardado no se vuelve a bajar.
  function descargar(seguir) {
    if (!bajando) bajando = (async () => {
      try {
        const c = await caches.open(GUARDADO), l = await faltan(), total = lleno();
        for (let i = 0; i < l.length; i++) {
          if (seguir && !seguir()) return 'corte';
          alAvanzar(total - l.length + i, total);
          const r = await fetch(l[i], { priority: 'low' });
          if (!r.ok) return 'corte';
          await c.put(l[i], r);
        }
        return 'listo';
      } catch (e) { return 'corte'; } finally { bajando = null; }
    })();
    return bajando;
  }
  const conWifi = () => { const c = navigator.connection; return !!c && c.type === 'wifi' && !c.saveData; };
  // Al abrir la app: con wifi y sin ahorro de datos, se descargan solas y sin avisar. Si el navegador no dice qué conexión hay, no se baja nada sin permiso.
  function descargarConWifi() {
    if (!puede() || !navigator.connection) return;
    const ir = () => { if (conWifi()) descargar(conWifi); };
    setTimeout(ir, 6000); navigator.connection.addEventListener('change', ir);
  }

  /* ---------- El plegable de Perfil ---------- */
  const htmlLista = () => `<details id="d-guias"><summary>Guías de ejercicios (${Object.keys(GUIAS).length})</summary>${puede() ? '<div id="guias-estado" aria-live="polite"></div>' : ''}<p class="help">Son para consultar. Lo que te toca, y lo que se evita por una lesión, está en Entreno.</p>
    ${[...new Set(Object.keys(GUIAS).map(id => CATALOGO.grupoDe(id) || ''))].map(gr => `<p class="fuerte g-grupo">${esc(K.MUSCLE_LABELS[gr] || 'Funcionales')}</p><div class="g-lista">${Object.keys(GUIAS).filter(id => (CATALOGO.grupoDe(id) || '') === gr).map(id => `<button type="button" class="seg" data-guia="${esc(id)}">${esc(nombreDe(id))}${GUIAS[id].pasos ? '' : '<small>Pasos por escribir</small>'}</button>`).join('')}</div>`).join('')}</details>`;
  async function conectarLista() {
    const e = document.getElementById('guias-estado');
    if (!e) return;
    const texto = (t, b) => { if (e.isConnected) { e.innerHTML = `<p class="help">${t}</p>${b ? `<button type="button" class="btn" id="guias-bajar">${b}</button>` : ''}`; const x = e.querySelector('button'); if (x) x.onclick = bajar; } };
    const estado = async corte => { const f = (await faltan()).length; texto(!f ? 'Guardadas en este teléfono: funcionan sin conexión.' : corte ? 'La descarga se cortó. Lo que ya bajó queda guardado.' : `${conWifi() ? 'Se guardan solas con wifi.' : 'Guárdalas para verlas sin conexión.'} Son unos ${Math.max(1, Math.round((f * 13.8) / lleno()))} MB.`, f ? (corte ? 'Seguir con la descarga' : 'Guardar ahora') : ''); };
    const bajar = async () => { alAvanzar = (n, total) => texto(`Guardando ${n} de ${total}…`); const r = await descargar(); alAvanzar = () => {}; await estado(r !== 'listo'); };
    if (bajando) bajar(); else await estado(false);
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('click', ev => { const b = ev.target.closest && ev.target.closest('[data-guia]'); if (b) abrir(b.dataset.guia); });
    document.addEventListener('keydown', ev => {
      if (!abierta) return;
      if (ev.key === 'Escape') { cerrar(); return; }
      if (ev.key !== 'Tab') return; // el foco no sale de la hoja
      const l = raiz().querySelectorAll('button'), a = l[0], z = l[l.length - 1], f = document.activeElement;
      if (!raiz().contains(f) || (ev.shiftKey && f === a)) { ev.preventDefault(); z.focus(); } else if (!ev.shiftKey && f === z) { ev.preventDefault(); a.focus(); }
    });
  }

  return { GUARDADO, boton, htmlGuia, cuadroDe, htmlLista, conectarLista, descargarConWifi };
});
