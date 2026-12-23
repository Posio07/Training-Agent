/* Cumbre (DEC-059). La montaña en 3D: WebGL directo, sin librerías.
 *
 * Un solo lienzo que se muda de pantalla en pantalla (ver `lugares.js`) y que solo se redibuja cuando la cámara se mueve: quieto no gasta batería.
 * Cada día del plan es otra montaña, y el mismo mundo tiene el campamento (Dieta y Perfil) y la cresta de fuerza (Progreso).
 * Si el teléfono no tiene 3D, o lo haría sin su chip gráfico, `vivo()` dice que no y queda el dibujo plano de `montana.js`.
 * Es solo dibujo: no lee ni cambia el plan, las reglas ni los registros. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./companero.js'), require('./montana.js'));
  else root.CUMBRE_MUNDO = factory(root.CUMBRE_COMPANERO, root.CUMBRE_MONTANA);
})(typeof self !== 'undefined' ? self : this, function (COMP, MONTE) {
  'use strict';
  const { mix } = COMP,
    { azar } = MONTE,
    TAU = Math.PI * 2;

  let cv = null;
  let cal = 2;
  let gl = null,
    pr,
    pl,
    U = {},
    UL = {},
    vao,
    vaoL,
    bufL,
    muerto = false,
    perdido = false;
  const VS = `#version 300 es
 in vec3 p;in vec3 c;in float s;uniform mat4 m;uniform vec3 ojo;out vec3 w;flat out vec3 k;out float a;out float z;
 void main(){w=p;k=c;a=s;z=distance(p,ojo);gl_Position=m*vec4(p,1.);}`;
  const FS = `#version 300 es
 precision highp float;in vec3 w;flat in vec3 k;in float a;in float z;uniform vec3 sol,luz,som,neb,ojo,fue;uniform float nb,ff;out vec4 o;
 void main(){if(a<0.){o=vec4(mix(k,neb,.0),1.);return;}vec3 n=normalize(cross(dFdx(w),dFdy(w)));if(dot(n,ojo-w)<0.)n=-n;
  float d=dot(n,sol),l=smoothstep(-.1,1.,d);l=mix(l,floor(l*4.+.5)/4.,.55);
  float sh=clamp(a,0.,1.);vec3 b=k*mix(som,luz,l*sh);b+=k*.06*max(0.,n.z);
  vec3 q=fue-w;float dd=dot(q,q);b+=k*vec3(1.,.52,.2)*ff*max(.25,dot(n,normalize(q)))/(1.+34.*dd);
  float f=1.-exp(-pow(z*nb,1.7));f=max(f,.34*(1.-smoothstep(-.05,.32,w.z))*smoothstep(.9,3.6,z));
  o=vec4(mix(b,neb,clamp(f,0.,.94)),1.);}`;
  const VL = `#version 300 es
 in vec3 p;in vec4 c;out vec4 k;void main(){k=c;gl_Position=vec4(p,1.);}`,
    FL = `#version 300 es
 precision mediump float;in vec4 k;out vec4 o;void main(){o=vec4(k.rgb*k.a,k.a);}`;
  const prog = (a, b) => {
    const q = gl.createProgram();
    [
      [gl.VERTEX_SHADER, a],
      [gl.FRAGMENT_SHADER, b],
    ].forEach(([t, s]) => {
      const h = gl.createShader(t);
      gl.shaderSource(h, s);
      gl.compileShader(h);
      if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(h));
      gl.attachShader(q, h);
    });
    gl.linkProgram(q);
    if (!gl.getProgramParameter(q, gl.LINK_STATUS)) throw Error('link');
    return q;
  };
  function prende() {
    if (typeof document === 'undefined') return false;
    try {
      if (!cv) lienzo();
      gl = cv.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'low-power', failIfMajorPerformanceCaveat: true });
      if (!gl) return false;
      // Dibujado por el procesador y no por el chip gráfico: iría a tirones. Mejor el dibujo plano.
      const info = gl.getExtension('WEBGL_debug_renderer_info');
      if (info && /swiftshader|llvmpipe|software/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL))) {
        gl = null;
        return false;
      }
      pr = prog(VS, FS);
      pl = prog(VL, FL);
      ['m', 'ojo', 'sol', 'luz', 'som', 'neb', 'nb', 'fue', 'ff'].forEach((n) => (U[n] = gl.getUniformLocation(pr, n)));
      bufL = gl.createBuffer();
      vaoL = gl.createVertexArray();
      gl.bindVertexArray(vaoL);
      gl.bindBuffer(gl.ARRAY_BUFFER, bufL);
      [
        ['p', 3, 0],
        ['c', 4, 12],
      ].forEach(([n, k, o]) => {
        const i = gl.getAttribLocation(pl, n);
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, k, gl.FLOAT, false, 28, o);
      });
      gl.bindVertexArray(null);
      return true;
    } catch (e) {
      gl = null;
      return false;
    }
  }
  const vivo = () => !muerto && !perdido && (gl || prende() || ((muerto = true), false));
  function lienzo() {
    cv = document.createElement('canvas');
    cv.className = 'm3';
    cv.setAttribute('aria-hidden', 'true');
    cv.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      gl = null;
      L = null;
      perdido = true;
      ult.clear();
      CP = CR = null;
      cv.remove();
      yo.cambio();
    });
    cv.addEventListener('webglcontextrestored', () => {
      perdido = false;
      yo.cambio();
    });
  }

  /* --- Relieve --- */
  const ss = (a, b, x) => {
      const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
      return t * t * (3 - 2 * t);
    },
    rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const AGUA = -0.035,
    COC = [-1.12, -3.1, 0.03],
    CAR = [-1.47, -2.35, 0.03],
    CRE = [2.75, -2.3, 0.03];
  function relieve(sem) {
    const r = azar(sem * 4241 + 91),
      q = new Float32Array(4096);
    for (let i = 0; i < 4096; i++) q[i] = r();
    const no = (x, y) => {
      const a = Math.floor(x),
        b = Math.floor(y),
        u = x - a,
        v = y - b,
        U = u * u * (3 - 2 * u),
        W = v * v * (3 - 2 * v),
        h = (i, j) => q[(i & 63) + ((j & 63) << 6)];
      return mix(mix(h(a, b), h(a + 1, b), U), mix(h(a, b + 1), h(a + 1, b + 1), U), W);
    };
    const fi = (x, y) => 1 - Math.abs(2 * no(x, y) - 1);
    const f = (x, y) => {
      const d = Math.hypot(x, y),
        an = Math.abs(Math.atan2(x, -y)),
        fr = mix(0.5, 1, ss(0.45, 1.25, an)),
        wx = x + 0.3 * (no(x * 1.3 + 20, y * 1.3) - 0.5),
        wy = y + 0.3 * (no(x * 1.3, y * 1.3 + 20) - 0.5),
        p = Math.max(0, 1 - d / 1.75);
      let h = 1.32 * Math.pow(p, 1.6);
      const e = fi(wx * 2.1 + 31, wy * 2.1 + 31) * 0.6 + fi(wx * 4.6 + 11, wy * 4.6 + 11) * 0.27 + fi(wx * 9.5 + 7, wy * 9.5 + 7) * 0.13;
      h += (e - 0.56) * 0.62 * fr * Math.pow(p, 0.75) * (1 - p * 0.72);
      const va = 1 - ss(0, 0.32, p);
      h += va * (no(x * 0.9 + 5, y * 0.9 + 5) - 0.45) * 0.2 + ss(3, 7.5, d) * (0.05 + 0.55 * fi(x * 0.36 + 3, y * 0.36 + 9) * fi(x * 0.8 + 13, y * 0.8 + 2));
      for (const [q, r] of [
        [COC, 0.62],
        [CAR, 0.55],
        [CRE, 0.95],
      ]) {
        const w = 1 - ss(r, r * 1.7, Math.hypot(x - q[0], y - q[1]));
        if (w > 0) h = mix(h, q[2], w);
      }
      return Math.max(h, AGUA);
    };
    let c = [0, 0, -1];
    for (let i = -8; i <= 8; i++)
      for (let j = -8; j <= 8; j++) {
        const z = f(i * 0.012, j * 0.012);
        if (z > c[2]) c = [i * 0.012, j * 0.012, z];
      }
    const G = 190,
      E = 2.7,
      hg = new Float32Array((G + 1) ** 2);
    for (let j = 0; j <= G; j++) for (let i = 0; i <= G; i++) hg[j * (G + 1) + i] = f((i / G) * 2 * E - E, (j / G) * 2 * E - E);
    const g = (x, y) => {
      const a = ((x + E) / (2 * E)) * G,
        b = ((y + E) / (2 * E)) * G;
      if (a < 0 || b < 0 || a >= G || b >= G) return f(x, y);
      const i = a | 0,
        j = b | 0,
        u = a - i,
        v = b - j,
        o = j * (G + 1) + i;
      return mix(mix(hg[o], hg[o + 1], u), mix(hg[o + G + 1], hg[o + G + 2], u), v);
    };
    return { f, g, no, c, E };
  }
  /* Camino: un tramo en zigzag por ejercicio, siempre por la cara que se ve */
  function senda(R, tramos) {
    const N = tramos.reduce((a, b) => a + b, 0),
      ini = [];
    let c = 0;
    tramos.forEach((n) => {
      ini.push(c);
      c += n;
    });
    const en = (t) => {
      const k = t * N;
      let j = tramos.length - 1;
      while (j && k < ini[j]) j--;
      const u = Math.min(1, (k - ini[j]) / tramos[j]),
        q = u < 0.5 ? 2 * u * u * 0.35 + u * 0.65 : 1 - (2 * (1 - u) * (1 - u) * 0.35 + (1 - u) * 0.65),
        l = (j % 2 ? -1 : 1) * (2 * q - 1),
        d = 1.3 * Math.pow(1 - t, 0.9),
        x = mix(R.c[0], l * Math.min(0.46, 0.42 * d + 0.02), Math.min(1, (1 - t) * 9)),
        y = mix(R.c[1], -d, Math.min(1, (1 - t) * 9));
      return [x, y, R.f(x, y) + 0.012];
    };
    const fino = [],
      M = Math.max(160, N * 9);
    for (let i = 0; i <= M; i++) fino.push(en(i / M));
    fino[M] = [R.c[0], R.c[1], R.c[2] + 0.012];
    let s = 0;
    return { N, en, fino, M, camp: tramos.map((n) => (s += n)), tramos };
  }

  const TIERRA = [
    { bajo: '#3f8f7a', medio: '#2f7a70', alto: '#54808a', nieve: '#fbf6ee', lin: 0.8, bos: 0.46, pino: '#14514c', np: 420, nub: 4 },
    { bajo: '#4d8a7d', medio: '#4c7480', alto: '#6a8793', nieve: '#fbf6ee', lin: 0.7, bos: 0.24, pino: '#174f4d', np: 240, nub: 6 },
    { bajo: '#4a8787', medio: '#457389', alto: '#6d8ba0', nieve: '#fbf6ee', lin: 0.6, bos: 0.26, pino: '#194f55', np: 240, nub: 22 },
    { bajo: '#9fc0c6', medio: '#5b86a0', alto: '#86a9bd', nieve: '#fbf6ee', lin: 0.36, bos: 0.3, pino: '#2c6470', np: 260, nub: 8 },
  ];
  const cg = () => gl,
    LUZ = {
      alba: { sol: [-0.75, -0.35, 0.42], luz: [1.16, 1.0, 0.92], som: [0.52, 0.44, 0.6], neb: '#ffb59c' },
      dia: { sol: [-0.52, -0.55, 0.72], luz: [1.1, 1.06, 0.98], som: [0.5, 0.56, 0.66], neb: '#f6d5ab' },
      tarde: { sol: [-0.72, -0.42, 0.36], luz: [1.22, 1.0, 0.8], som: [0.54, 0.42, 0.52], neb: '#ff9d63' },
      noche: { sol: [-0.5, -0.5, 0.7], luz: [0.62, 0.74, 1.0], som: [0.2, 0.26, 0.44], neb: '#38456c' },
    };
  const nor = (v) => {
    const l = Math.hypot(...v);
    return v.map((x) => x / l);
  };

  /* --- Piezas con contorno: cada cuerpo lleva una copia inflada en tinta, y se dibuja solo su cara de atrás --- */
  function taller() {
    const V = [],
      I = [],
      J = [],
      TI = rgb('#0b2a33');
    const cuerpo = (vs, fs, col, w = 0.004) => {
      const nr = vs.map(() => [0, 0, 0]);
      fs.forEach((f) => {
        const [a, b, c] = [vs[f[0]], vs[f[1]], vs[f[2]]],
          n = nor(cruz(res(b, a), res(c, a)));
        f.forEach((i) => (nr[i] = nr[i].map((v, k) => v + n[k])));
        const k = typeof col === 'function' ? col(f) : col,
          o = V.length / 7;
        f.forEach((i) => V.push(...vs[i], ...k, 1));
        for (let i = 1; i < f.length - 1; i++) I.push(o, o + i, o + i + 1);
      });
      if (w) {
        const o = V.length / 7;
        vs.forEach((p, i) => {
          const n = nor(nr[i]);
          V.push(p[0] + n[0] * w, p[1] + n[1] * w, p[2] + n[2] * w, ...TI, -1);
        });
        fs.forEach((f) => {
          for (let i = 1; i < f.length - 1; i++) J.push(o + f[0], o + f[i], o + f[i + 1]);
        });
      }
    };
    /* torneado alrededor de un eje: perfil de [alto, radio] */
    const torno = (p, eje, perf, n, col, w, gi = 0) => {
      const e = nor(eje),
        a = nor(cruz(Math.abs(e[2]) > 0.9 ? [0, 1, 0] : [0, 0, 1], e)),
        b = cruz(e, a),
        vs = [],
        fs = [];
      perf.forEach(([z, r]) => {
        for (let i = 0; i < n; i++) {
          const t = gi + (i / n) * TAU,
            x = Math.cos(t) * r,
            y = Math.sin(t) * r;
          vs.push(p.map((v, k) => v + e[k] * z + a[k] * x + b[k] * y));
        }
      });
      for (let j = 0; j < perf.length - 1; j++)
        for (let i = 0; i < n; i++) {
          const q = (i + 1) % n;
          fs.push([j * n + i, j * n + q, (j + 1) * n + q, (j + 1) * n + i]);
        }
      fs.push(
        Array.from({ length: n }, (_, i) => n - 1 - i),
        Array.from({ length: n }, (_, i) => (perf.length - 1) * n + i),
      );
      cuerpo(vs, fs, col, w);
    };
    const cajon = (p, d, col, w, g = 0) => {
      const c = Math.cos(g),
        s = Math.sin(g),
        vs = [];
      for (const z of [0, 1])
        for (const [x, y] of [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ]) {
          const u = (x * d[0]) / 2,
            v = (y * d[1]) / 2;
          vs.push([p[0] + u * c - v * s, p[1] + u * s + v * c, p[2] + z * d[2]]);
        }
      cuerpo(
        vs,
        [
          [3, 2, 1, 0],
          [4, 5, 6, 7],
          [0, 1, 5, 4],
          [1, 2, 6, 5],
          [2, 3, 7, 6],
          [3, 0, 4, 7],
        ],
        col,
        w,
      );
    };
    return { V, I, J, cuerpo, torno, cajon };
  }
  const sube = (t, b) => {
    const g = cg(),
      a = b || { va: g.createVertexArray(), b1: g.createBuffer(), b2: g.createBuffer() };
    g.bindVertexArray(a.va);
    g.bindBuffer(g.ARRAY_BUFFER, a.b1);
    g.bufferData(g.ARRAY_BUFFER, new Float32Array(t.V), g.STATIC_DRAW);
    g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, a.b2);
    g.bufferData(g.ELEMENT_ARRAY_BUFFER, new Uint32Array(t.I.concat(t.J)), g.STATIC_DRAW);
    if (!b)
      [
        ['p', 3, 0],
        ['c', 3, 12],
        ['s', 1, 24],
      ].forEach(([n, k, o]) => {
        const i = g.getAttribLocation(pr, n);
        if (i < 0) return;
        g.enableVertexAttribArray(i);
        g.vertexAttribPointer(i, k, g.FLOAT, false, 28, o);
      });
    g.bindVertexArray(null);
    a.s = [0, t.I.length];
    a.t = [t.I.length, t.J.length];
    return a;
  };
  const dibuja = (a) => {
    if (!a) return;
    gl.bindVertexArray(a.va);
    gl.drawElements(gl.TRIANGLES, a.s[1], gl.UNSIGNED_INT, 0);
    if (a.t[1]) {
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.FRONT);
      gl.drawElements(gl.TRIANGLES, a.t[1], gl.UNSIGNED_INT, a.t[0] * 4);
      gl.disable(gl.CULL_FACE);
    }
  };
  /* Campamento base. Cocina: mesa con tres frascos que se llenan con la parte de las calorías que aporta cada macro. Al lado, la carpa y el equipo. */
  let CP = null,
    CPk = '';
  function campamento(f) {
    const k = f.join();
    if (CP && CPk === k) return CP;
    const t = taller(),
      H = rgb,
      mad = H('#b98a5e'),
      osc = H('#8a6243'),
      cre = H('#fff3e0'),
      me = H('#a9c4c8'),
      az = H('#2f8292'),
      nar = H('#ff8a4c'),
      pie = H('#7f9aa3'),
      A = COC,
      z = A[2] - 0.004;
    t.cajon([A[0] + 0.02, A[1] + 0.155, z + 0.075], [0.13, 0.4, 0.016], mad, 0.004);
    [
      [-0.045, -0.17],
      [0.045, -0.17],
      [-0.045, 0.17],
      [0.045, 0.17],
    ].forEach(([x, y]) =>
      t.torno(
        [A[0] + 0.02 + x, A[1] + 0.155 + y, z],
        [0, 0, 1],
        [
          [0, 0.01],
          [0.076, 0.01],
        ],
        6,
        osc,
        0.0035,
      ),
    );
    [
      ['#ff8a4c', 0.27],
      ['#ffd08a', 0.155],
      ['#8fd3c4', 0.04],
    ].forEach(([co, y], i) => {
      const p = [A[0] + 0.02, A[1] + y, z + 0.092],
        h = 0.135,
        r = 0.043,
        q = Math.max(0.06, Math.min(0.97, f[i])),
        vi = H('#dfeeea');
      t.torno(
        p,
        [0, 0, 1],
        [
          [0, r * 0.9],
          [0.006, r],
          [h * q, r],
        ],
        12,
        H(co),
        0.0045,
      );
      t.torno(
        [p[0], p[1], p[2] + h * q],
        [0, 0, 1],
        [
          [0, r],
          [h * (1 - q) + 0.001, r],
          [h * (1 - q) + 0.012, r * 0.78],
        ],
        12,
        vi,
        0.0045,
      );
      t.torno(
        [p[0], p[1], p[2] + h + 0.011],
        [0, 0, 1],
        [
          [0, r * 0.86],
          [0.017, r * 0.86],
          [0.02, r * 0.7],
        ],
        12,
        mad,
        0.0045,
      );
    });
    const F = [A[0] + 0.17, A[1] - 0.075, z];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      t.torno(
        [F[0] + Math.cos(a) * 0.062, F[1] + Math.sin(a) * 0.062, F[2]],
        [0, 0, 1],
        [
          [0, 0.017],
          [0.012, 0.018],
          [0.022, 0.009],
        ],
        6,
        i % 2 ? pie : H('#97aeb4'),
        0.003,
        a,
      );
    }
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU + 0.4;
      t.torno(
        [F[0] + Math.cos(a) * 0.05, F[1] + Math.sin(a) * 0.05, F[2] + 0.012],
        [-Math.cos(a), -Math.sin(a), 0.35],
        [
          [0, 0.01],
          [0.09, 0.01],
        ],
        6,
        osc,
        0.003,
      );
    }
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU + 0.5,
        b = [F[0] + Math.cos(a) * 0.105, F[1] + Math.sin(a) * 0.105, F[2]],
        c = [F[0], F[1], F[2] + 0.235];
      t.torno(
        b,
        res(c, b),
        [
          [0, 0.0055],
          [Math.hypot(...res(c, b)) + 0.015, 0.0055],
        ],
        5,
        osc,
        0.003,
      );
    }
    t.torno(
      [F[0], F[1], F[2] + 0.15],
      [0, 0, 1],
      [
        [0, 0.0025],
        [0.085, 0.0025],
      ],
      4,
      H('#0b2a33'),
      0,
    );
    t.torno(
      [F[0], F[1], F[2] + 0.085],
      [0, 0, 1],
      [
        [0, 0.034],
        [0.008, 0.044],
        [0.048, 0.047],
        [0.055, 0.05],
        [0.06, 0.05],
      ],
      12,
      az,
      0.004,
    );
    t.torno(
      [F[0], F[1], F[2] + 0.146],
      [0, 0, 1],
      [
        [0, 0.047],
        [0.012, 0.028],
        [0.017, 0.008],
      ],
      12,
      nar,
      0.004,
    );
    /* carpa */
    {
      const B = CAR,
        w = 0.17,
        h = 0.235,
        l = 0.17,
        x = B[0] - 0.13,
        y = B[1] + 0.1,
        vs = [
          [x - w, y - l, z],
          [x + w, y - l, z],
          [x, y - l, z + h],
          [x - w, y + l, z],
          [x + w, y + l, z],
          [x, y + l, z + h],
        ];
      t.cuerpo(
        vs,
        [
          [0, 1, 2],
          [4, 3, 5],
          [1, 4, 5, 2],
          [3, 0, 2, 5],
          [3, 4, 1, 0],
        ],
        (f) => (f.length === 3 ? H('#ff9f68') : nar),
        0.005,
      );
      const d = 0.004;
      t.cuerpo(
        [
          [x - 0.055, y - l - d, z],
          [x + 0.055, y - l - d, z],
          [x, y - l - d, z + h * 0.72],
          [x - 0.055, y - l - d * 0.2, z],
          [x + 0.055, y - l - d * 0.2, z],
          [x, y - l - d * 0.2, z + h * 0.72],
        ],
        [
          [0, 1, 2],
          [4, 3, 5],
          [1, 4, 5, 2],
          [3, 0, 2, 5],
        ],
        H('#0f3a45'),
        0,
      );
      t.cuerpo(
        [
          [x - 0.055, y - l - 0.006, z],
          [x - 0.095, y - l - 0.012, z],
          [x, y - l - 0.006, z + h * 0.74],
          [x - 0.055, y - l - 0.002, z],
          [x - 0.095, y - l - 0.006, z],
          [x, y - l - 0.002, z + h * 0.74],
        ],
        [
          [1, 0, 2],
          [3, 4, 5],
          [0, 3, 5, 2],
          [4, 1, 2, 5],
        ],
        cre,
        0.0025,
      );
      t.torno(
        [x, y - l - 0.02, z + h - 0.012],
        [0, 1, 0],
        [
          [0, 0.006],
          [l * 2 + 0.04, 0.006],
        ],
        6,
        osc,
        0.003,
      );
      /* mochila, pesa rusa, mancuerna, piedras */
      const m = [B[0] + 0.115, B[1] - 0.09];
      t.cajon([m[0], m[1], z], [0.095, 0.068, 0.115], nar, 0.0045, -0.25);
      t.cajon([m[0] - 0.012, m[1] - 0.044, z + 0.012], [0.066, 0.028, 0.05], az, 0.004, -0.25);
      t.cajon([m[0], m[1] - 0.002, z + 0.115], [0.09, 0.07, 0.022], H('#ff9f68'), 0.0045, -0.25);
      t.torno(
        [m[0] - 0.052, m[1] + 0.012, z + 0.158],
        [1, -0.25, 0],
        [
          [0, 0.02],
          [0.108, 0.02],
        ],
        10,
        cre,
        0.0045,
      );
      const p = [B[0] + 0.03, B[1] - 0.185];
      t.torno(
        [p[0], p[1], z + 0.022],
        [1, 0.3, 0],
        [
          [-0.055, 0.007],
          [0.055, 0.007],
        ],
        6,
        me,
        0.003,
      );
      [-0.04, 0.026].forEach((q) =>
        t.torno(
          [p[0] + q * 0.96, p[1] + q * 0.29, z + 0.022],
          [1, 0.3, 0],
          [
            [0, 0.024],
            [0.014, 0.024],
          ],
          10,
          az,
          0.0035,
        ),
      );
      [
        [-0.36, -0.12, 0.022],
        [0.33, 0.05, 0.028],
        [0.27, -0.02, 0.016],
      ].forEach(([a, b, r], i) =>
        t.torno(
          [B[0] + a, B[1] + b, z],
          [0, 0, 1],
          [
            [0, r],
            [r * 0.7, r * 0.9],
            [r * 1.2, r * 0.4],
          ],
          6,
          i % 2 ? pie : H('#97aeb4'),
          0.0035,
          i,
        ),
      );
    }
    CP = sube(t, CP && CP.gl === gl ? CP : null);
    CP.gl = gl;
    CPk = k;
    return CP;
  }
  /* Cresta de Progreso: el relieve es la gráfica. v = pesos por sesión, t = cuánto creció (0 a 1) */
  let CR = null;
  function cresta(v, t, te) {
    const a = Math.min(...v),
      b = Math.max(...v),
      R0 = b - a || 1,
      n = v.length,
      T = TIERRA[te],
      LA = 0.6,
      Z = CRE[2] - 0.02,
      yy = (i) => CRE[1] + LA - (n < 2 ? 0.6 : i / (n - 1)) * LA * 1.72,
      al = (x) => (0.14 + (b === a ? 0.14 : ((x - a) / R0) * 0.36)) * t + 0.02,
      k = taller(),
      r = azar(n * 31 + Math.round(a * 7)),
      pt = [
        [CRE[1] + LA + 0.62, al(v[0]) * 0.82],
        [CRE[1] + LA + 0.25, al(v[0]) * 0.95],
      ];
    v.forEach((q, i) => {
      if (i && v[i] !== v[i - 1]) pt.push([mix(yy(i - 1), yy(i), 0.45), al(v[i - 1]) - 0.008]);
      pt.push([yy(i), al(q) + (i % 2 ? -0.006 : 0)]);
    });
    const uy = yy(n - 1);
    pt.push([uy - 0.11, al(v[n - 1]) - 0.015], [uy - 0.34, al(v[n - 1]) * 0.62], [uy - 0.8, al(v[n - 1]) * 0.3]);
    const F = [];
    pt.forEach((p, i) => {
      F.push(p);
      if (i < pt.length - 1) {
        const q = pt[i + 1],
          m = Math.max(1, Math.round(Math.abs(p[0] - q[0]) / 0.075));
        for (let j = 1; j < m; j++) F.push([mix(p[0], q[0], j / m), mix(p[1], q[1], j / m)]);
      }
    });
    const cb = rgb(T.bajo),
      cm = rgb(T.medio),
      ca = rgb(T.alto),
      cn = rgb(T.nieve),
      FI = [
        [-0.34, 0],
        [-0.24, 0.3],
        [-0.13, 0.62],
        [-0.045, 0.9],
        [0, 1],
        [0.12, 0.6],
        [0.3, 0],
      ],
      co = [cb, cm, ca, cn, cn, cm],
      m = FI.length,
      o = k.V.length / 7;
    F.forEach(([y, h], i) =>
      FI.forEach(([x, q], j) => {
        const w = j > 0 && j < 4 ? 1 : 0,
          dx = w * (r() - 0.5) * 0.05,
          dz = w * (r() - 0.5) * 0.045 * t,
          c = (j >= 3 && te !== 0) || j >= 3 ? cn : co[Math.min(j, 5)],
          s = 0.94 + r() * 0.1;
        k.V.push(CRE[0] + x + dx, y + (j === 4 ? 0 : (r() - 0.5) * 0.03), Z + Math.max(0, h * q + dz), c[0] * s, c[1] * s, c[2] * s, 1);
      }),
    );
    for (let i = 0; i < F.length - 1; i++)
      for (let j = 0; j < m - 1; j++) {
        const p = o + i * m + j,
          q = p + m;
        if ((i + j) % 2) k.I.push(p, q, p + 1, q, q + 1, p + 1);
        else k.I.push(p, q, q + 1, p, q + 1, p + 1);
      }
    const P = v.map((q, i) => [CRE[0], yy(i), Z + al(q) + (i % 2 ? -0.006 : 0)]);
    P.forEach((p, i) => {
      if (i && v[i] > v[i - 1] && i < n - 1 && t > 0.6) {
        k.torno(
          p,
          [0, 0, 1],
          [
            [-0.02, 0.0045],
            [0.115, 0.0045],
          ],
          5,
          rgb('#fff3e0'),
          0.0035,
        );
        const x = p[0],
          y = p[1],
          z = p[2];
        k.cuerpo(
          [
            [x - 0.003, y, z + 0.113],
            [x - 0.003, y - 0.065, z + 0.09],
            [x - 0.003, y, z + 0.066],
            [x + 0.003, y, z + 0.113],
            [x + 0.003, y - 0.065, z + 0.09],
            [x + 0.003, y, z + 0.066],
          ],
          [
            [0, 2, 1],
            [3, 4, 5],
            [0, 1, 4, 3],
            [1, 2, 5, 4],
            [2, 0, 3, 5],
          ],
          rgb('#ff8a4c'),
          0.0035,
        );
      }
    });
    CR = sube(k, CR && CR.gl === gl ? CR : null);
    CR.gl = gl;
    CR.P = P;
    CR.linea = F.filter((p) => p[0] <= yy(0) + 0.001 && p[0] >= uy - 0.001).map((p) => [CRE[0] - 0.012, p[0], Z + p[1] + 0.008]);
    return CR;
  }

  /* --- Mallas --- */
  function malla(dia, sem, hr, tramos, semVis) {
    const R = relieve(dia * 13 + Math.floor((sem - 1) / 2) * 5 + 2),
      T = TIERRA[Math.floor((Math.max(1, sem) - 1) / 2) % 4],
      Q = senda(R, tramos),
      so = nor(LUZ[hr].sol),
      r = azar(dia * 77 + sem * 3 + 9);
    const V = [],
      I = [];
    const N = 118,
      g = (u) => 1.95 * u + 6.8 * u ** 5,
      X = new Float32Array((N + 1) ** 2),
      Y = X.slice(),
      Z = X.slice();
    for (let j = 0; j <= N; j++)
      for (let i = 0; i <= N; i++) {
        const o = j * (N + 1) + i,
          q = 0.62 / N,
          u = (i / N) * 2 - 1 + (r() - 0.5) * q * 1.6,
          v = (j / N) * 2 - 1 + (r() - 0.5) * q * 1.6;
        X[o] = g(u);
        Y[o] = g(v);
        Z[o] = R.f(X[o], Y[o]);
      }
    const cb = rgb(T.bajo),
      cm = rgb(T.medio),
      ca = rgb(T.alto),
      cn = rgb(T.nieve),
      ag = rgb(hr === 'noche' ? '#6f86b5' : '#bfe3e0'),
      are = rgb('#e2c79a');
    for (let o = 0; o < X.length; o++) {
      const x = X[o],
        y = Y[o],
        z = Z[o],
        ce = Math.max(Math.abs(x), Math.abs(y)) < R.E - 0.75,
        e = 0.03,
        pend = ce ? Math.hypot(R.g(x - e, y) - R.g(x + e, y), R.g(x, y - e) - R.g(x, y + e)) / (2 * e) : 0,
        rn = R.no(x * 7 + 3, y * 7 + 3);
      let sh = 1;
      if (ce && z > AGUA + 0.001)
        for (let k = 1; k <= 16; k++) {
          const t = 0.03 * k * (1 + k * 0.12),
            q = z + 0.006 + so[2] * t - R.g(x + so[0] * t, y + so[1] * t);
          if (q < 0) {
            sh = 0.12;
            break;
          }
          sh = Math.min(sh, 0.35 + q * 22);
        }
      const hondo = ce ? Math.max(0, (R.g(x + 0.09, y) + R.g(x - 0.09, y) + R.g(x, y + 0.09) + R.g(x, y - 0.09)) / 4 - z) : 0;
      sh *= 1 - Math.min(0.45, hondo * 9);
      let c;
      const lejos = Math.hypot(x, y) > 2.6;
      if (z <= AGUA + 0.0005) c = ag;
      else if (z < AGUA + 0.012) c = are;
      else {
        c = cb.map((v, i) => mix(v, cm[i], ss(0.08, 0.4, z + rn * 0.12)));
        c = c.map((v, i) => mix(v, ca[i], ss(0.48, 0.92, z + rn * 0.18)));
        const lin = (lejos ? T.lin - 0.2 : T.lin * 1.3) + (rn - 0.5) * 0.2 + Math.max(0, pend - 1.3) * 0.2;
        const ni = z > lin;
        if (ni) c = cn;
        c = c.map((v) => v * (ni ? 0.86 + rn * 0.1 : 0.9 + rn * 0.2));
      }
      V.push(x, y, z, c[0], c[1], c[2], sh);
    }
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        const a = j * (N + 1) + i,
          b = a + 1,
          c = a + N + 1,
          d = c + 1;
        if ((i + j) % 2) I.push(a, b, c, b, d, c);
        else I.push(a, b, d, a, d, c);
      }
    const tri = (a, b, c, k, s = 1) => {
      const n = V.length / 7;
      [a, b, c].forEach((p) => V.push(p[0], p[1], p[2], k[0], k[1], k[2], s));
      I.push(n, n + 1, n + 2);
    };
    const cono = (x, y, z, ra, h, k, l = 5, gi = 0, s = 1) => {
      for (let i = 0; i < l; i++) {
        const a = gi + (i / l) * TAU,
          b = gi + ((i + 1) / l) * TAU;
        tri([x + Math.cos(a) * ra, y + Math.sin(a) * ra, z], [x + Math.cos(b) * ra, y + Math.sin(b) * ra, z], [x, y, z + h], k, s);
      }
    };
    const palo = (x, y, z, w, h, k) => {
      for (const [a, b] of [
        [1, 0],
        [0, 1],
      ])
        (tri([x - w * a, y - w * b, z], [x + w * a, y + w * b, z], [x + w * a, y + w * b, z + h], k),
          tri([x - w * a, y - w * b, z], [x + w * a, y + w * b, z + h], [x - w * a, y - w * b, z + h], k));
    };
    const pi = rgb(T.pino),
      pi2 = pi.map((v) => v * 1.22),
      pn = rgb('#eef3f1');
    let n = 0,
      vu = 0;
    while (n < T.np && vu++ < T.np * 9) {
      const a = r() * TAU,
        d = mix(0.75, 4.2, Math.pow(r(), 0.8)),
        x = Math.cos(a) * d,
        y = Math.sin(a) * d,
        z = R.f(x, y);
      if (z < AGUA + 0.02 || z > T.bos * (0.7 + 0.5 * r()) || R.no(x * 2.2 + 8, y * 2.2) < 0.42) continue;
      if (Math.hypot(x - COC[0], y - COC[1]) < 0.75 || Math.hypot(x - CAR[0], y - CAR[1]) < 0.6 || (Math.abs(y - CRE[1]) < 0.8 && x > 1.2 && x < 3.4)) continue;
      if (Q.fino.some((p, i) => i % 3 === 0 && Math.hypot(p[0] - x, p[1] - y) < 0.07)) continue;
      const k = mix(0.8, 1.35, r()) * 0.052,
        nv = T.lin < 0.5 && r() < 0.75;
      cono(x, y, z - 0.006, k * 0.62, k * 1.15, pi, 5, a);
      cono(x, y, z + k * 0.62, k * 0.46, k * 1.05, nv ? pn : pi2, 5, a + 0.6);
      n++;
    }
    /* Carpas: una en la base y otra por campamento */
    const nar = rgb('#ff8a4c'),
      osc = rgb('#0b2a33'),
      carpa = (p, k) => {
        const x = p[0] + (p[0] > 0 ? 0.085 : -0.085),
          y = p[1] + 0.02,
          z = R.f(x, y) - 0.004,
          a = [x - k, y - k * 0.8, z],
          b = [x + k, y - k * 0.8, z],
          c = [x + k, y + k * 0.8, z],
          d = [x - k, y + k * 0.8, z],
          e = [x, y, z + k * 1.5];
        tri(a, b, e, nar);
        tri(b, c, e, nar);
        tri(c, d, e, nar);
        tri(d, a, e, nar);
        tri([x - k * 0.3, y - k * 0.84, z], [x + k * 0.3, y - k * 0.84, z], [x, y - k * 0.35, z + k * 0.95], osc);
      };
    Q.camp.slice(0, -1).forEach((c) => carpa(Q.en(c / Q.N), 0.034));
    /* Una cima con bandera por cada semana ganada, al fondo */
    const cimaV = [];
    const nC = Math.min(10, Math.max(0, semVis - 1));
    const base0 = I.length;
    const pico = (x, y, h, w, k, ba) => {
      const L = 9,
        an = [];
      for (let i = 0; i < L; i++) an.push(w * (0.8 + r() * 0.4));
      for (let i = 0; i < L; i++) {
        const a = (i / L) * TAU,
          b = ((i + 1) / L) * TAU,
          q = an[i],
          s = an[(i + 1) % L],
          u = 0.62 + (i % 2 ? 0.07 : -0.05),
          v = 0.62 + (((i + 1) % L) % 2 ? 0.07 : -0.05),
          A = [x + Math.cos(a) * q, y + Math.sin(a) * q, -0.1],
          B = [x + Math.cos(b) * s, y + Math.sin(b) * s, -0.1],
          C = [x + Math.cos(a) * q * (1 - u), y + Math.sin(a) * q * (1 - u), h * u],
          D = [x + Math.cos(b) * s * (1 - v), y + Math.sin(b) * s * (1 - v), h * v],
          E = [x, y, h];
        tri(A, B, D, k);
        tri(A, D, C, k);
        tri(C, D, E, cn);
      }
      if (ba) {
        palo(x, y, h - 0.02, 0.016, 0.24, osc);
        tri(
          [x, y, h + 0.22],
          [x + 0.2, y, h + 0.16],
          [x, y, h + 0.1],
          cn.map((v) => v * 1.1),
        );
      }
    };
    const tramo = (si) => {
      const i0 = I.length;
      for (let i = 0; i < nC; i++) {
        const a = (si > 0 ? 1 : -1) * (Math.PI / 2 + (si > 0 ? -1 : 1) * (((i + 0.5) / nC - 0.5) * 1.5)),
          d = 6.1 + (i % 2) * 0.7;
        pico(Math.cos(a) * d, Math.sin(a) * d, 0.47 + 0.05 * (i % 3) + r() * 0.06, 0.95, cm, 1);
      }
      return [i0, I.length - i0];
    };
    const fin0 = I.length,
      atras = tramo(1),
      frente = tramo(-1);
    /* Nubes: las de atrás siempre; las del frente solo cuando la cámara está en la montaña */
    const nubC = rgb(hr === 'noche' ? '#8fa0c8' : '#fffaf2').map((v) => v * 1.3),
      ico = [];
    {
      const f = (1 + Math.sqrt(5)) / 2,
        v = [
          [-1, f, 0],
          [1, f, 0],
          [-1, -f, 0],
          [1, -f, 0],
          [0, -1, f],
          [0, 1, f],
          [0, -1, -f],
          [0, 1, -f],
          [f, 0, -1],
          [f, 0, 1],
          [-f, 0, -1],
          [-f, 0, 1],
        ].map(nor),
        c = [
          [0, 11, 5],
          [0, 5, 1],
          [0, 1, 7],
          [0, 7, 10],
          [0, 10, 11],
          [1, 5, 9],
          [5, 11, 4],
          [11, 10, 2],
          [10, 7, 6],
          [7, 1, 8],
          [3, 9, 4],
          [3, 4, 2],
          [3, 2, 6],
          [3, 6, 8],
          [3, 8, 9],
          [4, 9, 5],
          [2, 4, 11],
          [6, 2, 10],
          [8, 6, 7],
          [9, 8, 1],
        ];
      c.forEach((t) => {
        const [a, b, d] = t.map((i) => v[i]),
          m = (p, q) => nor(p.map((x, i) => x + q[i])),
          e = m(a, b),
          g = m(b, d),
          h = m(d, a);
        ico.push([a, e, h], [e, b, g], [h, g, d], [e, g, h]);
      });
    }
    const nube3 = (x, y, z, k) => {
      const nb = 3 + Math.floor(r() * 2);
      for (let i = 0; i < nb; i++) {
        const w = k * (i === 1 ? 1 : 0.62 + r() * 0.2),
          cx = x + (i - (nb - 1) / 2) * k * 0.95,
          cy = y + (r() - 0.5) * k * 0.5;
        ico.forEach((t) => tri(...t.map((p) => [cx + p[0] * w, cy + p[1] * w * 0.8, z + Math.max(-0.18, p[2]) * w * 0.52]), nubC, 1));
      }
    };
    const nubes = (m, fr) => {
      const i0 = I.length;
      for (let i = 0; i < m; i++) {
        const a = fr ? -Math.PI / 2 + (r() - 0.5) * 2.5 : Math.PI / 2 + (r() - 0.5) * 3.1,
          d = mix(fr ? 2.2 : 2, fr ? 4.4 : 4.6, r()),
          z = mix(0.26, T.nub > 12 ? 0.4 : 0.5, r());
        nube3(Math.cos(a) * d, Math.sin(a) * d, z, mix(0.12, 0.26, r()));
      }
      return [i0, I.length - i0];
    };
    const nAt = nubes(Math.ceil(T.nub * 0.6), 0),
      nFr = nubes(Math.max(5, T.nub), 1);
    const va = gl.createVertexArray();
    gl.bindVertexArray(va);
    const b1 = gl.createBuffer(),
      b2 = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b1);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(V), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b2);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(I), gl.STATIC_DRAW);
    [
      ['p', 3, 0],
      ['c', 3, 12],
      ['s', 1, 24],
    ].forEach(([n, k, o]) => {
      const i = gl.getAttribLocation(pr, n);
      if (i < 0) return;
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, k, gl.FLOAT, false, 28, o);
    });
    gl.bindVertexArray(null);
    return { R, Q, va, b1, b2, base: [0, fin0], atras, frente, nAt, nFr, hr, tri: I.length / 3 };
  }
  const ult = new Map();
  const pide = (dia, sem, hr, tramos, sv) => {
    const k = [dia, sem, hr, tramos, sv].join('|');
    let m = ult.get(k);
    if (m) {
      ult.delete(k);
      ult.set(k, m);
      return m;
    }
    m = malla(dia, sem, hr, tramos, sv);
    ult.set(k, m);
    if (ult.size > 7) {
      const [a, v] = ult.entries().next().value;
      ult.delete(a);
      if (gl) {
        gl.deleteVertexArray(v.va);
        gl.deleteBuffer(v.b1);
        gl.deleteBuffer(v.b2);
      }
    }
    return m;
  };

  /* --- Cámara --- */
  const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    res = (a, b) => a.map((v, i) => v - b[i]);
  /* c: {ojo, mira, foco (px por unidad a distancia 1), ancla:[punto 3D, px, py]}. El ancla cae siempre en ese pixel: así el compañero nunca se mueve de su sitio. */
  function camara(c, W, H) {
    const f = nor(res(c.mira, c.ojo)),
      r = nor(cruz(f, [0, 0, 1])),
      u = cruz(r, f),
      n = 0.04,
      l = 26,
      A = (2 * c.foco) / W,
      B = (2 * c.foco) / H;
    let sx = 0,
      sy = 0;
    const ve = (p) => {
      const d = res(p, c.ojo);
      return [dot(d, r), dot(d, u), dot(d, f)];
    };
    if (c.sh) {
      sx = c.sh[0];
      sy = c.sh[1];
    } else if (c.ancla) {
      const [x, y, z] = ve(c.ancla[0]);
      sx = (c.ancla[1] / W) * 2 - 1 - (A * x) / z;
      sy = 1 - (c.ancla[2] / H) * 2 - (B * y) / z;
    }
    const q = (l + n) / (l - n),
      t = (-2 * l * n) / (l - n),
      o = c.ojo,
      fila = (v, e) => [v[0], v[1], v[2], -dot(v, o) + e],
      R0 = fila(r, 0),
      U0 = fila(u, 0),
      F0 = fila(f, 0),
      m = [];
    for (let i = 0; i < 4; i++) m.push(A * R0[i] + sx * F0[i], B * U0[i] + sy * F0[i], q * F0[i] + (i === 3 ? t : 0), F0[i]);
    return {
      m: new Float32Array(m),
      o,
      px: (p) => {
        const [x, y, z] = ve(p);
        return [(((A * x) / z + sx + 1) / 2) * W, ((1 - ((B * y) / z + sy)) / 2) * H, z, q + t / z];
      },
      W,
      H,
      foco: c.foco,
      cam: c,
      sh: [sx, sy],
    };
  }
  let L = null;
  function pinta() {
    if (!L || !gl) return;
    const { M, C, dpr, h, hr, todo } = L,
      W = C.W,
      H = C.H;
    {
      const q = Math.max(cv.width / W, cv.height / H),
        vw = Math.round(W * q),
        vh = Math.round(H * q);
      gl.viewport(Math.round((cv.width - vw) / 2), 0, vw, vh);
    }
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    const z = LUZ[hr];
    gl.useProgram(pr);
    gl.uniformMatrix4fv(U.m, false, C.m);
    gl.uniform3fv(U.ojo, C.o);
    gl.uniform3fv(U.sol, nor(z.sol));
    gl.uniform3fv(U.luz, z.luz);
    gl.uniform3fv(U.som, z.som);
    gl.uniform3fv(U.neb, rgb(z.neb));
    gl.uniform1f(U.nb, L.nb || 0.125);
    gl.uniform3f(U.fue, COC[0] + 0.17, COC[1] - 0.07, COC[2] + 0.07);
    gl.uniform1f(U.ff, hr === 'noche' ? 1.5 : hr === 'dia' ? 0.25 : 0.7);
    gl.bindVertexArray(M.va);
    const d = ([a, b]) => b && gl.drawElements(gl.TRIANGLES, b, gl.UNSIGNED_INT, a * 4);
    d(M.base);
    d(L.fuera ? M.frente : M.atras);
    d(M.nAt);
    if (todo) d(M.nFr);
    dibuja(L.camp);
    dibuja(L.cres);
    gl.bindVertexArray(null);
    for (const G of [L.senda && [M.Q.fino, (h / M.Q.N) * M.Q.M, L.fino], L.cres && L.cres.linea.length > 1 && [L.cres.linea, L.cres.linea.length - 1, 5]]) {
      if (!G) continue;
      const V = [],
        P2 = G[0].map((p) => C.px(p)),
        k = G[1],
        nx = (x) => (x / W) * 2 - 1,
        ny = (y) => 1 - (y / H) * 2,
        v = (x, y, z, c) => V.push(nx(x), ny(y), z, ...c),
        an = (q) => Math.max(G[2] || 4.6, Math.min(15, (0.034 * C.foco) / q[2]));
      const disco = (q, ra, c, b) => {
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * TAU,
            e = ((i + 1) / 8) * TAU;
          v(q[0], q[1], q[3] - b, c);
          v(q[0] + Math.cos(a) * ra, q[1] + Math.sin(a) * ra, q[3] - b, c);
          v(q[0] + Math.cos(e) * ra, q[1] + Math.sin(e) * ra, q[3] - b, c);
        }
      };
      const PT = [],
        fit = 0.0016,
        cre = [1, 0.973, 0.933, 1],
        na = [1, 0.541, 0.298, 1],
        ti = [0.043, 0.165, 0.2, 1];
      let ac = 0;
      for (let i = 1; i < P2.length; i++) {
        const a = P2[i - 1],
          b = P2[i];
        if (a[2] < 0.05 || b[2] < 0.05) continue;
        if (i > k) {
          ac += Math.hypot(b[0] - a[0], b[1] - a[1]);
          const w = an(b);
          if (ac > w * 2.1) {
            ac = 0;
            PT.push([b, w]);
          }
        }
      }
      const cinta = (e, c, bz) => {
        for (let i = 1; i <= Math.ceil(k) && i < P2.length; i++) {
          let a = P2[i - 1],
            b = P2[i];
          if (a[2] < 0.05 || b[2] < 0.05) continue;
          if (i > k) {
            const t = k - i + 1;
            b = b.map((x, j) => mix(a[j], x, t));
          }
          const dx = b[0] - a[0],
            dy = b[1] - a[1],
            l = Math.hypot(dx, dy) || 1,
            wa = (an(a) * e) / 2,
            wb = (an(b) * e) / 2,
            px = -dy / l,
            py = dx / l;
          v(a[0] + px * wa, a[1] + py * wa, a[3] - bz, c);
          v(a[0] - px * wa, a[1] - py * wa, a[3] - bz, c);
          v(b[0] + px * wb, b[1] + py * wb, b[3] - bz, c);
          v(b[0] + px * wb, b[1] + py * wb, b[3] - bz, c);
          v(a[0] - px * wa, a[1] - py * wa, a[3] - bz, c);
          v(b[0] - px * wb, b[1] - py * wb, b[3] - bz, c);
          disco(b, wb, c, bz);
        }
      };
      PT.forEach(([b, w]) => disco(b, w * 0.62, [0.043, 0.165, 0.2, 0.62], fit));
      PT.forEach(([b, w]) => disco(b, w * 0.4, cre, fit));
      if (k > 0) {
        cinta(1.75, ti, fit);
        cinta(1.05, na, fit);
      }
      gl.depthMask(false);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(pl);
      gl.bindVertexArray(vaoL);
      gl.bindBuffer(gl.ARRAY_BUFFER, bufL);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(V), gl.DYNAMIC_DRAW);
      gl.drawArrays(gl.TRIANGLES, 0, V.length / 7);
      gl.depthMask(true);
    }
    gl.bindVertexArray(null);
  }
  /* Pone el lienzo en su caja y dibuja */
  function pon(caja, o) {
    const W = o.W,
      H = o.H,
      an = caja.clientWidth || 390,
      dpr = Math.min(cal, devicePixelRatio || 1),
      w = Math.round(an * dpr),
      h = Math.round((caja.clientHeight || H) * dpr);
    if (cv.width !== w || cv.height !== h) {
      cv.width = w;
      cv.height = h;
    }
    if (cv.parentNode !== caja) {
      const s = caja.querySelector('.mundo');
      caja.insertBefore(cv, s);
    }
    L = { ...o, C: camara(o.cam, W, H) };
    pinta();
    return L.C;
  }
  const mueve = (cam, h) => {
    L.C = camara(cam, L.C.W, L.C.H);
    if (h != null) L.h = h;
    pinta();
    return L.C;
  };
  /* ¿Lo tapa la montaña? */
  const ve = (M, C, p) => {
    for (let i = 1; i <= 22; i++) {
      const t = (i / 22) * 0.8,
        q = p.map((v, j) => mix(v, C.o[j], t * t));
      if (M.R.g(q[0], q[1]) > q[2] + 0.012 + t * 0.01) return false;
    }
    return true;
  };
  /* Si la caminata va lenta en este teléfono, la próxima se dibuja con menos detalle */
  const mide = (ms) => {
    if (ms > 26) cal = Math.max(1, cal - 0.5);
  };
  const yo = {
    cambio() {},
    campamento,
    cresta,
    COC,
    CAR,
    CRE,
    ss,
    mide,
    vivo,
    camara,
    pide,
    pon,
    mueve,
    ve,
    // ¿Este teléfono puede con otro lienzo 3D? (el cuerpo)
    apto: () => perdido || !!vivo(),
    // Algo falló al dibujar: el resto del uso va con el dibujo plano.
    apagar() {
      muerto = true;
      L = null;
      if (cv) cv.remove();
    },
    get L() {
      return L;
    },
  };
  return yo;
});
