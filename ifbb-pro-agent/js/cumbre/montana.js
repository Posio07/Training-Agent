/* Cumbre (DEC-058). La montaña: cielo, cimas del fondo, camino y repisa, en SVG.
 *
 * Se dibuja con cuatro datos: la semana (terreno), la hora (cielo), el día del plan (silueta) y las series (un tramo del camino por serie y un
 * campamento por ejercicio). Es solo dibujo: no lee ni cambia el plan, las reglas ni los registros. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./companero.js'));
  else root.CUMBRE_MONTANA = factory(root.CUMBRE_COMPANERO);
})(typeof self !== 'undefined' ? self : this, function (COMP) {
  'use strict';
  const { mix, f1, TINTA } = COMP;
  const azar = (s) => () => {
    s |= 0;
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const CIELO = {
    alba: { n: 'Amanecer', a: '#ffe1cf', b: '#ff9c86', lejos: '#ee8f86', medio: '#a3626f', tx: '#0b2a33', sol: '#fff4e2', sx: 86, sy: 0.62 },
    dia: { n: 'Mediodía', a: '#cfe9e1', b: '#ffd9a3', lejos: '#e9a872', medio: '#b0705f', tx: '#0b2a33', sol: '#fffaf0', sx: 96, sy: 0.26 },
    tarde: { n: 'Atardecer', a: '#ffc58f', b: '#ff8a4c', lejos: '#ef8050', medio: '#9c5b55', tx: '#0b2a33', sol: '#fff1d6', sx: 110, sy: 0.36 },
    noche: { n: 'Noche', a: '#0b1c33', b: '#3f4a72', lejos: '#38466c', medio: '#2a3557', tx: '#fff8ee', sol: '#fdf3da', sx: 52, sy: 0.5 },
  };
  const horaDe = (h) => (h >= 5 && h < 8 ? 'alba' : h >= 8 && h < 16 ? 'dia' : h >= 16 && h < 19 ? 'tarde' : 'noche');
  /* Cada dos semanas cambia el terreno. Después de la 8 el ciclo sigue, con más banderas al fondo. */
  const TERRENO = [
    { n: 'Bosque', a: '#2a7a6e', b: '#0f3a3d', nieve: 0.05 },
    { n: 'Roca', a: '#2f6d80', b: '#12333f', nieve: 0.1 },
    { n: 'Mar de nubes', a: '#3a6f8c', b: '#163249', nieve: 0.2 },
    { n: 'Nieve alta', a: '#4b7f9c', b: '#1b3650', nieve: 0.42 },
  ];
  const terreno = (s) => TERRENO[Math.floor((Math.max(1, s) - 1) / 2) % 4];
  const P = (p) => p.map((q, i) => (i ? 'L' : 'M') + f1(q[0]) + ' ' + f1(q[1])).join('');
  /* Contorno y camino. Todo punto del camino queda dentro de la montaña por construcción. */
  function traza({ W = 390, H = 330, cima = [285, 52], tramos, semilla = 1, suave = 0, ini = 0 }) {
    const r = azar(semilla * 7919 + 13),
      pie = H - 22,
      [cx, cy] = cima,
      alto = pie - cy,
      NN = 9,
      izq = [],
      der = [];
    const pi = ((mix(0.8, 1.28, r()) * (cx + 40)) / alto) * (suave ? 1.1 : 1),
      pd = mix(0.5, 1.05, r()) * (suave ? 1.5 : 1);
    for (let i = 0; i <= NN; i++) {
      const u = i / NN,
        j = i && i < NN ? (r() - 0.5) * alto * 0.085 : 0;
      izq.push([cx - u * alto * pi * (0.62 + 0.38 * u) + j, cy + u * alto]);
      der.push([cx + u * alto * pd * (0.7 + 0.3 * u) - (i ? j * 0.8 : 0), cy + u * alto]);
    }
    const en = (l, y) => {
      const k = Math.max(0, Math.min(NN - 1e-6, ((y - cy) / alto) * NN)),
        i = Math.floor(k);
      return mix(l[i][0], l[i + 1][0], k - i);
    };
    const N = tramos.reduce((a, b) => a + b, 0),
      pts = [],
      camp = [];
    let c = 0;
    const punto = (k, j, u) => {
      const v = Math.pow(1 - k / N, 0.8),
        y = cy + 18 + v * (alto - 34),
        a = Math.max(26, en(izq, y) + 22 + ini),
        b = Math.min(W - 30, en(der, y) - 20, a + mix(60, 215, v)),
        m = b - a;
      if (m < 24) return [mix(cx, (a + b) / 2, Math.min(1, v * 5)), y];
      const d = j % 2 ? 1 - u : u;
      return [a + m * mix(0.04, 0.96, d), y];
    };
    tramos.forEach((n, j) => {
      for (let k = 0; k < n; k++) {
        pts.push(punto(c + k, j, k / n));
      }
      c += n;
      camp.push(c);
    });
    pts.push([cx, cy]);
    return { W, H, izq, der, pts, camp, cx, cy, N, pie };
  }
  /* Fondo: cielo, sol o luna y la fila de cimas ya ganadas, una por semana. */
  /* libre: hasta esa altura hay texto; ni sol, ni luna, ni cimas, ni banderas pasan de ahí. */
  function fondo(W, H, hora, sem, alza = 0, id = 'c', libre = 0, solo = 0) {
    const c = CIELO[hora],
      r = azar(77),
      n = Math.min(10, Math.max(0, sem - 1)),
      y0 = H * 0.74 + alza;
    let s = `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.a}"/><stop offset="1" stop-color="${c.b}"/></linearGradient><rect width="${W}" height="${H}" fill="url(#${id})"/>`;
    if (hora === 'noche') {
      for (let i = 0; i < 34; i++) s += `<circle cx="${f1(r() * W)}" cy="${f1(r() * H * 0.6)}" r="${f1(0.7 + r() * 1.3)}" fill="#fff8ee" opacity="${f1(0.35 + r() * 0.6)}"/>`;
      if (sem > 6)
        s += `<path d="M-10 ${H * 0.3}Q${W * 0.25} ${H * 0.08} ${W * 0.5} ${H * 0.24}T${W + 10} ${H * 0.12}V${H * 0.26}Q${W * 0.75} ${H * 0.42} ${W * 0.5} ${H * 0.36}T-10 ${H * 0.46}Z" fill="#4fb8a4" opacity=".34"/><path d="M-10 ${H * 0.2}Q${W * 0.3} ${H * 0.02} ${W * 0.6} ${H * 0.16}T${W + 10} ${H * 0.05}V${H * 0.1}Q${W * 0.7} ${H * 0.26} ${W * 0.4} ${H * 0.2}T-10 ${H * 0.3}Z" fill="#ff8a4c" opacity=".2"/>`;
    }
    const sr = (H * 0.075 + 12) * (hora === 'noche' ? 0.72 : 1),
      sx = (c.sx * W) / 390,
      sy = libre ? Math.max(H * c.sy, libre + sr + 4) : H * c.sy;
    s +=
      hora === 'noche'
        ? `<path transform="translate(${f1(sx)} ${f1(sy)}) scale(${f1(sr / 10)}) rotate(-24)" d="M3 -9.5A10 10 0 1 0 9.5 3A8.2 8.2 0 0 1 3 -9.5Z" fill="${c.sol}"/>`
        : `<circle cx="${sx}" cy="${sy}" r="${sr}" fill="${c.sol}"/>`;
    if (solo) return s;
    let d = `M-10 ${y0}`,
      fl = '';
    const m = Math.max(4, n + 1),
      an = (W + 20) / m;
    for (let i = 0; i < m; i++) {
      const x = -10 + an * (i + 0.5),
        h = (((i < n ? 34 + i * 5 + r() * 8 : 12 + r() * 8) * H) / 300) * (libre ? Math.min(1, (y0 - libre - 18) / ((80 * H) / 300)) : 1),
        y = y0 - h;
      d += `L${f1(x)} ${f1(y)}L${f1(x + an * 0.5)} ${f1(y0 - 6 * r())}`;
      if (i < n)
        fl += `<path d="M${f1(x)} ${f1(y + 1)}v-13l9 3.5-9 3.5" fill="#fff8ee" stroke="${hora === 'noche' ? '#fff8ee' : TINTA}" stroke-width="1.6" stroke-linejoin="round"/>`;
    }
    return (
      s +
      `<path d="${d}V${H}H-10Z" fill="${c.lejos}"/>${fl}<path d="M-10 ${y0 + 26}L${W * 0.16} ${y0 - 4}L${W * 0.34} ${y0 + 22}L${W * 0.55} ${y0 + 2}L${W * 0.74} ${y0 + 26}L${W + 10} ${y0 - 8}V${H}H-10Z" fill="${c.medio}"/>`
    );
  }
  const pino = (x, y, k, c = '#0f3a3d') =>
    `<path d="M${f1(x)} ${f1(y - 26 * k)}L${f1(x + 9 * k)} ${f1(y - 8 * k)}H${f1(x + 4 * k)}L${f1(x + 11 * k)} ${f1(y)}H${f1(x - 11 * k)}L${f1(x - 4 * k)} ${f1(y - 8 * k)}H${f1(x - 9 * k)}Z" fill="${c}"/>`;
  const nube = (x, y, k, o = 1) =>
    `<path transform="translate(${f1(x)} ${f1(y)}) scale(${k})" d="M-46 10Q-50 -6 -32 -8Q-26 -24 -8 -19Q6 -32 22 -17Q42 -18 42 -2Q56 0 50 10Z" fill="#fff8ee" opacity="${o}"/>`;
  /* Cuerpo de la montaña según el terreno */
  function cuerpoMonte(tr, sem, hora, id = 'm') {
    const t = terreno(sem),
      { izq, der, cx, cy, pie, H } = tr,
      alto = pie - cy,
      k = Math.floor((Math.max(1, sem) - 1) / 2) % 4,
      r = azar(sem * 31 + 5),
      osc = hora === 'noche';
    const cont = P(izq.slice().reverse()) + der.map((q) => `L${f1(q[0])} ${f1(q[1])}`).join('') + `L${f1(der[9][0] + 60)} ${H + 10}H-60Z`;
    let s = `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${t.a}"/><stop offset="1" stop-color="${t.b}"/></linearGradient><path d="${cont}" fill="url(#${id})" ${osc ? 'stroke="#7f9ac0" stroke-width="2"' : ''}/>`;
    const lado = der.map((q, i) => [mix(cx, q[0], 0.36 + (i % 2 ? 0.12 : 0)), q[1]]);
    s += `<path d="${P(der)}L${f1(der[9][0] + 60)} ${H + 10}H${f1(lado[9][0])}${lado
      .slice()
      .reverse()
      .map((q) => `L${f1(q[0])} ${f1(q[1])}`)
      .join('')}Z" fill="#081d28" opacity=".34"/>`;
    const en = (l, u) => {
      const z = Math.min(8.999, u * 9),
        i = Math.floor(z);
      return mix(l[i][0], l[i + 1][0], z - i);
    };
    const v = t.nieve,
      yy = cy + alto * v,
      a = en(izq, v),
      b = en(der, v),
      dn = 6;
    let zz = '';
    for (let i = 1; i < dn; i++) zz += `L${f1(mix(b, a, i / dn))} ${f1(yy + (i % 2 ? 1 : -1) * alto * Math.max(0.02, v * 0.16))}`;
    const cl = izq.filter((q) => q[1] < yy).reverse(),
      cr = der.filter((q) => q[1] < yy);
    s += `<path d="M${f1(a)} ${f1(yy)}${cl.map((q) => `L${f1(q[0])} ${f1(q[1])}`).join('')}${cr.map((q) => `L${f1(q[0])} ${f1(q[1])}`).join('')}L${f1(b)} ${f1(yy)}${zz}Z" fill="${osc ? '#cfdcec' : '#fff8ee'}"/>`;
    if (k === 0 || k === 3)
      for (let i = 0; i < (k ? 7 : 15); i++) {
        const u = mix(0.72, 0.99, r()),
          x = mix(en(izq, u) + 16, en(der, u) - 10, r());
        s += pino(x, cy + u * alto, (mix(0.45, 0.8, u) * alto) / 270, k ? '#dfeaf0' : '#0c3335');
      }
    if (k === 1)
      for (let i = 0; i < 9; i++) {
        const u = mix(0.35, 0.95, r()),
          x = mix(en(izq, u) + 20, en(der, u) - 20, r()),
          w = mix(8, 20, r());
        s += `<path d="M${f1(x)} ${f1(cy + u * alto)}l${f1(w * 0.4)} ${f1(-w * 0.6)}l${f1(w * 0.7)} ${f1(w * 0.12)}l${f1(w * 0.3)} ${f1(w * 0.5)}z" fill="#0e2a35" opacity=".6"/>`;
      }
    if (k === 3)
      for (let i = 0; i < 5; i++) {
        const u = mix(0.45, 0.7, i / 5),
          x = mix(en(izq, u), en(der, u), 0.2 + 0.5 * r());
        s += `<path d="M${f1(x)} ${f1(cy + u * alto)}l16 -10l9 12z" fill="#fff8ee" opacity=".28"/>`;
      }
    return s;
  }
  /* Detalle cercano para el descanso: pinos abajo, rocas a media altura, nieve arriba y una carpa en cada campamento */
  function detalles(tr, sem, hora) {
    const r = azar(sem * 13 + 7),
      { pts, camp, N, izq, der, cy, pie } = tr,
      t = terreno(sem),
      en = (l, y) => {
        const z = Math.max(0, Math.min(8.999, ((y - cy) / (pie - cy)) * 9)),
          i = Math.floor(z);
        return mix(l[i][0], l[i + 1][0], z - i);
      };
    let s = '';
    pts.forEach((p, i) => {
      if (i >= N) return;
      const q = i / N;
      for (let j = 0; j < 3; j++) {
        const x = p[0] + mix(-250, 170, r()),
          y = p[1] + mix(-90, 60, r());
        if (x < en(izq, y - 24) + 14 || x > en(der, y - 24) - 44 || pts.some((z) => Math.hypot(z[0] - x, z[1] - y + 10) < 26)) continue;
        const z = q * 0.8 + r() * 0.3 - (t.nieve < 0.1 ? 0.25 : 0);
        s +=
          z < 0.38
            ? pino(x, y, mix(0.9, 1.5, r()), t.nieve > 0.3 ? '#dfeaf0' : '#0c3335')
            : z < 0.72
              ? `<path d="M${f1(x)} ${f1(y)}l9 -13l17 3l8 10z" fill="#0b2430" opacity=".55"/><path d="M${f1(x + 9)} ${f1(y - 13)}l17 3l-9 3z" fill="#fff8ee" opacity=".3"/>`
              : `<path d="M${f1(x)} ${f1(y)}q14 -9 30 -3t24 1q-8 7 -26 6t-28 -4z" fill="#fff8ee" opacity=".7"/>`;
      }
    });
    camp.slice(0, -1).forEach((c) => {
      const p = pts[c],
        x = p[0] - 44,
        y = p[1] + 3;
      s += `<path d="M${f1(x - 20)} ${f1(y)}L${f1(x)} ${f1(y - 30)}L${f1(x + 20)} ${f1(y)}Z" fill="#ffc58f" stroke="#0b2a33" stroke-width="3" stroke-linejoin="round"/><path d="M${f1(x)} ${f1(y - 30)}L${f1(x - 6)} ${f1(y)}H${f1(x + 7)}Z" fill="#0b2a33"/>`;
    });
    return s;
  }
  const nubesMonte = (tr, sem) => {
    const k = Math.floor((Math.max(1, sem) - 1) / 2) % 4,
      { W, H, cy, pie } = tr,
      al = pie - cy;
    return k === 2
      ? nube(W * 0.08, cy + al * 0.72, 1.05, 0.96) +
          nube(W * 0.36, cy + al * 0.84, 1.35, 0.96) +
          nube(W * 0.78, cy + al * 0.78, 1.2, 0.96) +
          nube(W * 0.6, cy + al * 0.95, 1.5, 1) +
          nube(W * 0.1, cy + al * 0.98, 1.5, 1)
      : k === 1
        ? nube(W * 0.9, cy + al * 0.2, 0.6, 0.7)
        : '';
  };
  /* Camino, campamentos y bandera. r = radio del campamento */
  function camino(tr, h, r = 12, hechos) {
    const { pts, camp, cx, cy } = tr;
    let s = `<path d="${P(pts)}" fill="none" stroke="#fff8ee" stroke-width="3.5" stroke-dasharray=".1 8.5" stroke-linecap="round" stroke-linejoin="round" opacity=".95"/><path class="hecho" d="${P(pts.slice(0, h + 1))}" fill="none" stroke="#0b2a33" stroke-width="9" stroke-linejoin="round" stroke-linecap="round" opacity=".55"/><path class="hecho" d="${P(pts.slice(0, h + 1))}" fill="none" stroke="#ff8a4c" stroke-width="5.5" stroke-linejoin="round" stroke-linecap="round"/>`;
    camp.slice(0, -1).forEach((c, i) => {
      const [x, y] = pts[c],
        ok = hechos ? hechos[i] : h >= c;
      s += `<g transform="translate(${f1(x)} ${f1(y)})"><circle r="${r}" fill="${ok ? '#ff8a4c' : '#0d2f38'}" stroke="#fff8ee" stroke-width="2.5"/><text y="${f1(r * 0.42)}" text-anchor="middle" font-size="${f1(r * 1.25)}" font-weight="800" class="cifra" fill="${ok ? '#0b2a33' : '#fff8ee'}">${i + 1}</text></g>`;
    });
    return s;
  }
  const banderita = (x, y, k = 1, on, palo = '#0b2a33') =>
    `<g transform="translate(${f1(x)} ${f1(y)}) scale(${k})"><path d="M0 2V-36" stroke="${palo}" stroke-width="3.5" stroke-linecap="round"/><path d="M1 -36L25 -28L1 -20Z" fill="${on ? '#ff8a4c' : '#fff8ee'}" stroke="#0b2a33" stroke-width="3" stroke-linejoin="round"/></g>`;
  /* Suelo de la escena de ejercicio: la repisa donde entrena, distinta por terreno */
  function repisa(W, H, sem, hora, alt) {
    const t = terreno(sem),
      k = Math.floor((Math.max(1, sem) - 1) / 2) % 4,
      y = H - 26,
      r = azar(sem * 9 + 3);
    let s = '';
    if (k === 2) s += nube(40, y - 4, 1.1, 0.95) + nube(W - 46, y - 12, 1.3, 0.95);
    s += `<path d="M-10 ${y + 2}L${W * 0.18} ${y - 3}L${W * 0.4} ${y + 1}L${W * 0.66} ${y - 2}L${W + 10} ${y + 3}V${H + 4}H-10Z" fill="${k === 3 ? (hora === 'noche' ? '#cfdcec' : '#f3f0ea') : t.b}"/>`;
    if (k === 0) s += pino(26, y, 1.5, '#0f3a3d') + pino(52, y, 1, '#17504f') + pino(W - 28, y + 1, 1.7, '#0f3a3d');
    if (k === 1) s += `<path d="M8 ${y}l12 -22l22 6l10 16zM${W - 60} ${y}l14 -30l20 4l18 27z" fill="${t.b}"/>`;
    if (k === 3) s += pino(24, y, 1.3, '#8fb3c4') + `<path d="M-10 ${H}V${y + 16}Q${W * 0.3} ${y + 8} ${W * 0.5} ${y + 15}T${W + 10} ${y + 12}V${H}Z" fill="#c4d6df"/>`;
    return s;
  }

  return { CIELO, horaDe, traza, fondo, cuerpoMonte, detalles, nubesMonte, camino, banderita, repisa, azar, linea: P };
});
