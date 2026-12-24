/* Cumbre (DEC-060). El compañero de cuerpo entero, en 3D: WebGL directo, sin librerías.
 *
 * Los músculos se pintan con el color que les da quien lo usa: lo trabajado en la semana (Progreso) o las tres zonas donde puede doler (sesión).
 * Se gira con el dedo, con las flechas o con los botones, y se toca para elegir. Solo se redibuja cuando algo cambia. Si el teléfono no tiene 3D, `vivo()` dice que
 * no y queda la lista, que siempre está y dice lo mismo. Lleva la ropa del perfil (DEC-067); la del cuerpo, solo en el probador, para no tapar músculos ni zonas. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./cuerpoDatos.js'), require('./mundo.js'), require('./ropa.js'), require('./ropa3d.js'));
  else root.CUMBRE_CUERPO = factory(root.CUMBRE_CUERPO_DATOS, root.CUMBRE_MUNDO, root.CUMBRE_ROPA, root.CUMBRE_ROPA3D);
})(typeof self !== 'undefined' ? self : this, function (CUERPO, CHIP, ROPA, ROPA3D) {
  'use strict';
  const TAU = Math.PI * 2,
    quieto = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  let cv = null,
    gl = null,
    no = false,
    pr,
    U = {},
    va,
    nI = 0,
    nJ = 0,
    CP = null,
    malla = '', // con qué ropa se armó
    bufs = [],
    giro = 0,
    vel = 0,
    viva = 0,
    lente = 0, // 0: cuerpo entero; 1: la cara de cerca (solo en el probador)
    op = { v: [] }; // lo que pidió quien lo usa: { v: [r, g, b, cuánto se infla] por grupo (-1: no se ve), t: texto, al(grupo tocado), sin(caja): si se pierde el 3D }
  const G = 12,
    Z0 = 0.02,
    Z1 = 1.95;
  const VS = `#version 300 es
 in vec3 p;in vec3 n;in vec3 c;in float g;in float k;uniform float gi,cz;uniform vec2 es;uniform float inf;uniform vec4 v[${G}];out vec3 N;out vec3 K;
 void main(){int i=int(g+.5);vec3 q=p;vec3 col=c;float w=inf;if(i>0){vec4 u=v[i-1];col=u.rgb;w=u.a<0.?-.03:inf*k+u.a;}q+=n*w;float s=sin(gi),o=cos(gi);vec3 r=vec3(q.x*o-q.y*s,q.x*s+q.y*o,q.z-cz);N=vec3(n.x*o-n.y*s,n.x*s+n.y*o,n.z);K=col;
  gl_Position=vec4(r.y*es.x,(r.z*.995-r.x*.10)*es.y,-r.x*.5-r.z*.05,1.);if(i>0&&v[i-1].a<0.)gl_Position=vec4(3.,3.,3.,1.);}`;
  const FS = `#version 300 es
 precision highp float;in vec3 N;in vec3 K;uniform float ti;out vec4 o;void main(){if(ti>.5){o=vec4(.043,.165,.2,1.);return;}vec3 n=normalize(N);float d=dot(n,normalize(vec3(.62,-.5,.62))),l=smoothstep(.02,.12,d);o=vec4(K*mix(vec3(.76,.74,.80),vec3(1.),l)+.05*smoothstep(.86,.9,d),1.);}`;
  const COL = { cam: '#2f8292', azul: '#1d4f5c', piel: '#ead9c0', crema: '#fff8ee', asa: '#ffc56e', fuego: '#ff8a4c', cara: '#0b2a33' },
    hx = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  function prende() {
    if (!CHIP.apto()) return false;
    try {
      if (!cv) lienzo();
      gl = cv.getContext('webgl2', { antialias: true, alpha: true, powerPreference: 'low-power' });
      if (!gl) return false;
      const q = gl.createProgram();
      [
        [gl.VERTEX_SHADER, VS],
        [gl.FRAGMENT_SHADER, FS],
      ].forEach(([t, s]) => {
        const h = gl.createShader(t);
        gl.shaderSource(h, s);
        gl.compileShader(h);
        if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(h));
        gl.attachShader(q, h);
      });
      gl.linkProgram(q);
      pr = q;
      ['gi', 'cz', 'es', 'inf', 'ti'].forEach((n) => (U[n] = gl.getUniformLocation(q, n)));
      U.v = gl.getUniformLocation(q, 'v[0]');
      arma();
      return true;
    } catch (e) {
      console.warn('Cumbre: falló el cuerpo 3D', e);
      gl = null;
      return false;
    }
  }
  const clave = () => (op.vestida ? 'v' : 'c') + Object.values(ROPA.actual()).join();
  // Arma las piezas con la ropa puesta. Se vuelve a llamar solo si la ropa cambia.
  function arma() {
      malla = clave();
      bufs.forEach((b) => gl.deleteBuffer(b));
      if (va) gl.deleteVertexArray(va);
      const puesta = ROPA.actual(),
        tinte = ROPA.colores(puesta),
        muslos = [],
        color = { ...COL, crema: tinte.cuerpo, piel: puesta.piel === 'crema' ? COL.piel : tinte.brazo, fuego: tinte.tela };
      const by = Uint8Array.from(atob(CUERPO.b), (c) => c.charCodeAt(0)),
        P = new Int16Array(by.buffer),
        V = [],
        I = [],
        J = [],
        T = [];
      let o = 0,
        b = 0;
      const pieza = (pos, sg, rev, col, g, k) => {
        const n = pos.length,
          an = n / sg,
          nr = pos.map(() => [0, 0, 0]),
          F = [];
        for (let j = 0; j < an - 1; j++)
          for (let i = 0; i < sg; i++) {
            const q = (i + 1) % sg,
              a = j * sg + i,
              c = j * sg + q,
              d = (j + 1) * sg + q,
              e = (j + 1) * sg + i;
            rev ? F.push([a, e, d], [a, d, c]) : F.push([a, c, d], [a, d, e]);
          }
        for (let i = 1; i < sg - 1; i++) {
          rev ? F.push([0, i, i + 1], [n - sg, n - sg + i + 1, n - sg + i]) : F.push([0, i + 1, i], [n - sg, n - sg + i, n - sg + i + 1]);
        }
        F.forEach(([x, y, z]) => {
          const A = pos[x],
            B = pos[y],
            C = pos[z],
            u = B.map((v, i) => v - A[i]),
            w = C.map((v, i) => v - A[i]),
            m = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
          [x, y, z].forEach((i) => m.forEach((v, j) => (nr[i][j] += v)));
          I.push(x + b, y + b, z + b);
          if (k) J.push(x + b, y + b, z + b);
          if (g) T.push([x + b, y + b, z + b, g - 1]);
        });
        pos.forEach((p, i) => {
          const m = nr[i],
            l = Math.hypot(...m) || 1;
          V.push(...p, m[0] / l, m[1] / l, m[2] / l, ...col, g, k);
        });
        b += n;
      };
      CUERPO.p.forEach(([nm, g, c, n, sg]) => {
        const pos = [];
        for (let i = 0; i < n; i++, o += 3) pos.push([P[o] / 2e4, P[o + 1] / 2e4, (P[o + 2] < -4e3 ? P[o + 2] + 65536 : P[o + 2]) / 2e4]);
        if (/^mu\d/.test(nm)) muslos.push(Array.from({ length: n / sg }, (_, j) => pos.slice(j * sg, (j + 1) * sg)));
        pieza(pos, sg, sg === 8, hx(color[c] || '#ffffff'), g + 1, c === 'cara' ? 0 : g >= 0 ? 0.65 : 1);
      });
      ROPA3D.piezas(puesta, muslos.map((m) => (m[0][0][2] < m[m.length - 1][0][2] ? m.reverse() : m)), !op.vestida).forEach((x) => pieza(x.r.flat(), x.r[0].length, ROPA3D.alReves(x.r), hx(x.c), 0, x.fino ? 0 : 1));
      /* zonas de dolor que no son músculo: rodillas y espalda baja */
      const bola = (c, r, g) => {
        const pos = [];
        for (let j = 0; j < 10; j++)
          for (let i = 0; i < 14; i++) {
            const a = (Math.PI * j) / 9,
              t = (i / 14) * TAU;
            pos.push([c[0] + r[0] * Math.sin(a) * Math.cos(t), c[1] + r[1] * Math.sin(a) * Math.sin(t), c[2] - r[2] * Math.cos(a)]);
          }
        pieza(pos, 14, false, [1, 1, 1], g, 0.65);
      };
      bola([-0.062, 0, 1.045], [0.052, 0.1, 0.075], 11);
      const ro = CUERPO.p.reduce(
          (a, x) => {
            a.f || (x[0] === 'pi0' ? (a.f = a.o) : (a.o += x[3]));
            return a;
          },
          { o: 0, f: 0 },
        ).f,
        rz = [0, 1, 2].map((k) => P[(ro + 14 * 7) * 3 + k] / 2e4);
      [1, -1].forEach((s) => bola([rz[0] + 0.012, rz[1] * s, rz[2] + 0.015], [0.078, 0.074, 0.074], 12));
      va = gl.createVertexArray();
      gl.bindVertexArray(va);
      bufs = [gl.createBuffer(), gl.createBuffer()];
      gl.bindBuffer(gl.ARRAY_BUFFER, bufs[0]);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(V), gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bufs[1]);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(I.concat(J)), gl.STATIC_DRAW);
      [
        ['p', 3, 0],
        ['n', 3, 12],
        ['c', 3, 24],
        ['g', 1, 36],
        ['k', 1, 40],
      ].forEach(([n, k, f]) => {
        const i = gl.getAttribLocation(pr, n);
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, k, gl.FLOAT, false, 44, f);
      });
      gl.bindVertexArray(null);
      nI = I.length;
      nJ = J.length;
      CP = { V, T };
  }
  const vivo = () => !no && !!(gl || prende() || ((no = true), false));
  const parar = () => {
    no = true;
    gl = null;
    const c = cv && cv.parentNode;
    if (cv) cv.remove();
    if (c && op.sin) op.sin(c);
  };
  function lienzo() {
    cv = document.createElement('canvas');
    cv.className = 'c3';
    cv.tabIndex = 0;
    cv.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      parar();
    });
    cv.addEventListener('webglcontextrestored', () => {
      no = false;
    });
    oye();
  }
  const centro = () => 0.985 + 0.69 * lente;
  const es = () => {
    const w = cv.clientWidth || 300,
      h = cv.clientHeight || 300,
      s = (2 / (Z1 - Z0 + (op.vestida ? 0.19 : 0.06))) * (1 + 1.75 * lente);
    return [(s * h) / w, s];
  };
  function pinta() {
    if (!gl || !cv.isConnected) return;
    const d = Math.min(2, devicePixelRatio || 1),
      w = Math.round((cv.clientWidth || 300) * d),
      h = Math.round((cv.clientHeight || 300) * d);
    if (cv.width !== w || cv.height !== h) {
      cv.width = w;
      cv.height = h;
    }
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.useProgram(pr);
    gl.uniform1f(U.gi, giro);
    gl.uniform1f(U.cz, centro());
    gl.uniform2f(U.es, ...es());
    gl.uniform4fv(U.v, new Float32Array(op.v.flat()));
    gl.bindVertexArray(va);
    gl.uniform1f(U.inf, 0);
    gl.uniform1f(U.ti, 0);
    gl.drawElements(gl.TRIANGLES, nI, gl.UNSIGNED_SHORT, 0);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.FRONT);
    gl.uniform1f(U.inf, 0.011);
    gl.uniform1f(U.ti, 1);
    gl.drawElements(gl.TRIANGLES, nJ, gl.UNSIGNED_SHORT, nI * 2);
    gl.disable(gl.CULL_FACE);
    gl.bindVertexArray(null);
  }
  /* Qué grupo hay bajo el dedo: el triángulo más cercano a la vista */
  function toca(x, y) {
    const [ex, ey] = es(),
      X = ((x / cv.clientWidth) * 2 - 1) / ex,
      Y = (1 - (y / cv.clientHeight) * 2) / ey,
      s = Math.sin(giro),
      o = Math.cos(giro),
      pr_ = (i) => {
        const k = i * 11,
          v = CP.V,
          px = v[k] * o - v[k + 1] * s;
        return [v[k] * s + v[k + 1] * o, (v[k + 2] - centro()) * 0.995 - px * 0.1, px];
      };
    let me = -1,
      mx = -9;
    for (const [a, b, c, g] of CP.T) {
      if (op.v[g][3] < 0) continue;
      const A = pr_(a),
        B = pr_(b),
        C = pr_(c),
        d = (B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1]);
      if (Math.abs(d) < 1e-9) continue;
      const u = ((B[0] - X) * (C[1] - Y) - (C[0] - X) * (B[1] - Y)) / d,
        w = ((C[0] - X) * (A[1] - Y) - (A[0] - X) * (C[1] - Y)) / d,
        z = 1 - u - w;
      if (u < 0 || w < 0 || z < 0) continue;
      const q = u * A[2] + w * B[2] + z * C[2];
      if (q > mx && q > -0.02) {
        mx = q;
        me = g;
      }
    }
    return me;
  }
  const corre = () => {
    if (viva) return;
    const f = () => {
      viva = 0;
      if (!cv.isConnected) return;
      if (meta != null) {
        const d = meta - giro;
        giro += d * 0.2;
        if (Math.abs(d) < 0.01) {
          giro = meta;
          meta = null;
        }
      } else if (!tomo) {
        giro += vel;
        vel *= 0.93;
        if (Math.abs(vel) < 0.001) vel = 0;
      }
      const falta = (op.cerca ? 1 : 0) - lente;
      lente = Math.abs(falta) < 0.01 ? (op.cerca ? 1 : 0) : lente + falta * 0.18;
      pinta();
      if (meta != null || vel || tomo || falta) viva = requestAnimationFrame(f);
    };
    viva = requestAnimationFrame(f);
  };
  let tomo = null,
    meta = null;
  const a = (e) => {
    const r = cv.getBoundingClientRect();
    return [e.clientX - r.x, e.clientY - r.y];
  };
  function oye() {
    cv.addEventListener('pointerdown', (e) => {
      tomo = { x: e.clientX, y: e.clientY, g: giro, m: 0, u: e.clientX };
      meta = null;
      vel = 0;
      try {
        cv.setPointerCapture(e.pointerId);
      } catch (_) {}
      corre();
    });
    cv.addEventListener('pointermove', (e) => {
      if (!tomo) return;
      tomo.m = Math.max(tomo.m, Math.abs(e.clientX - tomo.x) + Math.abs(e.clientY - tomo.y));
      giro = tomo.g + (e.clientX - tomo.x) * 0.0125;
      vel = (e.clientX - tomo.u) * 0.0125;
      tomo.u = e.clientX;
    });
    const fin = (e) => {
      if (!tomo) return;
      const t = tomo;
      tomo = null;
      if (e.type === 'pointerup' && t.m < 8) {
        vel = 0;
        const g = toca(...a(e));
        if (g >= 0 && op.al) op.al(g);
      }
      if (quieto()) vel = 0;
      corre();
    };
    cv.addEventListener('pointerup', fin);
    cv.addEventListener('pointercancel', fin);
    cv.addEventListener('keydown', (e) => {
      const k = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (k) {
        e.preventDefault();
        gira(giro + (k * Math.PI) / 4);
      }
    });
  }
  const gira = (g, ya) => {
    const d = g - giro;
    g = giro + d - Math.round(d / TAU) * TAU;
    vel = 0;
    if (ya || quieto()) {
      giro = g;
      meta = null;
      pinta();
    } else {
      meta = g;
      corre();
    }
  };
  function pon(caja, o) {
    if (op.vestida && !o.vestida) {
      giro = 0.35; // al salir del probador, de frente
      meta = null;
      vel = 0;
    }
    op = { v: [], ...o };
    cv.setAttribute('role', 'img');
    cv.setAttribute('aria-label', o.t);
    if (cv.parentNode !== caja) caja.prepend(cv);
    if (gl && malla !== clave()) arma();
    if (quieto() || !op.vestida) lente = op.cerca ? 1 : 0;
    else if (lente !== (op.cerca ? 1 : 0)) corre();
    pinta();
  }
  return {
    vivo,
    pon,
    gira,
    get giro() {
      return giro;
    },
  };
});
