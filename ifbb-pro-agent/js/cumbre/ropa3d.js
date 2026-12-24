/* Cumbre (DEC-067). La ropa de Ketti en 3D, para `cuerpo.js`: cada prenda es una lista de piezas { c: color, r: anillos de puntos, fino: sin borde } hechas aquí, sin archivos de modelos.
 * Ejes del cuerpo: x hacia el frente, y hacia los lados, z hacia arriba. La cabeza es una bola de radio 0,15 en (0, 0, 1.65). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./ropa.js'));
  else root.CUMBRE_ROPA3D = factory(root.CUMBRE_ROPA);
})(typeof self !== 'undefined' ? self : this, function (ROPA) {
  'use strict';
  const TAU = Math.PI * 2, TINTA = '#0b2a33', CLARO = '#fff8ee', CAB = [0, 0, 1.65];
  const cada = (n, f) => Array.from({ length: n }, (_, i) => f(i));
  // Gira un perfil [radio, alto] alrededor de z, de abajo hacia arriba. `f(a, j)`: cuánto crece el radio en ese ángulo.
  const torno = (perfil, c = [0, 0, 0], ex = 1, ey = 1, sg = 26, f = () => 1) => perfil.map(([r, z], j) => cada(sg, i => { const a = (i / sg) * TAU, k = Math.max(r, 1e-4) * f(a, j); return [c[0] + k * ex * Math.cos(a), c[1] + k * ey * Math.sin(a), c[2] + z]; }));
  const bola = (c, r, gira = p => p) => cada(9, j => cada(14, i => { const t = -Math.PI / 2 + (Math.PI * Math.min(8, Math.max(0, j))) / 8, a = (i / 14) * TAU, q = Math.max(Math.cos(t), 1e-3), p = gira([r[0] * q * Math.cos(a), r[1] * q * Math.sin(a), r[2] * Math.sin(t)]); return p.map((v, k) => v + c[k]); }));
  // Un tubo de radio g (o uno por punto, si es una lista) por los puntos p.
  const tubo = (p, g, sg = 8) => p.map((q, i) => {
    const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], d = b.map((v, k) => v - a[k]), l = Math.hypot(...d) || 1, t = d.map(v => v / l), u0 = Math.abs(t[0]) < 0.8 ? [1, 0, 0] : [0, 0, 1];
    const cruz = (x, y) => [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]], u1 = cruz(t, u0), m = Math.hypot(...u1), u = u1.map(v => v / m), w = cruz(t, u);
    return cada(sg, k => { const e = (k / sg) * TAU; return q.map((v, z) => v + (g[i] || g) * (Math.cos(e) * u[z] + Math.sin(e) * w[z])); });
  });
  const aro = (c, R, g, sy = 1) => cada(33, i => { const a = (i / 32) * TAU; return cada(8, k => { const e = (k / 8) * TAU, q = R + g * Math.cos(e); return [c[0] + q * Math.cos(a), c[1] + q * sy * Math.sin(a), c[2] + g * Math.sin(e)]; }); });
  const domo = R => torno(cada(8, i => { const t = 0.45 + (i / 7) * (Math.PI / 2 - 0.45); return [R * Math.cos(t), R * Math.sin(t)]; }), CAB);
  const inclina = (g) => { const c = Math.cos(g), s = Math.sin(g); return p => [p[0] * c + p[2] * s, p[1], p[2] * c - p[0] * s]; }; // hacia el frente
  const ladea = (g) => { const c = Math.cos(g), s = Math.sin(g); return p => [p[0], p[1] * c - p[2] * s, p[1] * s + p[2] * c]; };

  const CABEZAS = {
    gorra: c => [{ c, r: domo(0.163) }, { c, r: bola([0.165, 0, 1.722], [0.105, 0.105, 0.011], inclina(0.12)) }],
    lana: c => [{ c, r: domo(0.166) }, { c: CLARO, r: aro([0, 0, 1.737], 0.15, 0.024) }, { c: CLARO, r: bola([0, 0, 1.962], [0.05, 0.05, 0.05]) }],
    pintao: () => [{ c: '#f6e8cb', r: torno([[0.09, -0.008], [0.2, -0.004], [0.268, 0.012], [0.275, 0.02], [0.265, 0.024], [0.2, 0.008], [0.09, 0.006]], [0, 0, 1.752], 1.06, 0.96, 34) }, { c: '#f6e8cb', r: torno([[0.13, 0], [0.132, 0.05], [0.122, 0.095], [0.09, 0.115], [0.001, 0.112]], [0, 0, 1.752]) }, { c: TINTA, r: aro([0, 0, 1.772], 0.131, 0.013) }, { c: TINTA, r: aro([0, 0, 1.808], 0.13, 0.004) }, { c: TINTA, r: aro([0, 0, 1.769], 0.232, 0.004) }],
    corona: () => [{ c: '#ffc94f', r: torno([[0.128, 0], [0.136, 0.05], [0.12, 0.052], [0.001, 0.03]], [0, 0, 1.742]) }].concat(cada(7, i => { const a = (i / 7) * TAU, x = 0.129 * Math.cos(a), y = 0.129 * Math.sin(a); return [{ c: '#ffc94f', r: torno([[0.036, 0], [0.026, 0.03], [0.004, 0.075]], [x, y, 1.782], 1, 1, 10) }, { c: CLARO, r: bola([x, y, 1.862], [0.013, 0.013, 0.013]) }]; }).flat()),
    lazo: c => { const p = [0.055, 0.1, 1.79], g = ladea(-0.45); return [-1, 1].map(s => ({ c, r: torno([[0.014, 0.008], [0.034, 0.035], [0.044, 0.07], [0.03, 0.088], [0.001, 0.09]], [0, 0, 0], 0.55, 1).map(an => an.map(q => { const v = g([q[0], s * q[2], q[1]]); return v.map((n, k) => n + p[k]); })) })).concat([{ c, r: bola(p, [0.024, 0.02, 0.024]) }]); },
    flor: c => { const p = [0.085, 0.095, 1.775]; return cada(5, i => ({ c, r: bola([p[0] + 0.012, p[1] + 0.036 * Math.sin(i * 1.2566), p[2] + 0.036 * Math.cos(i * 1.2566)], [0.016, 0.028, 0.028]) })).concat([{ c: CLARO, r: bola([p[0] + 0.026, p[1], p[2]], [0.017, 0.02, 0.02]) }]); },
    audifonos: c => [{ c, r: tubo(cada(17, i => { const a = (i / 16) * Math.PI; return [-0.01, 0.172 * Math.cos(a), 1.65 + 0.172 * Math.sin(a)]; }), 0.012) }].concat([-1, 1].map(s => ({ c, r: bola([-0.01, s * 0.158, 1.645], [0.052, 0.03, 0.06]) })), [-1, 1].map(s => ({ c: CLARO, r: bola([-0.01, s * 0.182, 1.645], [0.024, 0.01, 0.028]) }))),
    gato: c => [-1, 1].flatMap(s => { const g = ladea(-s * 0.42), pon = (p, d) => p.map(an => an.map(q => { const v = g([q[0] * 0.5 + d, q[1], q[2]]); return [v[0] + 0.05, v[1] + s * 0.1, v[2] + 1.75]; })); return [{ c, r: pon(torno([[0.062, -0.02], [0.054, 0.035], [0.032, 0.09], [0.002, 0.125]]), 0) }, { c: CLARO, r: pon(torno([[0.036, 0.0], [0.031, 0.035], [0.016, 0.07], [0.001, 0.088]]), 0.018) }]; }),
    casco: c => [{ c, r: domo(0.17) }, { c, r: aro([0.008, 0, 1.728], 0.158, 0.016) }, { c: '#ffd08a', r: bola([0.158, 0, 1.765], [0.024, 0.032, 0.032]) }, { c: CLARO, r: bola([0.177, 0, 1.765], [0.01, 0.016, 0.016]) }],
    laurel: () => cada(12, i => { const a = 0.42 + (i / 11) * (TAU - 0.84), z = 1.728 + 0.022 * (i % 2); return { c: '#7cc79a', r: bola([0.152 * Math.cos(a), 0.152 * Math.sin(a), z], [0.014, 0.024, 0.036], p => { const q = [p[0], p[1] * 0.8 - p[2] * 0.6, p[1] * 0.6 + p[2] * 0.8]; return [q[0] * Math.cos(a) - q[1] * Math.sin(a), q[0] * Math.sin(a) + q[1] * Math.cos(a), q[2]]; }) }; }),
    dormir: c => [{ c, r: domo(0.166) }, { c, r: tubo([[0, 0, 1.76], [0, 0.035, 1.815], [0, 0.09, 1.845], [0, 0.145, 1.84], [0, 0.185, 1.8], [0, 0.2, 1.755]], [0.122, 0.1, 0.075, 0.05, 0.03, 0.012], 16) }, { c: CLARO, r: aro([0, 0, 1.737], 0.15, 0.022) }, { c: CLARO, r: bola([0, 0.2, 1.742], [0.028, 0.028, 0.028]) }],
  };
  const OJO = s => [0.15, s * 0.05, 1.655], dos = f => [f(1), f(-1)].flat();
  const RASGOS = {
    pestanas: () => dos(s => [[0.02, 0.014, 0.036, 0.026], [0.023, 0.004, 0.042, 0.009]].map(([a, b, x, y]) => ({ c: TINTA, r: tubo([[0.145, s * (0.045 + a), 1.655 + b], [0.137, s * (0.045 + x), 1.655 + y]], 0.0035) }))),
    rubor: () => dos(s => [{ c: '#f5a29b', r: bola([0.119, s * 0.082, 1.617], [0.012, 0.024, 0.014], p => { const g = s * 0.6; return [p[0] * Math.cos(g) - p[1] * Math.sin(g), p[0] * Math.sin(g) + p[1] * Math.cos(g), p[2]]; }) }]),
    pecas: () => dos(s => [[0.07, 1.622], [0.085, 1.612], [0.098, 1.624]].map(([y, z]) => ({ c: '#b9794a', r: bola([Math.sqrt(0.0222 - y * y - (z - 1.65) * (z - 1.65)), s * y, z], [0.004, 0.005, 0.005]) }))),
  };
  const patas = c => dos(s => [{ c, r: tubo([[0.148, s * 0.083, 1.66], [0.11, s * 0.125, 1.665], [0.02, s * 0.156, 1.668]], 0.005) }]), puente = c => ({ c, r: tubo([[0.158, -0.016, 1.66], [0.162, 0, 1.664], [0.158, 0.016, 1.66]], 0.005) });
  const marco = (f, c) => dos(s => [{ c, r: tubo(cada(25, i => { const [y, z] = f((i / 24) * TAU); return [0.158 - Math.abs(y) * 0.1, s * (0.05 + y), 1.655 + z]; }), 0.0055) }]);
  const LENTE = {
    redondos: () => [...marco(a => [0.035 * Math.cos(a), 0.035 * Math.sin(a)], TINTA), puente(TINTA), ...patas(TINTA)],
    sol: () => [...dos(s => [{ c: TINTA, r: bola([0.153, s * 0.051, 1.657], [0.01, 0.039, 0.03]) }]), puente(TINTA), ...patas(TINTA)],
    estrella: c => [...marco(a => { const k = (a / TAU) * 10, i = Math.floor(k), f = k - i, r = j => (j % 2 ? 0.019 : 0.042), p = j => [r(j) * Math.sin(j * 0.62832), r(j) * Math.cos(j * 0.62832)], u = p(i), v = p(i + 1); return [u[0] + (v[0] - u[0]) * f, u[1] + (v[1] - u[1]) * f]; }, c), puente(c), ...patas(c)],
    nieve: c => [{ c: '#4c9be0', r: bola([0.1, 0, 1.66], [0.075, 0.122, 0.042]) }, { c, r: tubo(cada(21, i => { const a = 0.75 + (i / 20) * (TAU - 1.5); return [0.156 * Math.cos(a), 0.156 * Math.sin(a), 1.663]; }), 0.012) }],
    corazon: c => [...marco(a => [0.0024 * 16 * Math.sin(a) ** 3, 0.0024 * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) + 0.004], c), puente(c), ...patas(c)],
  };
  // `muslos`: los anillos de cada muslo del cuerpo, de la cadera a la rodilla. El short y la falda los siguen.
  const ROPAS = {
    cinturon: c => [{ c, r: torno([[0.118, 0], [0.136, 0.006], [0.136, 0.064], [0.118, 0.07]], [0, 0, 1.035], 1, 1.16) }, { c: '#ffc94f', r: bola([0.136, 0, 1.07], [0.014, 0.038, 0.034]) }],
    medalla: c => [-1, 1].map(s => ({ c, r: tubo([[-0.02, s * 0.085, 1.455], [0.085, s * 0.078, 1.42], [0.137, s * 0.045, 1.35], [0.15, s * 0.012, 1.29]], 0.011) })).concat([{ c: '#ffc94f', r: bola([0.156, 0, 1.262], [0.014, 0.038, 0.038]) }, { c: CLARO, r: bola([0.168, 0, 1.262], [0.006, 0.018, 0.018]) }]),
    short: (c, muslos) => [{ c, r: torno([[0.07, -0.04], [0.122, 0.0], [0.134, 0.06], [0.127, 0.13], [0.11, 0.18]], [0, 0, 0.875], 1, 1.2) }].concat(muslos.map(m => ({ c, r: m.slice(0, 9).map((an, j) => { const o = [0, 1, 2].map(k => an.reduce((s, p) => s + p[k], 0) / an.length); return an.map(p => p.map((v, k) => o[k] + (v - o[k]) * (1.1 + j * 0.02))); }) }))),
    falda: c => [{ c, r: torno([[0.262, 0], [0.225, 0.075], [0.175, 0.15], [0.126, 0.215], [0.114, 0.25]], [0.012, 0, 0.8], 0.98, 1.06, 56, (a, j) => 1 + [0.075, 0.06, 0.03, 0, 0][j] * Math.cos(8 * a)) }],
    capa: c => [{ c, r: cada(12, j => { const t = 1 - j / 11, an = 0.13 + 0.17 * Math.pow(t, 0.8), x0 = -0.115 - 0.17 * t; return cada(30, i => { const a = (i / 30) * TAU, y = an * Math.cos(a); return [x0 + 0.35 * y * y / an + 0.02 * t * Math.cos((y / an) * 9) + 0.007 * Math.sin(a), y, 0.6 + 0.85 * (1 - t)]; }); }) }, { c, r: aro([-0.005, 0, 1.452], 0.082, 0.02, 1.15) }],
  };

  // Todas las piezas que lleva puestas. `soloCabeza`: sin ropa del cuerpo, para que en Progreso y en «¿Dónde te duele?» no tape músculos ni zonas.
  function piezas(x, muslos, soloCabeza) {
    const c = ROPA.colores(x).tela, de = (t, id) => (t[id] ? t[id](c, muslos) : []);
    return [...de(CABEZAS, x.cabeza), ...[...de(RASGOS, x.rasgo), ...de(LENTE, x.lentes)].map(p => ({ ...p, fino: true })), // más delgado que el borde: lo taparía
      ...(soloCabeza ? [] : de(ROPAS, x.ropa))];
  }
  // El volumen con signo dice si los anillos van al derecho o al revés: así cada pieza queda con la cara hacia afuera sin tener que pensarlo.
  function alReves(r) {
    const n = r[0].length, c = r.flat().reduce((s, p) => s.map((v, k) => v + p[k]), [0, 0, 0]).map(v => v / (n * r.length));
    let v = 0;
    const tri = (A, B, C) => { const [a, b, d] = [A, B, C].map(p => p.map((q, k) => q - c[k])); v += a[0] * (b[1] * d[2] - b[2] * d[1]) - a[1] * (b[0] * d[2] - b[2] * d[0]) + a[2] * (b[0] * d[1] - b[1] * d[0]); };
    for (let j = 0; j < r.length - 1; j++) for (let i = 0; i < n; i++) { const q = (i + 1) % n; tri(r[j][i], r[j][q], r[j + 1][q]); tri(r[j][i], r[j + 1][q], r[j + 1][i]); }
    return v < 0;
  }
  return { piezas, alReves };
});
