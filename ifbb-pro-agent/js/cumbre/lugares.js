/* Cumbre (DEC-059). Los lugares del mundo 3D y el vuelo de la cámara entre ellos.
 *
 * Entreno es la montaña; Dieta, la cocina del campamento; Perfil, la carpa; Progreso, una cresta que es la gráfica de fuerza. Están en el mismo mundo: al
 * cambiar de pestaña la cámara vuela de uno a otro en menos de medio segundo, y mientras vuela se puede tocar todo.
 * `escenas.js` escribe el HTML de cada cielo y después llama a `montar()`, que pone el lienzo de `mundo.js` en el cielo que está a la vista. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./companero.js'), require('./montana.js'), require('./mundo.js'));
  else root.CUMBRE_LUGARES = factory(root.CUMBRE_COMPANERO, root.CUMBRE_MONTANA, root.CUMBRE_MUNDO);
})(typeof self !== 'undefined' ? self : this, function (COMP, MONTE, M3) {
  'use strict';
  const { mix, f1, TINTA, companero } = COMP, { fondo, banderita, repisa } = MONTE;
  const ANCHO = 390, VUELO_MS = 440, FRASCOS = [0.31, 0.44, 0.25]; // los frascos de la cocina, cuando no se está en Dieta
  const quieto = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const claro = h => (h === 'noche' ? '#fff8ee' : undefined);

  // El mundo que se está viendo. `clave`: de quién es; `dia`, `semana`, `tramos` (series por ejercicio) y `hechas` deciden la montaña.
  let mundo = { clave: '', dia: 0, semana: 1, tramos: [4, 4, 3], hechas: 0 };
  function fijarMundo(m) { if (m.clave !== mundo.clave || m.semana !== mundo.semana) mundo = m; }
  // Deja listas las montañas de los otros días mientras el teléfono no hace nada, para que tocar un día no espere. Una por turno.
  function calentar(m, dias) {
    if (typeof requestIdleCallback !== 'function' || !M3.vivo()) return;
    const h = MONTE.horaDe(new Date().getHours()), quedan = dias.map((tramos, dia) => ({ dia, semana: m.semana, tramos })).filter(d => d.dia !== m.dia);
    const una = () => { const d = quedan.shift(); if (d && M3.vivo()) { malla(d, h); requestIdleCallback(una); } };
    requestIdleCallback(una);
  }
  const claveDe = (m, h) => [m.dia, m.semana, m.tramos, h].join('|');
  const malla = (m, h) => M3.pide(m.dia, m.semana, h, m.tramos, m.semana);

  /* ---------- Cámaras ----------
   * `ancla`: un punto del mundo que cae siempre en el mismo píxel. Así el compañero nunca se mueve de su sitio; lo que cambia es el mundo alrededor. */
  const CAM = {
    cocina: H => { const K = M3.COC; return { ojo: [K[0] - 0.8, K[1] + 0.05, K[2] + 0.34], mira: [K[0] + 0.02, K[1] + 0.03, K[2] + 0.1], foco: 425, ancla: [[K[0] + 0.02, K[1] + 0.155, K[2] + 0.075], 118, H - 34] }; },
    carpa: H => { const B = M3.CAR; return { ojo: [B[0] - 0.27, B[1] - 1.02, B[2] + 0.25], mira: [B[0] + 0.05, B[1], B[2] + 0.16], foco: 415, ancla: [[B[0], B[1] - 0.1, B[2]], 196, H - 32] }; },
    cresta: H => { const C = M3.CRE; return { ojo: [C[0] - 1.45, C[1] + 0.04, C[2] + 0.62], mira: [C[0], C[1] - 0.02, C[2] + 0.12], foco: 436, ancla: [[C[0], C[1], C[2]], 196, H - 30] }; },
    mapa: (M, H, q, cimaY) => ({ ojo: [-0.9, -5.3, 0.86 + q * 0.42], mira: [0, 0, 0.55], foco: ((q === 1 ? 455 : 492) * H) / 272, ancla: [M.R.c, 288, cimaY] }),
    cerca: (M, H, t, x, y, k) => { const p = M.Q.en(t); return { ojo: [p[0] + 0.32, p[1] - 1.02, p[2] + 0.46 + t * 0.12], mira: [p[0] - 0.05, p[1] + 0.1, p[2]], foco: (330 * k) / 0.74, ancla: [p, x, y] }; },
    cima: (M, x, y) => { const c = M.R.c; return { ojo: [c[0] - 0.8, c[1] - 2.05, c[2] + 0.5], mira: [c[0], c[1], c[2] - 0.42], foco: 420, ancla: [c, x, y] }; },
    mirador: (t, libre) => { const a = libre ? Math.max(0.5, t) : t, z = 0.16 + a * 2.2; return { ojo: [0, -1.45, z], mira: [-0.15, -4.5, z - 0.42 - a * 1.35], foco: 270, ancla: libre ? [[-0.4, -7.5, 1.02], 195, libre + 14] : 0 }; },
  };
  // En el campamento de una sesión a medias, la cámara se aleja lo justo para que la montaña no pase por detrás del título.
  const TITULO_HASTA = 138;
  function camaraCampamento(M, H, t, x, y) {
    const cam = CAM.cerca(M, H, t, x, y, 0.95);
    cam.ojo = cam.ojo.map((v, i) => v + [-0.25, -0.5, 0.05][i]);
    const C = M3.camara(cam, ANCHO, H);
    let alto = y;
    for (let i = 0; i <= 20; i++) alto = Math.min(alto, C.px(M.Q.en(i / 20))[1]);
    if (alto < TITULO_HASTA) cam.foco *= (y - TITULO_HASTA) / (y - alto);
    return cam;
  }

  /* ---------- Piezas SVG sobre el lienzo ---------- */
  const cap = (H, h, sem, libre, id) => `<svg class="cap" viewBox="0 0 ${ANCHO} ${f1(H)}" preserveAspectRatio="none" aria-hidden="true">${fondo(ANCHO, H, h, sem, 0, id, libre, 1)}</svg>`;
  const numeros = (tramos, ok, r) => tramos.slice(0, -1).map((_, i) => `<g class="nu" data-i="${i}"><circle r="${r}" fill="${ok(i) ? '#ff8a4c' : '#0d2f38'}" stroke="#fff8ee" stroke-width="2.5"/><text y="${f1(r * 0.42)}" text-anchor="middle" font-size="${f1(r * 1.25)}" font-weight="800" class="cifra" fill="${ok(i) ? '#0b2a33' : '#fff8ee'}">${i + 1}</text></g>`).join('');
  // Cada número donde lo ve la cámara; el que queda detrás de la montaña, fuera de la vista o encima de otro se esconde.
  function ubicar(v, M, C, evita, aire = 22) {
    const ya = [evita];
    v.querySelectorAll('.nu').forEach(g => {
      const p = M.Q.en(M.Q.camp[Number(g.dataset.i)] / M.Q.N), q = C.px(p);
      const tapa = ya.some(z => Math.hypot((z[0] - q[0]) / (z[2] || 1), (z[1] - q[1]) / (z[3] || 1)) < aire) || q[2] < 0.12 || q[0] < -14 || q[0] > C.W + 14 || !M3.ve(M, C, p);
      g.style.display = tapa ? 'none' : '';
      if (!tapa) { ya.push(q.slice(0, 2)); g.setAttribute('transform', `translate(${f1(q[0])} ${f1(q[1])})`); }
    });
  }
  const carpa = (x, y, k) => `<g transform="translate(${f1(x)} ${f1(y)}) scale(${k})"><path d="M-56 0L0 -92L58 0Z" fill="#ff8a4c" stroke="${TINTA}" stroke-width="5" stroke-linejoin="round"/><path d="M0 -92L-13 0H15Z" fill="${TINTA}"/></g>`;
  const fuego = (x, y, k) => `<g transform="translate(${f1(x)} ${f1(y)}) scale(${k})" aria-hidden="true"><g class="llama"><path d="M0 4C-24 4 -27 -16 -16 -30C-13 -22 -8 -22 -8 -28C-10 -42 -2 -52 4 -60C3 -46 14 -42 18 -28C22 -14 16 4 0 4Z" fill="#ff8a4c" stroke="${TINTA}" stroke-width="3.5" stroke-linejoin="round"/></g><g class="llama dos"><path d="M1 3C-12 3 -13 -10 -6 -18C-4 -12 0 -14 1 -24C9 -17 13 3 1 3Z" fill="#ffd08a"/></g></g>`;
  const dibujo = (x, y, k, comp) => `<g transform="translate(${f1(x)} ${f1(y)}) scale(${k})">${companero(comp)}</g>`;
  const BORDE = `stroke="${TINTA}" stroke-linejoin="round" paint-order="stroke"`;

  /* ---------- Un cielo ---------- */
  // Lo que va dentro de `.cielo`. `o`: { lugar, alto, semana, libre (hasta dónde hay texto), alt, comp, … }. Se guarda para dibujarlo en `montar()`.
  const pedidos = new Map();
  let cuenta = 0;
  function html(o, esc) {
    if (o.tramos) mundo = { clave: mundo.clave, dia: o.dia || 0, semana: o.semana, tramos: o.tramos, hechas: o.hechas || 0 };
    pedidos.set(++cuenta, o); if (pedidos.size > 6) pedidos.delete(pedidos.keys().next().value);
    return `${cap(o.alto, o.hora, o.semana, o.libre || 0, 'cielo-c')}<svg class="mundo cap" data-lugar="${cuenta}" viewBox="0 0 ${ANCHO} ${o.alto}" preserveAspectRatio="xMidYMax slice" role="img" aria-label="${esc(o.alt)}"></svg>`;
  }

  let ultima = null, vuelo = null, puesto = 0;
  // Pone el lienzo en el último cielo de la página (el del cierre de una sesión va encima del plan). `otraVez`: aunque ya esté puesto (cambió el ancho).
  function montar(otraVez) {
    if (!M3.vivo() || document.querySelector('.escena')) return;
    const todos = document.querySelectorAll('.cielo > [data-lugar]'), v = todos[todos.length - 1], n = v && Number(v.dataset.lugar), o = pedidos.get(n);
    if (!o || (puesto === n && !otraVez && v.childElementCount)) return;
    const caja = v.parentNode, m = o.tramos ? { dia: o.dia || 0, semana: o.semana, tramos: o.tramos, hechas: o.hechas || 0 } : mundo, clave = claveDe(m, o.hora), antes = ultima;
    puesto = n; vuelo = null;
    const M = malla(m, o.hora), base = { M, W: ANCHO, H: o.alto, hr: o.hora, senda: 1, h: m.hechas, camp: M3.campamento(o.frascos || FRASCOS) };
    PONER[o.lugar](caja, v, o, base, m, !!antes && antes.lugar === o.lugar && antes.clave === clave && !otraVez);
    if (!M3.L) return;
    ultima = Object.assign({}, M3.L.C.cam, { sh: M3.L.C.sh, clave, lugar: o.lugar });
    if (antes && !otraVez && !quieto() && antes.clave === clave && antes.lugar !== o.lugar && o.lugar !== 'cerca') volar(antes, v);
  }
  const PONER = {
    mapa(caja, v, o, base, m) {
      const H = o.alto, h = m.hechas, { M } = base, N = M.Q.N, C = M3.pon(caja, Object.assign(base, { cam: CAM.mapa(M, H, h / N, o.cimaY), fino: 4.4 }));
      const q = C.px(M.Q.en(h / N)), b = C.px(M.R.c), x = q[0] - (h ? 0 : 26);
      v.innerHTML = (h === N ? '' : banderita(b[0], b[1], 0.72, 0, claro(o.hora))) + numeros(m.tramos, i => h >= M.Q.camp[i], 10) + dibujo(x, q[1] + (h ? 3 : 10), 0.31, o.comp);
      ubicar(v, M, C, [x, q[1] - 30, 1.5, 2.1], 21);
    },
    cerca(caja, v, o, base, m) {
      const H = o.alto, h = m.hechas, { M } = base, x = 285, y = o.cima ? 212 : H - 40, C = M3.pon(caja, Object.assign(base, { cam: o.cima ? CAM.cima(M, x, y) : camaraCampamento(M, H, h / M.Q.N, x, y), todo: 1, fino: 6 }));
      v.innerHTML = numeros(m.tramos, i => h >= M.Q.camp[i], 13) + (o.cima ? '' : carpa(x - 104, y + 2, 0.86)) + dibujo(x, y + 3, 0.62, o.comp);
      ubicar(v, M, C, [x - (o.cima ? 0 : 40), y - 60, o.cima ? 2.6 : 5, 3.6]);
    },
    cocina(caja, v, o, base) {
      const H = o.alto, K = M3.COC, C = M3.pon(caja, Object.assign(base, { cam: CAM.cocina(H), fino: 2.2 })), f = C.px([K[0] + 0.17, K[1] - 0.075, K[2]]);
      v.innerHTML = [0.27, 0.155, 0.04].map((y, i) => { const p = C.px([K[0] + 0.02, K[1] + y, K[2] + 0.178]); return `<text x="${f1(p[0])}" y="${f1(p[1])}" text-anchor="middle" class="cifra" font-weight="800" font-size="21" fill="${TINTA}" ${o.hora === 'noche' ? 'stroke="#fff8ee" stroke-width="4" stroke-linejoin="round" paint-order="stroke"' : ''}>${Math.round(o.frascos[i] * 100)} %</text>`; }).join('') + fuego(f[0], f[1] - 3, 0.62) + dibujo(327, H - 16, 0.66, o.comp);
    },
    carpa(caja, v, o, base) {
      M3.pon(caja, Object.assign(base, { cam: CAM.carpa(o.alto), fino: 2.2 }));
      v.innerHTML = dibujo(o.x || 298, o.alto - 14, o.escala || 0.74, o.comp);
    },
    mirador(caja, v, o, base) {
      M3.pon(caja, Object.assign(base, { cam: CAM.mirador(o.altura || 0, o.libre), senda: 0, todo: 1, fuera: 1 }));
      v.innerHTML = repisa(ANCHO, o.alto, o.semana, o.hora) + dibujo(195, o.alto - 24, 0.9, o.comp);
    },
    // La cresta crece al elegir otro ejercicio; al llegar volando ya está hecha.
    cresta(caja, v, o, base, m, crece) {
      const H = o.alto, terreno = Math.floor((m.semana - 1) / 2) % 4;
      const dibujar = t => { const cr = M3.cresta(o.pesos, t, terreno); return [cr, M3.pon(caja, Object.assign({}, base, { cres: cr, cam: CAM.cresta(H), fino: 2.2 }))]; };
      const final = () => {
        const [cr, C] = dibujar(1), q = cr.P.map(p => C.px(p)), u = q[q.length - 1];
        let ultimoX = -99, tx = '';
        q.forEach((p, i) => {
          if (i && o.pesos[i] === o.pesos[i - 1]) return;
          const x = Math.max(42, i ? p[0] + 16 : p[0] + 8);
          if (x - ultimoX < 44) return;
          ultimoX = x; tx += `<text x="${f1(x)}" y="${f1(p[1] + 33)}" text-anchor="middle" font-size="22" font-weight="800" class="cifra" fill="#fff8ee" stroke-width="5" ${BORDE}>${o.n(o.pesos[i])}</text>`;
        });
        v.innerHTML = `${tx}<g font-size="15" font-weight="650" fill="#fff8ee" stroke-width="4.5" ${BORDE}><text x="30" y="${H - 13}">${o.desde}</text>${o.pesos.length > 1 ? `<text x="360" y="${H - 13}" text-anchor="end">${o.hasta}</text>` : ''}</g>${dibujo(Math.min(332, u[0] + 4), u[1] + 5, 0.46, o.comp)}`;
      };
      if (!crece || quieto()) { final(); return; }
      const id = (vuelo = {}), t0 = performance.now();
      dibujar(0.15);
      const paso = cuidado(t => {
        if (vuelo !== id || !v.isConnected) return;
        const u = Math.max(0, Math.min(1, (t - t0) / 420));
        if (u < 1) { dibujar(mix(0.15, 1, 1 - (1 - u) ** 3)); requestAnimationFrame(paso); } else { vuelo = null; final(); avisar(); }
      });
      requestAnimationFrame(paso);
    },
  };
  // Un cuadro que falla apaga el 3D y vuelve al dibujo plano.
  const cuidado = f => t => { try { f(t); } catch (e) { console.warn('Cumbre: falló el 3D', e); M3.apagar(); M3.cambio(); } };
  let avisar = () => {}; // escenas.js: hay un compañero nuevo en la página

  /* ---------- El vuelo ---------- */
  function volar(de, v) {
    const a = de, b = Object.assign({}, M3.L.C.cam, { sh: M3.L.C.sh }), t0 = performance.now(), id = (vuelo = {});
    const dir = c => { const d = c.mira.map((x, i) => x - c.ojo[i]), l = Math.hypot(...d); return d.map(x => x / l); };
    const da = dir(a), db = dir(b), largo = Math.hypot(...a.ojo.map((x, i) => x - b.ojo[i]));
    v.classList.add('volando');
    const paso = cuidado(t => {
      if (vuelo !== id) return;
      if (!v.isConnected || !M3.L) { vuelo = null; return; }
      const u = Math.max(0, Math.min(1, (t - t0) / VUELO_MS)), z = u < 0.5 ? 4 * u ** 3 : 1 - (2 - 2 * u) ** 3 / 2, m = (p, q) => p.map((x, i) => mix(x, q[i], z));
      if (u >= 1) { M3.mueve(b); vuelo = null; v.classList.remove('volando'); return; }
      const ojo = m(a.ojo, b.ojo), d = m(da, db);
      ojo[2] += Math.sin(Math.PI * z) * Math.min(0.55, largo * 0.12);
      M3.mueve({ ojo, mira: ojo.map((x, i) => x + d[i]), foco: mix(a.foco, b.foco, z), sh: m(a.sh, b.sh) });
      requestAnimationFrame(paso);
    });
    paso(t0);
  }

  /* ---------- La sesión ---------- */
  // El fondo de la escena: desde el mirador mientras hace la serie (más alto con cada una) o en la ladera durante el descanso. Devuelve lo que va detrás del compañero.
  const ponerCap = (caja, H, s, h) => { const c = caja.querySelector('.cap:not(.mundo)'), f = cap(H, h, s.semana, 0, 'ses-c'); if (c) c.outerHTML = f; else caja.insertAdjacentHTML('afterbegin', f); };
  const mallaSesion = (s, h) => malla({ dia: s.dia, semana: s.semana, tramos: s.tramos }, h);
  function serie(caja, s, H, h) {
    ponerCap(caja, H, s, h); puesto = 0;
    M3.pon(caja, { M: mallaSesion(s, h), W: ANCHO, H, cam: CAM.mirador(s.total ? s.hechas / s.total : 0), hr: h, todo: 1, fuera: 1, camp: M3.campamento(FRASCOS) });
  }
  // `x`, `y`: dónde está parado el compañero; `k`: su tamaño. `sub`: el <g> que lo contiene ya está en su sitio y no se mueve.
  function descanso(caja, v, s, H, h, x, y, k, comp) {
    ponerCap(caja, H, s, h); puesto = 0;
    const M = mallaSesion(s, h), C = M3.pon(caja, { M, W: ANCHO, H, cam: CAM.cerca(M, H, s.hechas / s.total, x, y, k), hr: h, todo: 1, senda: 1, h: s.hechas, fino: 6, camp: M3.campamento(FRASCOS) });
    v.innerHTML = `${numeros(s.tramos, i => s.listos[i], 13)}<g class="subidor" transform="translate(${x} ${f1(y + 3)}) scale(${f1(k * 100) / 100})">${companero(comp)}</g>`;
    ubicar(v, M, C, [x, y - 60, 2.4, 3.4]);
  }
  // Un cuadro de la subida: `n` es la serie en la que va, con decimales. Devuelve hacia dónde camina (1 o -1) la primera vez.
  function subir(v, s, H, h, n, x, y, k) {
    if (!M3.L) return 1;
    const { M } = M3.L, C = M3.mueve(CAM.cerca(M, H, n / s.total, x, y, k), n);
    ubicar(v, M, C, [x, y - 60, 2.4, 3.4]);
    return C.px(M.Q.en(s.hechas / s.total))[0] < x ? -1 : 1;
  }

  let ancho = 0;
  // `conCompanero`: qué hacer cuando aparece un compañero nuevo. `sin3D`: el teléfono soltó el 3D (o lo recuperó) y hay que volver a pintar todo.
  function conectar(conCompanero, sin3D) {
    avisar = conCompanero; M3.cambio = () => { ultima = null; vuelo = null; puesto = 0; sin3D(); };
    if (typeof addEventListener !== 'function') return;
    let espera = 0;
    addEventListener('resize', () => { if (innerWidth === ancho) return; ancho = innerWidth; clearTimeout(espera); espera = setTimeout(() => { montar(true); avisar(); }, 120); });
    ancho = typeof innerWidth === 'number' ? innerWidth : 0;
  }

  return { vivo: M3.vivo, apagar: M3.apagar, mide: M3.mide, fijarMundo, calentar, html, montar, serie, descanso, subir, conectar, VUELO_MS };
});
