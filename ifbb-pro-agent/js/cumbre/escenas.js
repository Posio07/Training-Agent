/* Cumbre (DEC-058). Las escenas de la app: el cielo de cada pantalla, la escena de la sesión (el compañero en el ejercicio o caminando en el descanso),
 * los golpes al subir de peso y el bucle que anima al compañero.
 *
 * Es solo dibujo. Reglas que cumple: los golpes duran menos de un segundo y no tapan ni bloquean ningún botón; con "menos movimiento" en el teléfono
 * todo queda quieto; lo que no está a la vista no se anima. Si el teléfono puede, el paisaje es el mundo 3D de `lugares.js` (DEC-059); si no, este dibujo plano. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./companero.js'), require('./montana.js'), require('./lugares.js'));
  else root.CUMBRE_ESCENAS = factory(root.CUMBRE_COMPANERO, root.CUMBRE_MONTANA, root.CUMBRE_LUGARES);
})(typeof self !== 'undefined' ? self : this, function (COMP, MONTE, LUGARES) {
  'use strict';
  const { mix, f1, TINTA, companero, posa, ponCara, movDe, MOV } = COMP;
  const TAU = Math.PI * 2;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const hora = () => MONTE.horaDe(new Date().getHours());
  const quieto = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const colorTexto = h => MONTE.CIELO[h || hora()].tx;

  // Es solo dibujo: si falla, la sesión sigue. Primero se apaga el 3D y se pinta plano; si ni así, se deja sin dibujo.
  function seguro(pinta) {
    return (...a) => {
      try { return pinta(...a); } catch (e) {
        console.warn('Cumbre: falló el dibujo', e);
        if (LUGARES.vivo()) { LUGARES.apagar(); try { rehacer(); } catch (e2) { /* sin dibujo */ } }
      }
    };
  }

  /* ---------- El cielo de una pantalla (HTML) ---------- */
  // `o`: { alto, semana, dia, tramos (series por ejercicio), hechas, comp: { mov, cara, asa }, escala, cimaY, desvio, sinBandera, texto (HTML ya escapado), alt, clase }.
  // Con `tramos`, la montaña del día con el compañero en su lugar; sin `tramos`, el compañero en una repisa.
  // `tres`: lo que cambia si hay 3D: { lugar, alto, libre, x, escala, … } (ver `lugares.js`). Con `tramos` siempre hay montaña.
  const cielos = new Map();
  let cuenta = 0;
  const conCompanero = o => Object.assign({ mov: 'quieto', cara: 'neutro', asa: 0.1, sem: o.semana }, o.comp);
  function paisaje(o) {
    const h = o.hora || hora(), t = Object.assign({ lugar: 'mapa', libre: 124 }, o.tres), tresD = LUGARES.vivo(), H = (tresD && t.alto) || o.alto, comp = conCompanero(o);
    if (tresD) return { H, svg: LUGARES.html(Object.assign({ semana: o.semana, dia: o.dia, tramos: o.tramos, hechas: o.hechas, cimaY: o.cimaY || 58, alt: o.alt }, t, { alto: H, hora: h, comp }), esc) };
    let dentro;
    if (o.tramos) {
      const semilla = (o.dia || 0) * 3 + o.semana * 5, k = o.escala || 0.31;
      const tr = MONTE.traza({ H, cima: [k > 0.5 ? 292 : 290 + MONTE.azar(semilla + o.semana * 17)() * 26, o.cimaY || 58], tramos: o.tramos, semilla, suave: o.suave });
      const p = tr.pts[Math.min(o.hechas || 0, tr.pts.length - 1)];
      dentro = MONTE.fondo(390, H, h, o.semana, 0, 'cielo-c', 118) + MONTE.cuerpoMonte(tr, o.semana, h, 'cielo-m') + MONTE.nubesMonte(tr, o.semana) + MONTE.camino(tr, o.hechas || 0, o.tramos.length > 5 ? 11 : 13)
        + (o.sinBandera ? '' : MONTE.banderita(tr.cx, tr.cy, 0.95, (o.hechas || 0) >= tr.N, h === 'noche' ? '#fff8ee' : undefined))
        + `<g transform="translate(${f1(p[0] + (o.desvio || 0))} ${f1(p[1] + 3)}) scale(${k})">${companero(comp)}</g>`;
    } else {
      dentro = MONTE.fondo(390, H, h, o.semana, 0, 'cielo-c', 118) + MONTE.repisa(390, H, o.semana, h) + `<g transform="translate(${o.x || 285} ${H - 23}) scale(${o.escala || 0.74})">${companero(comp)}</g>`;
    }
    return { H, svg: `<svg class="mundo" viewBox="0 0 390 ${H}" preserveAspectRatio="xMidYMax slice" role="img" aria-label="${esc(o.alt)}">${dentro}</svg>` };
  }
  function cielo(o) {
    const { H, svg } = paisaje(o);
    cielos.set(++cuenta, o); if (cielos.size > 6) cielos.delete(cielos.keys().next().value);
    return `<div class="cielo${o.clase ? ' ' + o.clase : ''}" data-cielo="${cuenta}" style="height:${H}px">${svg}${o.antes || ''}<div class="tx" style="color:${colorTexto(o.hora)}">${o.texto || ''}</div></div>`;
  }
  // El teléfono soltó el 3D (o lo recuperó): cada paisaje se cambia en su lugar, sin tocar lo demás de la pantalla.
  function rehacer() {
    document.querySelectorAll('[data-cielo]').forEach(c => {
      const o = cielos.get(Number(c.dataset.cielo));
      if (!o) return;
      c.querySelectorAll('.cap, .mundo').forEach(x => x.remove());
      c.insertAdjacentHTML('afterbegin', paisaje(o).svg);
    });
    if (escena && escena.caja.isConnected) { escena.caja.querySelectorAll('.cap').forEach(x => x.remove()); pintar(escena.caja, escena.s); }
    LUGARES.montar(); correr();
  }

  // Una punta por día del plan: llena si llegó a la cima, llena hasta donde llegó si quedó a medias. `nueva`: la parte recién ganada, que se marca.
  function puntas(partes, color, nueva) {
    const l = partes.slice().sort((a, b) => b - a), n = l.length, k = nueva == null ? -1 : l.lastIndexOf(nueva);
    return `<svg width="${n * 25}" height="24" viewBox="0 0 ${n * 25} 24" aria-hidden="true">${l.map((v, i) => {
      const x = i * 25, a = x + 2 + 10 * v, b = x + 22 - 10 * v, y = 21 - 17 * v;
      return `<g>${v ? `<path d="M${x + 2} 21L${f1(a)} ${f1(y)}L${f1(b)} ${f1(y)}L${x + 22} 21z" fill="${i === k ? '#ff8a4c' : color}"/>` : ''}<path d="M${x + 2} 21 ${x + 12} 4 ${x + 22} 21z" fill="none" stroke="${color}" stroke-width="2.3" stroke-linejoin="round"/></g>`;
    }).join('')}</svg>`;
  }

  // La cresta de un ejercicio: su peso en cada sesión como el perfil de una montaña. `puntos`: [{ date, weight }], `n`: cómo escribir un número.
  function cresta(puntos, o) {
    const W = 390, H = 196, vs = puntos.map(p => p.weight), a = Math.min(...vs), r = Math.max(...vs) - a || 1;
    const X = i => (puntos.length < 2 ? 250 : 26 + (i * (W - 96)) / (puntos.length - 1)), Y = v => 136 - ((v - a) / r) * 88;
    let d = `M0 ${H}V${f1(Y(vs[0]) + 4)}`, extra = '', ultimoX = -99;
    puntos.forEach((p, i) => {
      const x = X(i), y = Y(p.weight);
      if (i && vs[i] !== vs[i - 1]) d += `L${f1(X(i - 1) + (x - X(i - 1)) * 0.45)} ${f1(Y(vs[i - 1]) + 3)}`;
      d += `L${f1(x)} ${f1(y + (i % 2 ? 2 : 0))}`;
      const tx = Math.max(30, i ? x + 17 : x);
      if (i && vs[i] > vs[i - 1] && i < puntos.length - 1 && tx - ultimoX >= 40) extra += MONTE.banderita(x, y, 0.62, 1);
      if ((!i || vs[i] !== vs[i - 1]) && tx - ultimoX >= 40) { ultimoX = tx; extra += `<text x="${f1(tx)}" y="${f1(y + 26)}" text-anchor="middle" font-size="19" font-weight="700" class="cifra" fill="#fff8ee">${esc(o.n(p.weight))}</text>`; }
    });
    const u = [X(puntos.length - 1), Y(vs[vs.length - 1])];
    d += `L${f1(Math.min(W, u[0] + 34))} ${f1(u[1] + 5)}L${W} ${f1(u[1] + 46)}V${H}Z`;
    return `<svg class="cresta" viewBox="0 0 390 ${H}" role="img" aria-label="${esc(o.alt)}"><path d="${d}" fill="#0d2f38"/>${extra}<g font-size="15" fill="#bdd3d5"><text x="20" y="188">${esc(o.desde)}</text>${puntos.length > 1 ? `<text x="370" y="188" text-anchor="end">${esc(o.hasta)}</text>` : ''}</g><g transform="translate(${f1(Math.min(338, u[0] + 4))} ${f1(u[1] + 4)}) scale(.44)">${companero(Object.assign({ sem: o.semana }, o.comp))}</g></svg>`;
  }

  /* ---------- La escena de la sesión (DOM) ---------- */
  // `s`: { semana, dia, tramos, listos: [ejercicio completo o no], hechas, total, variante: { id, patron, nombre, discos }, dolor, pesado, descanso: null | { suceso } }.
  let viaje = null, escena = null; // `escena`: lo último que se pintó
  const SUBIDOR_X = 286;
  // Diez formas de descansar: cambian con cada serie y con lo que pasó.
  const GESTOS = [['respira', 'cansa'], ['agua', 'neutro'], ['sentado', 'seco'], ['toalla', 'orgullo'], ['estira', 'foco'], ['mira', 'neutro'], ['brazos', 'seco']];
  const POR_SUCESO = { dolor: ['cuida', 'cuida'], record: ['flexiona', 'fiesta'], subio: ['brazos', 'seco'], campamento: ['bandera', 'orgullo'], mitad: ['mira', 'orgullo'], ultima: ['estira', 'foco'] };
  const gesto = s => POR_SUCESO[s.descanso.suceso] || GESTOS[s.hechas % GESTOS.length];
  const ALTOS = ['militar', 'dominadas', 'piernasColgado', 'jalon', 'bancaInclinada', 'triceps', 'talonesPie', 'crunch', 'pullover', 'aperturas', 'facePull'];
  const mundo = s => MONTE.traza({ W: 760, H: Math.max(760, 240 + s.total * 34), cima: [470, 90], tramos: s.tramos, semilla: s.dia * 3 + s.semana * 5, ini: 150 });
  const medidas = caja => Math.max(96, Math.min(420, ((caja.clientHeight || 200) / (caja.clientWidth || 390)) * 390));
  const escalaDescanso = H => Math.min(0.74, (H - 26) / 222);
  function coloca(v, k, p, dir, H) {
    v.querySelector('.cam').setAttribute('transform', `translate(${f1(SUBIDOR_X - p[0])} ${f1(H - 22 - p[1])})`);
    v.querySelector('.subidor').setAttribute('transform', `translate(${f1(p[0])} ${f1(p[1] + 3)}) scale(${f1(k * dir * 100) / 100} ${f1(k * 100) / 100})`);
  }

  // `caja`: el elemento .escena. `camina`: si acaba de registrar una serie, el compañero sube el tramo (0,7 s, sin bloquear nada).
  function pintar(caja, s, camina) {
    viaje = null; escena = { caja, s };
    const H = medidas(caja), h = hora(), q = s.total ? s.hechas / s.total : 0, tresD = LUGARES.vivo();
    let v = caja.querySelector('svg.mundo');
    if (!v) { v = caja.ownerDocument.createElementNS('http://www.w3.org/2000/svg', 'svg'); v.setAttribute('class', 'mundo'); v.setAttribute('role', 'img'); caja.prepend(v); }
    v.setAttribute('viewBox', `0 0 390 ${f1(H)}`); v.setAttribute('preserveAspectRatio', 'xMidYMax slice');
    if (!s.descanso) {
      const m = movDe(s.variante.id, s.variante.patron), k = Math.min(1.05, (H - 22) / (ALTOS.includes(m) ? 248 : 222));
      v.setAttribute('aria-label', `Tu compañero hace ${s.variante.nombre}`);
      if (tresD) LUGARES.serie(caja, s, H, h);
      v.innerHTML = (tresD ? '' : MONTE.fondo(390, H, h, s.semana, mix(-H * 0.1, H * 0.16, q), 'ses-c')) + MONTE.repisa(390, H, s.semana, h)
        + `<g transform="translate(195 ${f1(H - 24)}) scale(${f1(k * 100) / 100})">${companero({ mov: m, cara: s.dolor ? 'seco' : 'foco', auto: !s.dolor, pesado: s.pesado && !s.dolor, asa: q, sem: s.semana, discos: s.variante.discos && s.variante.discos.length ? s.variante.discos : undefined })}</g>`;
    } else {
      const k = escalaDescanso(H), [mov, cara] = gesto(s), comp = { mov, cara, asa: q, sem: s.semana }, sube = camina && s.hechas > 0 && !quieto();
      v.setAttribute('aria-label', `Descanso en la montaña, ${s.hechas} de ${s.total} series`);
      if (tresD) {
        LUGARES.descanso(caja, v, s, H, h, SUBIDOR_X, H - 22, k, comp);
        if (sube) subirTramo3D(caja, v, s, h, k, H, comp);
      } else {
        const tr = mundo(s), p = tr.pts[s.hechas];
        v.innerHTML = MONTE.fondo(390, H, h, s.semana, mix(-H * 0.05, H * 0.2, q), 'ses-c')
          + `<g class="cam">${MONTE.cuerpoMonte(tr, s.semana, h, 'ses-m')}${MONTE.detalles(tr, s.semana, h)}${MONTE.nubesMonte(tr, s.semana)}${MONTE.camino(tr, s.hechas, 13, s.listos)}${MONTE.banderita(tr.cx, tr.cy, 1.3, 0, h === 'noche' ? '#fff8ee' : undefined)}<g class="subidor">${companero(comp)}</g></g>`;
        coloca(v, k, p, 1, H);
        if (sube) subirTramo(caja, v, s, tr, k, H, q, mov, cara);
      }
    }
    cuadro(performance.now(), true);
    correr();
  }
  // La misma subida en 3D: el compañero camina en su sitio y es la cámara la que avanza por la ladera.
  function subirTramo3D(caja, v, s, h, k, H, comp) {
    const y = H - 22, sub = v.querySelector('.subidor'), globo = caja.querySelector('.globo'), dir = LUGARES.subir(v, s, H, h, s.hechas - 1, SUBIDOR_X, y, k), t0 = performance.now(), id = (viaje = {});
    const pon = (d, c) => { sub.innerHTML = companero(c); sub.setAttribute('transform', `translate(${SUBIDOR_X} ${f1(y + 3)}) scale(${f1(k * d * 100) / 100} ${f1(k * 100) / 100})`); };
    pon(dir, Object.assign({}, comp, { mov: 'camina', cara: s.dolor ? 'cuida' : 'foco' }));
    if (globo) globo.style.visibility = 'hidden';
    let cuadros = 0;
    const paso = seguro(t => {
      if (viaje !== id || !v.isConnected) return;
      const u = Math.max(0, Math.min(1, (t - t0) / 780)), z = u < 0.5 ? 2 * u * u : 1 - (2 - 2 * u) ** 2 / 2;
      cuadros++; LUGARES.subir(v, s, H, h, s.hechas - 1 + z, SUBIDOR_X, y, k);
      if (u < 1) { requestAnimationFrame(paso); return; }
      viaje = null; LUGARES.mide((performance.now() - t0) / cuadros); pon(1, comp);
      if (globo) { globo.style.visibility = ''; globo.classList.add('entra'); }
      cuadro(performance.now(), true);
    });
    requestAnimationFrame(paso);
  }
  function subirTramo(caja, v, s, tr, k, H, q, mov, cara) {
    const a = tr.pts[s.hechas - 1], b = tr.pts[s.hechas], dir = b[0] < a[0] ? -1 : 1, sub = v.querySelector('.subidor'), globo = caja.querySelector('.globo');
    sub.innerHTML = companero({ mov: 'camina', cara: s.dolor ? 'cuida' : 'foco', asa: q, sem: s.semana });
    if (globo) globo.style.visibility = 'hidden';
    const t0 = performance.now(), id = (viaje = {});
    const paso = t => {
      if (viaje !== id || !v.isConnected) return;
      const u = Math.max(0, Math.min(1, (t - t0) / 720)), z = u < 0.5 ? 2 * u * u : 1 - (2 - 2 * u) ** 2 / 2, p = [mix(a[0], b[0], z), mix(a[1], b[1], z)];
      coloca(v, k, p, dir, H);
      v.querySelectorAll('.hecho').forEach(x => x.setAttribute('d', MONTE.linea(tr.pts.slice(0, s.hechas).concat([p]))));
      if (u < 1) { requestAnimationFrame(paso); return; }
      viaje = null;
      sub.innerHTML = companero({ mov, cara, asa: q, sem: s.semana });
      coloca(v, k, b, 1, H);
      if (globo) { globo.style.visibility = ''; globo.classList.add('entra'); }
      cuadro(performance.now(), true);
    };
    paso(t0);
  }

  /* ---------- Golpes: solo al subir de peso y en un récord. Menos de un segundo ---------- */
  function rayos(X, Y, minimo) {
    const r = MONTE.azar(Date.now() % 999);
    let d = '';
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * TAU + r() * 0.12, w = 0.025 + r() * 0.05, k = minimo + r() * 70;
      if (minimo > 100 && Math.cos(a) < -0.1 && Math.sin(a) < 0.35) continue; // en la cima, sin rayos detrás del título
      d += `M${f1(X + Math.cos(a) * k)} ${f1(Y + Math.sin(a) * k * 0.8)}L${f1(X + Math.cos(a - w) * 560)} ${f1(Y + Math.sin(a - w) * 560)}L${f1(X + Math.cos(a + w) * 560)} ${f1(Y + Math.sin(a + w) * 560)}Z`;
    }
    return `<svg viewBox="0 0 390 250" preserveAspectRatio="xMidYMid slice"><path d="${d}" fill="#fff8ee" stroke="${TINTA}" stroke-width="2"/></svg>`;
  }
  function golpe(caja, grande, chico) {
    if (!caja || quieto()) return;
    const g = caja.ownerDocument.createElement('div');
    g.className = 'golpe'; g.setAttribute('aria-hidden', 'true');
    g.innerHTML = `${rayos(195, 125, 95)}<b>${esc(grande)}<small>${esc(chico)}</small></b>`;
    caja.append(g); setTimeout(() => g.remove(), 900);
    chispas(caja, 46, 420);
  }
  const rayosDeCima = () => (quieto() ? '' : `<div class="golpe golpe-cima" aria-hidden="true">${rayos(275, 75, 120)}</div>`);

  // Papelitos que salen del compañero, dentro de `caja`. Duran cerca de un segundo.
  function chispas(caja, cantidad, fuerza) {
    const origen = caja && caja.querySelector('.comp .cu');
    if (!origen || quieto()) return;
    const cv = caja.ownerDocument.createElement('canvas'), r = caja.getBoundingClientRect(), b = origen.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2);
    cv.className = 'chispas'; cv.setAttribute('aria-hidden', 'true'); cv.width = r.width * d; cv.height = r.height * d; caja.append(cv);
    const cx = cv.getContext('2d'); cx.scale(d, d);
    const x = b.x + b.width / 2 - r.x, y = b.y + b.height / 2 - r.y, an = b.width * 0.62, dura = fuerza > 500 ? 0.62 : 1.15;
    let bits = Array.from({ length: cantidad }, (_, i) => {
      const a = (TAU * i) / cantidad + Math.random() * 0.4, v = fuerza * (0.4 + Math.random() * 0.8);
      return { x: x + Math.cos(a) * an, y: y + Math.sin(a) * an, vx: Math.cos(a) * v, vy: Math.sin(a) * v - fuerza * 0.35, s: 5 + Math.random() * 8, c: ['#ff8a4c', '#fff8ee', '#ffc58f', '#2a7a6e'][i % 4], r: a, w: (Math.random() - 0.5) * 14, l: 1 };
    });
    let antes = performance.now();
    const ir = t => {
      const e = Math.min(Math.max(0, t - antes) / 1000, 0.04); antes = t;
      if (!cv.isConnected) return;
      cx.clearRect(0, 0, r.width, r.height);
      bits = bits.filter(p => (p.l -= e * dura) > 0);
      bits.forEach(p => {
        p.vx *= 1 - 1.6 * e; p.vy = p.vy * (1 - 1.6 * e) + 900 * e; p.x += p.vx * e; p.y += p.vy * e; p.r += p.w * e;
        const s = p.s * Math.min(1, p.l * 2.2);
        cx.save(); cx.translate(p.x, p.y); cx.rotate(p.r); cx.fillStyle = p.c; cx.fillRect(-s / 2, -s / 3, s, s * 0.66); cx.restore();
      });
      if (bits.length) requestAnimationFrame(ir); else cv.remove();
    };
    requestAnimationFrame(ir);
  }

  /* ---------- El bucle del compañero ---------- */
  // Una repetición: sube con fuerza, aguanta un instante y baja controlado.
  const suave = x => x * x * (3 - 2 * x), repeticion = f => (f < 0.3 ? suave(f / 0.3) : f < 0.42 ? 1 : f < 0.88 ? 1 - suave((f - 0.42) / 0.46) : 0);
  let lista = [], revisar = 0, corriendo = false;
  const aLaVista = g => { const r = g.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; };
  function cuadro(t, todos) {
    const q = quieto();
    if (todos) { lista = Array.from(document.querySelectorAll('.comp')); revisar = 20; }
    else if (--revisar <= 0) { lista = Array.from(document.querySelectorAll('.comp')).filter(aLaVista); revisar = 20; }
    lista.forEach(g => {
      if (!g.isConnected) return;
      const m = MOV[g.dataset.m] || MOV.quieto, u = q ? 1 : g.dataset.auto ? repeticion((t / (m.ms * 1.25)) % 1) : (1 - Math.cos((t / m.ms) * TAU)) / 2;
      posa(g, u, q ? 500 : t);
      if (g.dataset.auto && !q) ponCara(g, u > 0.4 ? 'fuerza' : 'foco');
      if (g.dataset.pesado && !q) g.style.transform = u > 0.35 ? `translate(${f1(1.6 * Math.sin(t / 23))}px,0)` : '';
    });
  }
  // Arranca el bucle si hace falta. Se detiene solo cuando no hay ningún compañero en la página o el teléfono pide menos movimiento.
  const animar = seguro(() => { LUGARES.montar(); correr(); });
  function correr() {
    cuadro(performance.now(), true);
    if (corriendo || quieto()) return;
    corriendo = true;
    const paso = t => {
      if (quieto() || (!lista.length && !document.querySelector('.comp'))) { corriendo = false; return; }
      if (!document.hidden) cuadro(t);
      requestAnimationFrame(paso);
    };
    requestAnimationFrame(paso);
  }

  if (typeof document !== 'undefined') LUGARES.conectar(correr, seguro(rehacer));

  return { hora, pintar: seguro(pintar), tresD: LUGARES.vivo, fijarMundo: LUGARES.fijarMundo, calentar: LUGARES.calentar, colorTexto, cielo, puntas, cresta, golpe, chispas, rayosDeCima, animar, companero };
});
