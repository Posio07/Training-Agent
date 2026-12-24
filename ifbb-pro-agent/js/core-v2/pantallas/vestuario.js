/* El vestuario de Ketti (DEC-067): el probador (el cuerpo 3D que gira y el dibujo de las demás pantallas) y las prendas. Cada toque se guarda y se ve al momento.
 * Qué hay para ponerse y cómo se dibuja está en `cumbre/ropa.js`. Sin 3D queda el dibujo, grande. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../../cumbre/ropa.js'), require('../../cumbre/cuerpo.js'), require('../../cumbre/escenas.js'), require('./comun.js'));
  else root.CORE_V2_VESTUARIO = factory(root.CUMBRE_ROPA, root.CUMBRE_CUERPO, root.CUMBRE_ESCENAS, root.CORE_V2_COMUN);
})(typeof self !== 'undefined' ? self : this, function (ROPA, CUERPO, ESCENAS, COMUN) {
  'use strict';
  const { esc, icon } = COMUN;
  const SECCIONES = [['cabeza', 'En la cabeza', true], ['ropa', 'Ropa', false], ['lentes', 'Lentes', true], ['rasgo', 'Cara', true], ['color', 'Color de la ropa', false], ['piel', 'Color de Ketti', false]]; // el tercero: se mira de cerca
  const FRENTE = 0.35;

  const muneco = (x, mov) => `<svg viewBox="-108 -206 216 216" aria-hidden="true">${ESCENAS.companero({ mov, cara: 'orgullo', asa: 0.4, sem: 4, ropa: x })}</svg>`;
  // Una prenda por ganar (DEC-069) se ve en gris, con la medalla que la abre; tocarla dice cómo se gana.
  const falta = (l, id) => l.find(m => m.id === ROPA.PREMIOS[id]) || { nombre: 'Medallas', pide: 'Míralas en Progreso' }; // sin la lista, si un dato raro la rompió
  function boton(k, [id, n, c], medallas, ganadas) {
    const abierta = ROPA.abierta(id, ganadas), m = abierta ? null : falta(medallas, id);
    return `<button type="button" data-parte="${k}" data-id="${id}"${abierta ? '' : ' class="cerrada" data-cerrada'}>${c ? `<i class="tono" style="background:${c}" aria-hidden="true"></i>` : ROPA.icono(id)}<span>${esc(n)}</span>${abierta ? '' : `<small>Con «${esc(m.nombre)}»</small>`}</button>`;
  }
  // `medallas`: LOGROS.medallas del perfil.
  function html(puesta, medallas) {
    const x = ROPA.leer(puesta), ganadas = medallas.filter(m => m.fecha).map(m => m.id), faltan = Object.keys(ROPA.PREMIOS).filter(id => !ROPA.abierta(id, ganadas)).length;
    return `<div class="lienzo vest-tit"><h2 class="tit">Viste a Ketti</h2><p>Se queda así en toda la app.${faltan ? ` ${faltan === 1 ? 'Falta 1 prenda que llega' : `Faltan ${faltan} prendas que llegan`} con tus medallas.` : ''}</p></div>
      <div class="card probador" id="probador"></div>
      <div class="card"><h3>Looks</h3><div class="vest-looks">${ROPA.LOOKS.map(([id, n, l]) => `<button type="button" data-look="${id}">${muneco(l, 'quieto')}<span>${esc(n)}</span></button>`).join('')}</div>
        <button type="button" class="btn btn-block" id="btn-sorpresa">Sorpréndeme</button></div>
      ${SECCIONES.map(([k, t]) => `<div class="card"><h3 id="vest-${k}">${t}</h3><div class="vest-op${ROPA.PARTES[k][0][2] ? ' tonos' : ''}" role="group" aria-labelledby="vest-${k}">${ROPA.PARTES[k].map(o => boton(k, o, medallas, ganadas)).join('')}</div></div>`).join('')}
      <div class="lienzo"><p class="nota">En las guías de ejercicios sale con su ropa de siempre. En «Tu cuerpo esta semana» y al marcar dónde te duele solo lleva lo de la cabeza y la cara, para que se vea el cuerpo.</p><button type="button" class="gran" id="btn-ropa-lista">Listo</button></div>`;
  }

  // `guardar(x)`: guarda lo que se puso. `salir()`: vuelve a Perfil.
  // `aviso(texto)`: el mensaje corto de la app.
  function conectar(raiz, puesta, medallas, guardar, salir, aviso) {
    let x = ROPA.leer(puesta), cerca = false;
    const ganadas = medallas.filter(m => m.fecha).map(m => m.id);
    const caja = raiz.querySelector('#probador');
    const pintar = () => {
      ROPA.usar(x);
      const tresD = CUERPO.vivo(), mini = `<div class="vest-mini">${muneco(x, 'saluda')}</div>`;
      if (!tresD) { caja.classList.add('plano'); caja.innerHTML = mini; }
      else {
        caja.classList.remove('plano'); // si el 3D se perdió y volvió
        if (!caja.querySelector('.vest-3d')) caja.innerHTML = '<div class="vest-3d"></div><div class="vest-chapa"></div>';
        caja.querySelector('.vest-chapa').innerHTML = mini;
        try { CUERPO.pon(caja.querySelector('.vest-3d'), { v: Array(12).fill([0, 0, 0, -1]), t: 'Ketti de cuerpo entero. Gíralo con el dedo o con las flechas.', vestida: true, cerca, sin: () => { if (caja.isConnected) pintar(); } }); } catch (e) { console.warn('Cumbre: falló el probador', e); caja.classList.add('plano'); caja.innerHTML = mini; }
      }
      const look = ROPA.lookDe(x);
      raiz.querySelectorAll('[data-look]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.look === look)));
      raiz.querySelectorAll('[data-parte]').forEach(b => b.setAttribute('aria-pressed', String(x[b.dataset.parte] === b.dataset.id)));
      ESCENAS.animar();
    };
    const poner = (n, deCerca) => { x = ROPA.leer(n); cerca = deCerca; pintar(); guardar(x); };
    raiz.querySelectorAll('[data-parte]').forEach(b => b.onclick = () => {
      if ('cerrada' in b.dataset && x[b.dataset.parte] !== b.dataset.id) { const m = falta(medallas, b.dataset.id); aviso(`Llega con la medalla «${m.nombre}». ${m.pide}.`); return; }
      const k = b.dataset.parte, deCerca = SECCIONES.find(s => s[0] === k)[2];
      poner(Object.assign({}, x, { [k]: b.dataset.id }), deCerca);
      if (CUERPO.vivo() && Math.cos(CUERPO.giro) < 0.6 && k !== 'ropa') CUERPO.gira(FRENTE);
      if (CUERPO.vivo() && k === 'ropa') CUERPO.gira(b.dataset.id === 'capa' ? Math.PI - 0.6 : FRENTE); // la capa se ve por detrás
    });
    raiz.querySelectorAll('[data-look]').forEach(b => b.onclick = () => { poner(ROPA.LOOKS.find(l => l[0] === b.dataset.look)[2], false); if (CUERPO.vivo()) CUERPO.gira(FRENTE); });
    raiz.querySelector('#btn-sorpresa').onclick = () => { poner(ROPA.sorpresa(x, Math.random, ganadas), false); if (CUERPO.vivo()) CUERPO.gira(FRENTE); };
    raiz.querySelector('#btn-ropa-lista').onclick = salir;
    pintar();
    if (CUERPO.vivo()) CUERPO.gira(FRENTE, true);
  }
  return { html, conectar };
});
