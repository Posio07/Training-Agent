/* Cumbre (DEC-058). El compañero: una pesa rusa con cara, dibujada en SVG sin imágenes ni librerías. Personaje original de la app.
 *
 * Todo sale de una tabla de movimientos (`MOV`). Cada uno es una función de t (0 = inicio, 1 = máximo esfuerzo) que dice dónde van cuerpo, manos y
 * pies; brazos y piernas se doblan solos. El suelo es y = 0 y hacia arriba es negativo. `companero(o)` devuelve el SVG y `posa(nodo, t)` lo coloca.
 * Los colores y la ropa salen de `ropa.js` (DEC-067).
 * Es solo dibujo: no lee ni cambia el plan, las reglas ni los registros. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./ropa.js'));
  else root.CUMBRE_COMPANERO = factory(root.CUMBRE_ROPA);
})(typeof self !== 'undefined' ? self : this, function (ROPA) {
  'use strict';
  const TAU = Math.PI * 2,
    mix = (a, b, t) => a + (b - a) * t,
    f1 = (v) => Math.round(v * 10) / 10;
  const TINTA = '#0b2a33',
    CREMA = '#fff8ee',
    FUEGO = '#ff8a4c';
  const hueso = (a, b, l, s) => {
    const dx = b[0] - a[0],
      dy = b[1] - a[1],
      d = Math.hypot(dx, dy) || 1,
      h = Math.sqrt(Math.max(0, l * l - (d * d) / 4)) * s;
    return `M${f1(a[0])} ${f1(a[1])}L${f1((a[0] + b[0]) / 2 - (dy / d) * h)} ${f1((a[1] + b[1]) / 2 + (dx / d) * h)}L${f1(b[0])} ${f1(b[1])}`;
  };
  const local = (o, x, y) => {
    const r = ((o.r || 0) * Math.PI) / 180,
      c = Math.cos(r),
      s = Math.sin(r);
    x *= o.sx || 1;
    return [o.x + x * c - y * s, o.y + x * s + y * c];
  };
  const arco = (cx, cy, r, g) => [cx + r * Math.sin((g * Math.PI) / 180), cy + r * Math.cos((g * Math.PI) / 180)];
  const mm2 = (o) => Object.assign({ x: 0, y: -112, r: 0, v: 'f', codo: 1, rod: 1 }, o);
  /* espejo: manos o pies simétricos en la vista de frente */
  const par = (x, y, g = 0) => [
    [x, y, g],
    [-x, y, -g],
  ];
  const PIES = (a = 26, g = 0) => par(a, -8, g);

  /* ---- Aparatos ---- */
  const T = 'stroke="#0b2a33" stroke-width="4" stroke-linejoin="round"';
  const caja = (x, y, w, h, c = '#2b7585', r = 7) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}" ${T}/>`;
  const tubo = (d, w = 7) =>
    `<path d="${d}" fill="none" stroke="#0b2a33" stroke-width="${w + 7}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="#e6d6bf" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const disco = (r = 26) => `<circle r="${r}" fill="#1d4f5c" ${T}/><circle r="${r * 0.55}" fill="none" stroke="#b9d0d2" stroke-width="3"/><circle r="5" fill="#fff8ee" ${T}/>`;
  const manc = (v) =>
    v === 's'
      ? `<circle r="15" fill="#1d4f5c" ${T}/><circle r="5" fill="#b9d0d2"/>`
      : `<path d="M-20 0H20" stroke="#fff8ee" stroke-width="6"/>${caja(-31, -13, 13, 26, '#1d4f5c', 4)}${caja(18, -13, 13, 26, '#1d4f5c', 4)}`;
  const torre = (x, y) =>
    tubo(`M${x} 0V${y}`) +
    caja(x - 15, -70, 30, 62, '#1d4f5c', 5) +
    `<path d="M${x - 9} -56H${x + 9}M${x - 9} -42H${x + 9}M${x - 9} -28H${x + 9}" stroke="#b9d0d2" stroke-width="3"/>`;
  const barraF = (ps = [1, 0.7], l = 70) => {
    let x = l,
      s = tubo(`M${-l - 34} 0H${l + 34}`, 5);
    ps.forEach((p) => {
      const h = 24 + p * 44;
      s += caja(x, -h / 2, 11, h, '#1d4f5c', 4) + caja(-x - 11, -h / 2, 11, h, '#1d4f5c', 4);
      x += 13;
    });
    return s;
  };

  /* ---- Movimientos: uno por patrón, más las variantes que se ven distintas ---- */
  const banco = caja(-92, -56, 150, 14) + tubo('M-70 -40V-2M36 -40V-2');
  const MOV = {
    bancaBarra: {
      ms: 2300,
      tras: banco,
      obj: 'disco',
      f: (t) =>
        mm2({
          v: 's',
          x: -24,
          y: -106,
          r: -90,
          codo: -1,
          rod: -1,
          hom: [10, 16],
          m: [
            [6, mix(-168, -204, t)],
            [-2, mix(-168, -204, t)],
          ],
          p: [
            [62, -8],
            [74, -8],
          ],
        }),
    },
    bancaInclinada: {
      ms: 2300,
      tras: caja(-62, -50, 74, 14) + `<g transform="translate(-34 -56) rotate(-48)">${caja(-88, -8, 96, 14)}</g>` + tubo('M-26 -36V-2M-66 -96V-2'),
      obj: 'manc',
      f: (t) =>
        mm2({
          v: 's',
          x: -12,
          y: -112,
          r: -42,
          codo: -1,
          rod: -1,
          hom: [16, 14],
          m: [
            [mix(44, 56, t), mix(-160, -198, t)],
            [mix(36, 48, t), mix(-162, -200, t)],
          ],
          p: [
            [66, -8],
            [76, -8],
          ],
        }),
    },
    pechoMaquina: {
      ms: 2200,
      tras: caja(-64, -150, 14, 104) + caja(-58, -50, 70, 14) + tubo('M-24 -36V-2') + torre(-92, -170),
      obj: 'asa',
      f: (t) =>
        mm2({
          v: 's',
          x: 0,
          y: -108,
          r: -4,
          codo: 1,
          rod: -1,
          m: [
            [mix(44, 88, t), -112],
            [mix(44, 88, t), -118],
          ],
          p: [
            [58, -8],
            [66, -8],
          ],
        }),
    },
    fondos: {
      ms: 2300,
      tras: tubo('M66 0V-104M-66 0V-104'),
      del: tubo('M46 -104H88M-88 -104H-46'),
      f: (t) => mm2({ y: mix(-122, -164, t), m: par(66, -112), codo: 1, hom: [46, 4], p: par(12, mix(-46, -88, t)), rod: -1 }),
    },
    aperturas: {
      ms: 2500,
      tras: torre(118, -214) + torre(-118, -214),
      obj: 'cable2',
      ancla: [
        [112, -206],
        [-112, -206],
      ],
      f: (t) => mm2({ codo: -1, m: par(mix(88, 14, t), mix(-128, -92, t)), p: PIES(28) }),
    },
    pecDeck: {
      ms: 2500,
      tras: caja(-46, -160, 92, 110) + caja(-40, -50, 80, 14) + tubo('M0 -36V-2'),
      obj: 'almohadilla',
      f: (t) => mm2({ y: -108, codo: -1, m: par(mix(86, 22, t), -112), p: PIES(34) }),
    },
    dominadas: {
      ms: 2600,
      tras: tubo('M112 0V-226H-112V0'),
      f: (t) => mm2({ y: mix(-104, -146, t), codo: 1, hom: [44, -8], m: par(66, -226), p: par(10, mix(-34, -74, t)), rod: -1 }),
    },
    jalon: {
      ms: 2300,
      tras: tubo('M0 -44V-2') + caja(-38, -52, 76, 14) + tubo('M-112 0V-236H112V0'),
      obj: 'barraCable',
      ancla: [[0, -232]],
      f: (t) => mm2({ y: -104, codo: 1, m: par(68, mix(-190, -122, t)), p: PIES(34) }),
    },
    remoApoyo: {
      ms: 2100,
      tras: `<g transform="translate(34 -78) rotate(50)">${caja(-64, -8, 104, 14)}</g>` + tubo('M30 -74V-2M-18 -2H84'),
      obj: 'disco',
      chico: 18,
      f: (t) =>
        mm2({
          v: 's',
          x: 8,
          y: -126,
          r: 44,
          codo: 1,
          rod: -1,
          m: [
            [mix(62, 34, t), mix(-44, -92, t)],
            [mix(70, 42, t), mix(-44, -92, t)],
          ],
          p: [
            [-54, -8],
            [-44, -8],
          ],
        }),
    },
    remoPolea: {
      ms: 2100,
      tras: caja(-46, -40, 84, 14) + tubo('M-26 -28V-2M20 -28V-2') + torre(124, -120) + caja(84, -44, 10, 42),
      obj: 'cable',
      ancla: [[116, -96]],
      f: (t) =>
        mm2({
          v: 's',
          x: -12 + mix(4, -6, t),
          y: -98,
          r: mix(14, -8, t),
          codo: 1,
          rod: -1,
          m: [
            [mix(78, 34, t), -92],
            [mix(82, 38, t), -96],
          ],
          p: [
            [82, -22, -80],
            [86, -26, -80],
          ],
        }),
    },
    remoBarra: {
      ms: 2100,
      obj: 'disco',
      f: (t) =>
        mm2({
          v: 's',
          x: 20,
          y: -112,
          r: 56,
          codo: 1,
          rod: -1,
          m: [
            [mix(48, 34, t), mix(-34, -76, t)],
            [mix(54, 40, t), mix(-34, -76, t)],
          ],
          p: [
            [-6, -8],
            [4, -8],
          ],
        }),
    },
    pullover: {
      ms: 2500,
      tras: torre(118, -226),
      obj: 'cable',
      ancla: [[110, -218]],
      f: (t) =>
        mm2({
          v: 's',
          x: -14,
          r: mix(20, 8, t),
          codo: -1,
          rod: -1,
          m: [arco(-6, -116, 82, mix(136, 34, t)), arco(0, -116, 82, mix(136, 34, t))],
          p: [
            [-24, -8],
            [2, -8],
          ],
        }),
    },
    militar: { ms: 2400, obj: 'barra', f: (t) => mm2({ codo: 1, m: par(62, mix(-126, -200, t)), p: PIES(28) }) },
    militarSentado: {
      ms: 2400,
      tras: caja(-46, -158, 92, 112) + caja(-42, -50, 84, 14) + tubo('M0 -36V-2'),
      obj: 'manc',
      f: (t) => mm2({ y: -106, codo: 1, m: par(mix(80, 58, t), mix(-126, -192, t)), p: PIES(36) }),
    },
    landmine: {
      ms: 2300,
      obj: 'landmine',
      f: (t) =>
        mm2({
          v: 's',
          x: -20,
          r: 8,
          codo: 1,
          rod: -1,
          m: [
            [mix(26, 58, t), mix(-126, -180, t)],
            [mix(26, 58, t), mix(-126, -180, t)],
          ],
          p: [
            [-36, -8],
            [2, -8],
          ],
        }),
    },
    laterales: {
      ms: 2300,
      obj: 'manc',
      f: (t) =>
        mm2({
          y: -112,
          codo: 1,
          m: [1, -1].map((s) => {
            const p = arco(48, -116, 76, mix(14, 92, t));
            return [p[0] * s, p[1]];
          }),
          p: PIES(26),
        }),
    },
    lateralesPolea: {
      ms: 2300,
      tras: torre(-120, -150),
      obj: 'cable1',
      ancla: [[-114, -14]],
      f: (t) => {
        const a = arco(48, -116, 76, mix(4, 92, t));
        return mm2({ codo: 1, m: [a, [-56, -62]], p: PIES(26) });
      },
    },
    facePull: {
      ms: 2200,
      tras: torre(122, -216),
      obj: 'cable',
      ancla: [[114, -150]],
      f: (t) =>
        mm2({
          v: 's',
          x: -22,
          r: mix(6, -6, t),
          codo: -1,
          rod: -1,
          m: [
            [mix(62, 22, t), mix(-126, -140, t)],
            [mix(66, 26, t), mix(-130, -146, t)],
          ],
          p: [
            [-42, -8],
            [4, -8],
          ],
        }),
    },
    pajaros: {
      ms: 2300,
      obj: 'manc',
      f: (t) =>
        mm2({
          y: -104,
          r: 0,
          agacha: 1,
          codo: 1,
          m: [1, -1].map((s) => {
            const p = arco(44, -92, 72, mix(4, 84, t));
            return [p[0] * s, p[1]];
          }),
          p: PIES(28),
        }),
    },
    sentadilla: { ms: 2700, obj: 'barraFija', f: (t) => mm2({ y: mix(-112, -76, 1 - t), codo: 1, rod: -1, hom: [46, -2], m: par(76, mix(-138, -102, 1 - t)), p: PIES(36) }) },
    hack: {
      ms: 2700,
      tras:
        `<g transform="translate(-52 -70) rotate(-24)">${caja(-9, -104, 15, 150)}</g>` +
        tubo('M-100 -4H96') +
        `<g transform="translate(66 -10) rotate(-16)">${caja(-30, -6, 62, 12, '#1d4f5c')}</g>`,
      f: (t) =>
        mm2({
          v: 's',
          x: mix(-26, -10, 1 - t) - 4,
          y: mix(-124, -88, 1 - t),
          r: -20,
          codo: 1,
          rod: -1,
          m: [
            [mix(12, 28, 1 - t), mix(-152, -116, 1 - t)],
            [mix(18, 34, 1 - t), mix(-152, -116, 1 - t)],
          ],
          p: [
            [56, -24, -16],
            [68, -26, -16],
          ],
        }),
    },
    prensa: {
      ms: 2600,
      tras: `<g transform="translate(-58 -52) rotate(-42)">${caja(-12, -94, 16, 112)}</g>` + caja(-64, -42, 60, 14) + tubo('M-40 -28V-2M-92 -2H40'),
      obj: 'placaPie',
      f: (t) =>
        mm2({
          v: 's',
          x: -24,
          y: -94,
          r: -48,
          codo: 1,
          rod: -1,
          m: [
            [-18, -40],
            [-10, -42],
          ],
          p: [
            [mix(42, 72, t), mix(-112, -140, t), -46],
            [mix(50, 80, t), mix(-104, -132, t), -46],
          ],
        }),
    },
    zancada: {
      ms: 2500,
      obj: 'manc',
      f: (t) =>
        mm2({
          v: 's',
          x: 0,
          y: mix(-108, -78, 1 - t),
          codo: 1,
          rod: -1,
          m: [
            [10, mix(-46, -20, 1 - t)],
            [22, mix(-46, -20, 1 - t)],
          ],
          p: [
            [50, -8],
            [-50, -10, 28],
          ],
        }),
    },
    zancadaPuro: {
      ms: 2500,
      tras: caja(-100, -56, 56, 14) + tubo('M-72 -42V-2'),
      obj: 'manc',
      f: (t) =>
        mm2({
          v: 's',
          x: 0,
          y: mix(-110, -82, 1 - t),
          codo: 1,
          rod: -1,
          m: [
            [10, mix(-48, -22, 1 - t)],
            [22, mix(-48, -22, 1 - t)],
          ],
          p: [
            [36, -8],
            [-58, -64, 50],
          ],
        }),
    },
    puente: {
      ms: 2500,
      tras: caja(-118, -62, 44, 16) + tubo('M-96 -46V-2'),
      obj: 'discoCadera',
      f: (t) =>
        mm2({
          v: 's',
          x: mix(-32, -28, t),
          y: mix(-64, -88, t),
          r: mix(-62, -88, t),
          codo: -1,
          rod: -1,
          m: [
            [mix(12, 20, t), mix(-84, -128, t)],
            [mix(18, 26, t), mix(-84, -128, t)],
          ],
          p: [
            [66, -8],
            [76, -8],
          ],
        }),
    },
    bisagra: {
      ms: 2700,
      obj: 'disco',
      f: (t) => {
        const q = 1 - t,
          r = mix(4, 72, q),
          hx = mix(-4, -30, q),
          hy = -68,
          a = (r * Math.PI) / 180;
        return mm2({
          v: 's',
          x: hx + 44 * Math.sin(a),
          y: hy - 44 * Math.cos(a),
          r,
          codo: 1,
          rod: -1,
          m: [
            [mix(26, 30, q), mix(-46, -22, q)],
            [mix(32, 36, q), mix(-46, -22, q)],
          ],
          p: [
            [2, -8],
            [12, -8],
          ],
        });
      },
    },
    femoralTumbado: {
      ms: 2300,
      tras: caja(-34, -64, 128, 14) + tubo('M-14 -50V-2M76 -50V-2'),
      obj: 'rodillo',
      f: (t) =>
        mm2({
          v: 's',
          x: 26,
          y: -114,
          r: 90,
          codo: -1,
          rod: -1,
          m: [
            [72, -70],
            [78, -72],
          ],
          p: [
            [mix(-82, -52, t), mix(-96, -160, t), mix(90, 170, t)],
            [mix(-78, -48, t), mix(-100, -164, t), mix(90, 170, t)],
          ],
        }),
    },
    femoralSentado: {
      ms: 2300,
      tras: caja(-70, -150, 14, 104) + caja(-62, -56, 74, 14) + tubo('M-26 -42V-2'),
      obj: 'rodillo',
      f: (t) =>
        mm2({
          v: 's',
          x: -6,
          y: -110,
          r: -10,
          codo: 1,
          rod: -1,
          m: [
            [16, -62],
            [24, -62],
          ],
          p: [
            [mix(66, 22, t), mix(-60, -12, t), mix(-60, 20, t)],
            [mix(70, 26, t), mix(-64, -14, t), mix(-60, 20, t)],
          ],
        }),
    },
    extension: {
      ms: 2300,
      tras: caja(-70, -150, 14, 104) + caja(-62, -56, 74, 14) + tubo('M-26 -42V-2'),
      obj: 'rodillo',
      f: (t) =>
        mm2({
          v: 's',
          x: -6,
          y: -110,
          r: -10,
          codo: 1,
          rod: -1,
          m: [
            [16, -62],
            [24, -62],
          ],
          p: [
            [mix(36, 72, t), mix(-12, -72, t), mix(0, -74, t)],
            [mix(40, 76, t), mix(-14, -76, t), mix(0, -74, t)],
          ],
        }),
    },
    abduccion: {
      ms: 2400,
      tras: caja(-46, -160, 92, 106) + caja(-44, -52, 88, 14) + tubo('M0 -38V-2'),
      f: (t) => mm2({ y: -106, codo: 1, rod: -1, m: par(58, -58), p: par(mix(12, 64, t), -22, 0), almo: 1 }),
    },
    patada: {
      ms: 2300,
      tras: torre(118, -180) + tubo('M96 0V-124H78'),
      obj: 'cablePie',
      ancla: [[112, -14]],
      f: (t) =>
        mm2({
          v: 's',
          x: 0,
          y: -112,
          r: mix(10, 26, t),
          codo: 1,
          rod: 1,
          m: [
            [76, -124],
            [80, -128],
          ],
          p: [
            [mix(8, -66, t), mix(-12, -46, t), mix(0, 50, t)],
            [12, -8],
          ],
        }),
    },
    talonesPie: {
      ms: 1900,
      tras: caja(-14, -14, 66, 14, '#1d4f5c', 4) + tubo('M-58 0V-214H20'),
      del: '',
      obj: 'hombreras',
      f: (t) =>
        mm2({
          v: 's',
          x: 4,
          y: mix(-118, -140, t),
          codo: 1,
          rod: -1,
          m: [
            [42, mix(-120, -142, t)],
            [48, mix(-120, -142, t)],
          ],
          p: [
            [4, mix(-20, -38, t), mix(-10, 42, t)],
            [14, mix(-20, -38, t), mix(-10, 42, t)],
          ],
        }),
    },
    talonesSentado: {
      ms: 1900,
      tras: caja(-66, -60, 74, 14) + tubo('M-30 -46V-2') + caja(22, -12, 60, 12, '#1d4f5c', 4),
      obj: 'rodillera',
      f: (t) =>
        mm2({
          v: 's',
          x: -22,
          y: -112,
          codo: 1,
          rod: -1,
          m: [
            [30, mix(-84, -96, t)],
            [36, mix(-84, -96, t)],
          ],
          p: [
            [42, mix(-18, -34, t), mix(-10, 40, t)],
            [52, mix(-18, -34, t), mix(-10, 40, t)],
          ],
        }),
    },
    curl: { ms: 2100, obj: 'barraCorta', f: (t) => mm2({ codo: mix(1, 1, t), m: par(mix(62, 80, t), mix(-46, -124, t)), p: PIES(26) }) },
    curlInclinado: {
      ms: 2100,
      tras: caja(-62, -50, 74, 14) + `<g transform="translate(-34 -56) rotate(-34)">${caja(-9, -100, 15, 108)}</g>` + tubo('M-26 -36V-2'),
      obj: 'manc',
      f: (t) =>
        mm2({
          v: 's',
          x: -14,
          y: -112,
          r: -30,
          codo: 1,
          rod: -1,
          m: [
            [mix(4, 48, t), mix(-38, -122, t)],
            [mix(12, 54, t), mix(-38, -122, t)],
          ],
          p: [
            [62, -8],
            [72, -8],
          ],
        }),
    },
    triceps: {
      ms: 2000,
      tras: torre(-120, -226) + tubo('M-120 -226H4'),
      obj: 'barraCable',
      ancla: [[0, -222]],
      corta: 1,
      f: (t) => mm2({ codo: 1, m: par(mix(34, 42, t), mix(-120, -52, t)), p: PIES(26) }),
    },
    pressCerrado: {
      ms: 2300,
      tras: banco,
      obj: 'disco',
      f: (t) =>
        mm2({
          v: 's',
          x: -24,
          y: -106,
          r: -90,
          codo: -1,
          rod: -1,
          hom: [10, 20],
          m: [
            [14, mix(-158, -202, t)],
            [6, mix(-158, -202, t)],
          ],
          p: [
            [62, -8],
            [74, -8],
          ],
        }),
    },
    crunch: {
      ms: 2300,
      tras: torre(118, -230),
      obj: 'cable',
      ancla: [[104, -222]],
      f: (t) =>
        mm2({
          v: 's',
          x: mix(-22, 2, t),
          y: mix(-88, -72, t),
          r: mix(6, 62, t),
          codo: -1,
          rod: 1,
          m: [
            [mix(26, 48, t), mix(-134, -84, t)],
            [mix(32, 54, t), mix(-134, -86, t)],
          ],
          p: [
            [-74, -10, 70],
            [-66, -10, 70],
          ],
        }),
    },
    rueda: {
      ms: 2700,
      obj: 'rueda',
      f: (t) => {
        const q = 1 - t;
        return mm2({
          v: 's',
          x: mix(-22, 8, q),
          y: mix(-86, -70, q),
          r: mix(40, 72, q),
          codo: 1,
          rod: 1,
          m: [
            [mix(38, 88, q), -18],
            [mix(42, 92, q), -18],
          ],
          p: [
            [-76, -10, 70],
            [-68, -10, 70],
          ],
        });
      },
    },
    piernasColgado: {
      ms: 2400,
      tras: tubo('M-104 0V-228H70'),
      f: (t) =>
        mm2({
          v: 's',
          x: 0,
          y: -128,
          r: mix(0, -16, t),
          codo: 1,
          rod: -1,
          m: [
            [8, -226],
            [18, -226],
          ],
          p: [
            [mix(6, 82, t), mix(-24, -122, t), mix(20, -80, t)],
            [mix(12, 86, t), mix(-24, -126, t), mix(20, -80, t)],
          ],
        }),
    },
    vacuum: { ms: 3400, f: (t) => mm2({ sx: mix(1.05, 0.8, t), codo: 1, hom: [46, 4], m: par(mix(50, 40, t), -78), p: PIES(28) }) },
    granjero: {
      ms: 900,
      obj: 'manc',
      f: (t) =>
        mm2({
          y: -112 - 5 * Math.abs(t - 0.5) * 2,
          codo: 1,
          m: par(60, -46),
          p: [
            [24, -8 - 22 * t],
            [-24, -8 - 22 * (1 - t)],
          ],
        }),
    },
    /* --- Descanso, reacciones y viaje --- */
    quieto: { ms: 2800, f: (t) => mm2({ y: -112 + 3 * t, codo: 1, m: par(58, mix(-52, -55, t)), p: PIES(26) }) },
    saluda: {
      ms: 900,
      f: (t) =>
        mm2({
          codo: 1,
          m: [
            [mix(82, 96, t), -186],
            [-58, -54],
          ],
          p: PIES(26),
        }),
    },
    respira: { ms: 1500, f: (t) => mm2({ y: mix(-92, -98, t), codo: 1, rod: -1, agacha: 1, m: par(34, -46), p: PIES(34) }) },
    agua: {
      ms: 2600,
      obj: 'botella',
      f: (t) =>
        mm2({
          codo: 1,
          m: [
            [mix(60, 26, Math.min(1, t * 1.6)), mix(-70, -116, Math.min(1, t * 1.6))],
            [-56, -56],
          ],
          p: PIES(26),
        }),
    },
    toalla: {
      ms: 1100,
      obj: 'toalla',
      f: (t) =>
        mm2({
          y: -110,
          codo: 1,
          m: [
            [mix(12, 38, t), -142],
            [-56, -56],
          ],
          p: PIES(26),
        }),
    },
    sentado: {
      ms: 1700,
      tras: `<path d="M-54 0Q-60 -44 -22 -48Q40 -58 58 -30Q66 -8 60 0Z" fill="#1d4f5c" ${T}/>`,
      f: (t) =>
        mm2({
          y: -96,
          codo: 1,
          rod: -1,
          m: par(56, -46),
          p: [
            [24, mix(-14, -8, t)],
            [-24, mix(-8, -14, t)],
          ],
        }),
    },
    estira: {
      ms: 2400,
      f: (t) =>
        mm2({
          r: mix(-4, -14, t),
          codo: 1,
          m: [
            [mix(4, -24, t), mix(-196, -200, t)],
            [-62, -78],
          ],
          p: PIES(32),
        }),
    },
    mira: {
      ms: 2600,
      f: (t) =>
        mm2({
          v: 's',
          r: -8,
          codo: -1,
          rod: -1,
          m: [
            [44, mix(-150, -153, t)],
            [26, -56],
          ],
          p: [
            [-14, -8],
            [14, -8],
          ],
        }),
    },
    brazos: {
      ms: 3000,
      f: (t) =>
        mm2({
          y: -112 + 2 * t,
          codo: 1,
          m: [
            [-22, -92],
            [22, -86],
          ],
          p: PIES(30),
          cruza: 1,
        }),
    },
    flexiona: { ms: 700, f: (t) => mm2({ y: -112, codo: -1, hom: [46, -4], m: par(mix(74, 68, t), mix(-172, -180, t)), codoAlto: 1, p: PIES(32) }) },
    fiesta: { ms: 640, f: (t) => mm2({ y: -104 - 40 * t, codo: 1, m: par(mix(74, 84, t), mix(-150, -216, t)), p: par(30, -8 - 36 * t) }) },
    bandera: {
      ms: 2600,
      obj: 'bandera',
      f: (t) =>
        mm2({
          codo: 1,
          m: [
            [74, -116],
            [-56, mix(-54, -58, t)],
          ],
          p: PIES(28),
        }),
    },
    cuida: {
      ms: 3000,
      tras: `<path d="M-54 0Q-60 -44 -22 -48Q40 -58 58 -30Q66 -8 60 0Z" fill="#1d4f5c" ${T}/>`,
      f: (t) =>
        mm2({
          y: -96 + 2 * t,
          codo: 1,
          rod: -1,
          m: par(22, -74),
          p: [
            [26, -8],
            [-26, -8],
          ],
        }),
    },
    duerme: {
      ms: 3600,
      f: (t) =>
        mm2({
          v: 's',
          x: 0,
          y: -50,
          r: -84 + 3 * t,
          codo: 1,
          rod: -1,
          m: [
            [30, -14],
            [36, -14],
          ],
          p: [
            [92, -10, -70],
            [98, -14, -70],
          ],
        }),
    },
    camina: {
      ms: 520,
      f: (t) =>
        mm2({
          v: 's',
          x: 0,
          y: -112 - 4 * Math.sin(Math.PI * t),
          r: 10,
          codo: 1,
          rod: -1,
          m: [
            [mix(-34, 48, t), -70],
            [mix(48, -34, t), -72],
          ],
          p: [
            [mix(34, -30, t), -8 - 14 * Math.sin(Math.PI * t) * 0.4, mix(-14, 24, t)],
            [mix(-30, 34, t), -8 - 20 * Math.sin(Math.PI * t), mix(24, -14, t)],
          ],
        }),
    },
  };
  /* Qué movimiento le toca a cada variante del catálogo real de la app. */
  const POR_ID = {
    'chest.incline_press_db': 'bancaInclinada',
    'chest.dip_parallel': 'fondos',
    'chest.press_machine': 'pechoMaquina',
    'chest.fly_pecdeck': 'pecDeck',
    'back.lat_pulldown': 'jalon',
    'back.row_barbell': 'remoBarra',
    'back.row_pendlay': 'remoBarra',
    'back.row_cable': 'remoPolea',
    'back.row_machine': 'remoPolea',
    'shoulders.press_overhead_db_seated': 'militarSentado',
    'shoulders.press_landmine': 'landmine',
    'shoulders.lateral_raise_cable': 'lateralesPolea',
    'shoulders.rear_delt_fly': 'pajaros',
    'quads.squat_hack': 'hack',
    'quads.bulgarian_split_squat': 'zancadaPuro',
    'glutes.bulgarian_hip': 'zancadaPuro',
    'functional.bulgarian_db': 'zancadaPuro',
    'hamstrings.leg_curl_lying': 'femoralTumbado',
    'calves.calf_raise_seated': 'talonesSentado',
    'biceps.curl_incline': 'curlInclinado',
    'triceps.dips': 'fondos',
    'abs.ab_wheel': 'rueda',
  };
  const POR_PATRON = {
    empuje_horizontal: 'bancaBarra',
    empuje_vertical: 'militar',
    tiron_vertical: 'dominadas',
    tiron_horizontal: 'remoApoyo',
    sentadilla: 'sentadilla',
    bisagra: 'bisagra',
    flexion_rodilla: 'femoralSentado',
    prensa: 'prensa',
    zancada: 'zancada',
    puente_cadera: 'puente',
    press_triceps: 'pressCerrado',
    carga_transportada: 'granjero',
    aislamiento_pecho: 'aperturas',
    pullover: 'pullover',
    deltoide_lateral: 'laterales',
    deltoide_posterior: 'facePull',
    extension_rodilla: 'extension',
    abduccion_cadera: 'abduccion',
    patada_gluteo: 'patada',
    pantorrilla: 'talonesPie',
    curl_biceps: 'curl',
    extension_triceps: 'triceps',
    flexion_abdominal: 'crunch',
    elevacion_piernas: 'piernasColgado',
    vacuum: 'vacuum',
  };
  const movDe = (id, pat) => POR_ID[id] || POR_PATRON[pat] || 'quieto';

  /* ---- Caras ---- */
  const L = (d, w = 5) => `<path d="${d}" fill="none" stroke="#0b2a33" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const ojo = (x, y = -4, rx = 5.5, ry = 7.5) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#0b2a33"/><circle cx="${x + 1.8}" cy="${y - 2.6}" r="2.1" fill="#fff"/>`;
  const ojos = `<g class="ojos">${ojo(-18)}${ojo(18)}</g>`,
    medios = `<g class="ojos"><path d="M-24.5 -5H-11.5Q-12 4 -18 4T-24.5 -5ZM11.5 -5H24.5Q24 4 18 4T11.5 -5Z" fill="#0b2a33"/></g>${L('M-26 -6H-10M10 -6H26', 4.5)}`;
  const CARA = {
    neutro: ojos + L('M-7 14H8'),
    foco: ojos + L('M-28 -19L-11 -14M28 -19L11 -14') + L('M-8 15H8'),
    fuerza:
      L('M-27 -11L-14 -4L-27 3M27 -11L14 -4L27 3') +
      `<path d="M-15 10H15Q17 22 12 22H-12Q-17 22 -15 10Z" fill="#fff" stroke="#0b2a33" stroke-width="4"/>` +
      L('M-5 10V22M5 10V22', 2.5),
    seco: medios + L('M-9 14H9'),
    orgullo: L('M-27 -3Q-18 -13 -10 -3M10 -3Q18 -13 27 -3') + L('M-8 11Q2 20 13 9'),
    fiesta: L('M-27 -2Q-18 -14 -10 -2M10 -2Q18 -14 27 -2') + `<path d="M-16 8H16Q14 29 0 29T-16 8Z" fill="#0b2a33"/><path d="M-9 22Q0 15 9 22Q5 27 0 27T-9 22Z" fill="#ff8a4c"/>`,
    cansa: medios + `<ellipse cy="16" rx="7" ry="6" fill="#0b2a33"/><path d="M36 -14Q44 -3 37 1T31 -5Q32 -9 36 -14Z" fill="#8fd3dc" stroke="#0b2a33" stroke-width="3"/>`,
    cuida: ojos + L('M-28 -14L-12 -20M28 -14L12 -20', 4.5) + L('M-7 16Q0 11 7 16'),
    duerme: L('M-26 -3Q-18 4 -11 -3M11 -3Q18 4 26 -3') + `<ellipse cy="13" rx="4" ry="3" fill="#0b2a33"/>`,
    sorpresa: `<g class="ojos">${ojo(-18, -5, 7, 10)}${ojo(18, -5, 7, 10)}</g><ellipse cy="17" rx="6" ry="7" fill="#0b2a33"/>`,
  };
  const calor = (q) => {
    const a = [220, 203, 179],
      b = [255, 138, 76],
      c = [255, 208, 120],
      m = (x, y, t) => x.map((v, i) => Math.round(v + (y[i] - v) * t));
    return `rgb(${(q < 0.7 ? m(a, b, q / 0.7) : m(b, c, (q - 0.7) / 0.3)).join()})`;
  };
  const miembro = (c, w, k) => `<path class="${c}" fill="none" stroke="#0b2a33" stroke-width="${w + 8}"/><path class="${c}" fill="none" stroke="${k.brazo}" stroke-width="${w}"/>`;
  const zapato = (k) => `<path d="M-10 8V-1Q-8 -9 1 -8Q18 -5 20 8Z" fill="${k.tela}" stroke="#0b2a33" stroke-width="4.5"/><path d="M-10 8H20" stroke="#fff8ee" stroke-width="3"/>`;
  const partes = (k) => ({
    brazo: (l) => `<g class="b${l}">${miembro('br', 14, k)}</g>`,
    pierna: (l) => `<g class="q${l}">${miembro('pi', 15, k)}<g class="pie">${zapato(k)}</g></g>`,
    mano: (l) => `<circle class="mn${l}" r="10.5" fill="${k.cuerpo}" stroke="#0b2a33" stroke-width="4"/>`,
  });
  /* Dibuja el compañero. o = {mov, cara, asa (0-1, qué tan caliente), sem (semanas: largo de la cinta), discos, ropa (lo que lleva puesto; si no se dice, lo del perfil abierto)} */
  function companero(o) {
    const M = MOV[o.mov] || MOV.quieto,
      lado = M.f(0).v === 's',
      col = calor(o.asa || 0),
      n = Math.min(8, o.sem || 1),
      cola = 10 + n * 4.5,
      prop = objeto(M, o, lado),
      puesta = o.ropa || ROPA.actual(),
      k = ROPA.colores(puesta),
      ropa = ROPA.capas(puesta, lado),
      { brazo, pierna, mano } = partes(k),
      aLado = lado ? 'transform="translate(17 1) scale(.8 1)"' : '';
    const cuerpo = `<g class="cu"><path d="M-25 -30C-40 -84 40 -84 25 -30" fill="none" stroke="#0b2a33" stroke-width="22"/><path d="M-25 -30C-40 -84 40 -84 25 -30" fill="none" stroke="${col}" stroke-width="14"/>
 <g class="cola"><path d="M-46 -20q${-cola * 0.6} -8 ${-cola} 3l5 5l-7 5q${cola * 0.5} -4 ${cola} -3Z" fill="${k.tela}" stroke="#0b2a33" stroke-width="4"/></g>
 <circle r="50" fill="${k.cuerpo}"/><path d="M-20 46A50 50 0 0 0 48 -14Q46 34 -20 46Z" fill="${k.sombra}"/><path d="M-47 -20Q0 -8 47 -20" fill="none" stroke="${k.tela}" stroke-width="12"/><circle r="50" fill="none" stroke="#0b2a33" stroke-width="4.5"/>${ropa.ropa}<g class="cara" ${aLado}>${CARA[o.cara] || CARA.neutro}</g>${ropa.cara ? `<g ${aLado}>${ropa.cara}</g>` : ''}${ropa.cabeza}</g>`,
      capa = ropa.detras ? `<g class="capa">${ropa.detras}</g>` : '';
    const orden = lado
      ? `${brazo(1)}${mano(1)}${pierna(1)}${cuerpo}${pierna(0)}${prop.medio}${brazo(0)}${mano(0)}`
      : M.f(0).cruza || 0
        ? `${pierna(0)}${pierna(1)}${cuerpo}${brazo(0)}${mano(0)}${brazo(1)}${mano(1)}`
        : `${prop.atras}${pierna(0)}${pierna(1)}${cuerpo}${prop.medio}${brazo(0)}${brazo(1)}${mano(0)}${mano(1)}`;
    return `<g class="comp" data-m="${o.mov}" data-c="${o.cara || ''}" data-auto="${o.auto ? 1 : ''}" data-pesado="${o.pesado ? 1 : ''}" stroke-linecap="round" stroke-linejoin="round">${M.tras || ''}${lado ? prop.atras : ''}${capa}<path class="cab" fill="none" stroke="#fff8ee" stroke-width="3"/>${orden}${prop.del}${M.del || ''}</g>`;
  }
  function objeto(M, o, lado) {
    const v = lado ? 's' : 'f',
      r = { atras: '', medio: '', del: '' },
      g = (c, s) => `<g class="${c}">${s}</g>`,
      ps = o.discos || [1, 0.7];
    switch (M.obj) {
      case 'barra':
      case 'barraFija':
        r.atras = g('ob', barraF(ps, 86));
        break;
      case 'barraCorta':
        r.del = '';
        r.medio = g(
          'ob',
          barraF(
            ps.slice(0, 2).map((x) => x * 0.7),
            92,
          ),
        );
        break;
      case 'barraCable':
        r.medio = g('ob', tubo(M.corta ? 'M-46 0H46' : 'M-84 8L-66 0H66L84 8', 5));
        break;
      case 'disco':
        r.medio = g('ob', disco(M.chico || 26));
        break;
      case 'discoCadera':
        r.del = g('oc', disco(24));
        break;
      case 'manc':
        r.atras = lado ? g('o1', manc(v)) : '';
        r.medio = (lado ? '' : g('o1', manc(v))) + g('o0', manc(v));
        break;
      case 'asa':
      case 'cable':
        r.medio = g('ob', caja(-5, -13, 10, 26, '#2b7585', 4));
        break;
      case 'cable2':
      case 'almohadilla':
        r.medio = [0, 1].map((l) => g('o' + l, M.obj === 'cable2' ? caja(-5, -12, 10, 24, '#2b7585', 4) : caja(-9, -34, 18, 60))).join('');
        break;
      case 'cable1':
        r.medio = g('o0', caja(-5, -12, 10, 24, '#2b7585', 4));
        break;
      case 'rodillo':
        r.del = g('op', `<circle r="12" fill="#2b7585" ${T}/>`);
        break;
      case 'placaPie':
        r.atras = g('op', `<g transform="rotate(44)">${caja(12, -44, 13, 88, '#1d4f5c')}</g>`);
        break;
      case 'hombreras':
        r.del = g('ocu', caja(-22, -74, 52, 13));
        break;
      case 'rodillera':
        r.del = g('orr', caja(-26, -11, 52, 14) + disco(0).slice(0, 0));
        break;
      case 'rueda':
        r.medio = g('ob', `<circle r="17" fill="#1d4f5c" ${T}/><circle r="6" fill="#fff8ee" ${T}/>`);
        break;
      case 'landmine':
        r.atras = '<path class="lm" fill="none" stroke="#0b2a33" stroke-width="12"/><path class="lm" fill="none" stroke="#e6d6bf" stroke-width="5"/>';
        break;
      case 'botella':
        r.medio = g('o0', `<g transform="rotate(-60) translate(0 -14)">${caja(-7, -16, 14, 28, '#8fd3dc', 5)}${caja(-4, -23, 8, 8, '#fff8ee', 2)}</g>`);
        break;
      case 'toalla':
        r.medio = g('o0', `<path d="M-15 -6Q0 -12 14 -6L16 24Q0 18 -13 26Z" fill="#8fd3dc" ${T}/>`);
        break;
      case 'bandera':
        r.atras = `<g transform="translate(74 0)">${tubo('M0 0V-206', 4)}<g class="tela"><path d="M3 -206Q26 -216 44 -204T80 -204L76 -162Q58 -170 42 -162T3 -162Z" fill="#ff8a4c" ${T}/></g></g>`;
        break;
    }
    return r;
  }
  /* Coloca todo según t. Se guardan los nodos una sola vez por compañero para no buscar en cada cuadro. */
  const NOD = new WeakMap();
  const nodos = (g) => {
    let n = NOD.get(g);
    if (!n) {
      const q = (s) => g.querySelector(s),
        a = (s) => [...g.querySelectorAll(s)];
      n = {
        cu: q('.cu'),
        b: [a('.b0 .br'), a('.b1 .br')],
        p: [a('.q0 .pi'), a('.q1 .pi')],
        z: [q('.q0 .pie'), q('.q1 .pie')],
        m: [q('.mn0'), q('.mn1')],
        o: [q('.o0'), q('.o1')],
        ob: q('.ob'),
        oc: q('.oc'),
        op: q('.op'),
        ocu: q('.ocu'),
        orr: q('.orr'),
        cab: q('.cab'),
        lm: a('.lm'),
        cara: q('.cara'),
        cola: q('.cola'),
        capa: q('.capa'),
        ojos: q('.ojos'),
        tela: q('.tela'),
      };
      NOD.set(g, n);
    }
    return n;
  };
  const mueveA = (e, x, y, r) => e && e.setAttribute('transform', `translate(${f1(x)} ${f1(y)})${r ? ` rotate(${f1(r)})` : ''}`);
  function posa(g, t, ahora = 0) {
    const M = MOV[g.dataset.m];
    if (!M) return;
    const o = M.f(t),
      n = nodos(g),
      s = o.v === 's',
      H = o.hom || [46, -4];
    const hom = s ? [local(o, o.hom ? H[0] : 6, H[1]), local(o, (o.hom ? H[0] : 6) + 7, H[1])] : [local(o, H[0], H[1]), local(o, -H[0], H[1])],
      cad = s ? [local(o, -2, 42), local(o, 7, 42)] : [local(o, 20, 43), local(o, -20, 43)];
    n.cu.setAttribute('transform', `translate(${f1(o.x)} ${f1(o.y)}) rotate(${f1(o.r || 0)})${o.sx ? ` scale(${f1(o.sx * 100) / 100} 1)` : ''}`);
    for (let l = 0; l < 2; l++) {
      const e = s ? 1 : l ? -1 : 1,
        m = o.m[l],
        p = o.p[l],
        db = hueso(hom[l], m, 40, o.codoAlto ? e : o.codo * e * (s ? 1 : -1)),
        dp = hueso(cad[l], p, 33, s ? o.rod : -e * (o.pata || 1));
      for (const q of n.b[l]) q.setAttribute('d', db);
      for (const q of n.p[l]) q.setAttribute('d', dp);
      mueveA(n.m[l], m[0], m[1]);
      n.z[l].setAttribute('transform', `translate(${f1(p[0])} ${f1(p[1])}) ${s ? '' : `scale(${l ? -1 : 1} 1) `}rotate(${f1((p[2] || 0) * (s || !l ? 1 : -1))})`);
      if (n.o[l]) mueveA(n.o[l], m[0], m[1]);
    }
    const mx = (o.m[0][0] + o.m[1][0]) / 2,
      my = (o.m[0][1] + o.m[1][1]) / 2;
    if (n.ob) mueveA(n.ob, s ? o.m[0][0] : mx, s ? o.m[0][1] : my);
    if (n.oc) {
      const c = local(o, 46, 40);
      mueveA(n.oc, c[0], c[1]);
    }
    if (n.op) mueveA(n.op, o.p[0][0] + (M.obj === 'rodillo' ? 0 : 0), o.p[0][1]);
    if (n.ocu) mueveA(n.ocu, o.x, o.y);
    if (n.orr) mueveA(n.orr, 34, o.p[0][1] - 48);
    if (M.ancla) {
      const c = M.ancla;
      let d = '';
      if (M.obj === 'cable2') d = c.map((a, l) => `M${a}L${f1(o.m[l][0])} ${f1(o.m[l][1])}`).join('');
      else if (M.obj === 'cablePie') d = `M${c[0]}L${f1(o.p[0][0])} ${f1(o.p[0][1])}`;
      else if (M.obj === 'cable1') d = `M${c[0]}L${f1(o.m[0][0])} ${f1(o.m[0][1])}`;
      else d = `M${c[0]}L${f1(s ? o.m[0][0] : mx)} ${f1(s ? o.m[0][1] : my)}`;
      n.cab.setAttribute('d', d);
    }
    for (const q of n.lm) q.setAttribute('d', `M112 -6L${f1(o.m[0][0])} ${f1(o.m[0][1])}`);
    if (n.cola) n.cola.setAttribute('transform', `rotate(${f1(6 * Math.sin(ahora / 420))} -46 -20)`);
    if (n.capa) n.capa.setAttribute('transform', `${n.cu.getAttribute('transform')} skewX(${f1(3 * Math.sin(ahora / 520))})`);
    if (n.tela) n.tela.setAttribute('transform', `skewY(${f1(3 * Math.sin(ahora / 300))})`);
    if (n.ojos) n.ojos.setAttribute('transform', ahora % 3700 < 130 ? 'translate(0 -4) scale(1 .12) translate(0 4)' : '');
  }
  const ponCara = (g, c) => {
    if (g && g.dataset.c !== c) {
      g.dataset.c = c;
      const n = nodos(g);
      n.cara.innerHTML = CARA[c];
      n.ojos = n.cara.querySelector('.ojos');
    }
  };

  return { MOV, CARA, TINTA, TRAZO: T, mix, f1, movDe, companero, posa, ponCara };
});
