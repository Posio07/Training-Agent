/* Cumbre (DEC-067). La ropa de Ketti, el compañero: qué se puede poner y cómo se dibuja en las escenas planas. La versión 3D está en ropa3d.js.
 *
 * Es solo dibujo: no lee ni cambia el plan, las reglas ni los registros. Todo combina con todo, y todo está abierto menos lo de PREMIOS, que llega con una medalla (DEC-069). El asa nunca se tapa del todo y conserva su color,
 * porque dice qué tan caliente va la sesión; la cola de la cinta tampoco, porque crece con las semanas. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CUMBRE_ROPA = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const TINTA = '#0b2a33', T = `stroke="${TINTA}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"`;

  // [id, nombre]; el primero de cada lista es el de siempre. En `piel`: cuerpo, sombra y brazos. En `color`: el de la cinta, los zapatos y la ropa.
  const PIEL = [['crema', 'Crema', '#fff8ee', '#e6d6bf', '#dccbb3'], ['rosa', 'Rosa', '#ffdbe2', '#eebac6', '#e5adba'], ['durazno', 'Durazno', '#ffdcbc', '#ecbd94', '#dfae84'], ['menta', 'Menta', '#d8f3df', '#b1d9bc', '#a3cdaf'], ['cielo', 'Cielo', '#d9effa', '#afd2e3', '#a2c6d8'], ['lila', 'Lila', '#eadffb', '#cbbae6', '#bfadda'], ['canela', 'Canela', '#d9a67c', '#bb8659', '#b07d52']];
  const COLOR = [['naranja', 'Naranja', '#ff8a4c'], ['rosa', 'Rosa', '#f781ae'], ['rojo', 'Rojo', '#e8564f'], ['amarillo', 'Amarillo', '#f7c548'], ['verde', 'Verde', '#5dba7d'], ['azul', 'Azul', '#4c9be0'], ['morado', 'Morado', '#9b78dd']];
  const RASGO = [['nada', 'Sin extras'], ['pestanas', 'Pestañas'], ['rubor', 'Rubor'], ['pecas', 'Pecas']];
  const CABEZA = [['nada', 'Nada'], ['lazo', 'Lazo'], ['gorra', 'Gorra'], ['flor', 'Flor'], ['lana', 'Gorro de lana'], ['pintao', 'Sombrero pintao'], ['corona', 'Corona'], ['audifonos', 'Audífonos'], ['gato', 'Orejas de gato'], ['casco', 'Casco de montaña'], ['laurel', 'Laurel'], ['dormir', 'Gorro de dormir']];
  const LENTES = [['nada', 'Sin lentes'], ['redondos', 'Redondos'], ['sol', 'De sol'], ['corazon', 'Corazones'], ['estrella', 'Estrellas'], ['nieve', 'De nieve']];
  const ROPA = [['nada', 'Nada'], ['short', 'Short'], ['falda', 'Falda'], ['capa', 'Capa'], ['cinturon', 'Cinturón'], ['medalla', 'Medalla']];
  // Lo que se gana (DEC-069): la prenda y la medalla de logros.js que la abre.
  const PREMIOS = { gato: 'dias10', medalla: 'dias25', laurel: 'dias100', casco: 'estacion', nieve: 'medioanio', cinturon: 'pesos10', estrella: 'records10', dormir: 'noche' };
  const PARTES = { piel: PIEL, color: COLOR, rasgo: RASGO, cabeza: CABEZA, lentes: LENTES, ropa: ROPA };
  const CLASICO = Object.fromEntries(Object.keys(PARTES).map(k => [k, PARTES[k][0][0]]));
  // Puntos de partida: solo llenan las partes de arriba, y después se cambia lo que se quiera.
  const LOOKS = [
    ['clasico', 'Clásico', {}],
    ['nina', 'Niña', { color: 'rosa', rasgo: 'pestanas', cabeza: 'lazo', ropa: 'falda' }],
    ['nino', 'Niño', { color: 'azul', cabeza: 'gorra', ropa: 'short' }],
    ['heroe', 'Héroe', { color: 'rojo', ropa: 'capa' }],
    ['tipico', 'Típico', { color: 'rojo', piel: 'durazno', cabeza: 'pintao', ropa: 'short' }],
    ['playa', 'Playa', { color: 'amarillo', rasgo: 'pecas', cabeza: 'flor', lentes: 'sol' }],
  ].map(([id, nombre, x]) => [id, nombre, Object.assign({}, CLASICO, x)]);

  // El dibujo de cada prenda en los botones. iconos/ropa.webp, hecha con scripts/blender/iconos-ropa.py: 6 columnas y este mismo orden.
  const COLUMNAS = 6, ICONOS = ['nada', 'lazo', 'gorra', 'flor', 'lana', 'pintao', 'corona', 'audifonos', 'pestanas', 'rubor', 'pecas', 'redondos', 'sol', 'corazon', 'short', 'falda', 'capa', 'gato', 'casco', 'laurel', 'dormir', 'estrella', 'nieve', 'cinturon', 'medalla'];
  const icono = id => { const i = ICONOS.indexOf(id), filas = Math.ceil(ICONOS.length / COLUMNAS); return `<i class="prenda" aria-hidden="true" style="background-position:${((i % COLUMNAS) / (COLUMNAS - 1)) * 100}% ${(Math.floor(i / COLUMNAS) / (filas - 1)) * 100}%"></i>`; };

  // Lo guardado, sano: cada parte con un valor que existe, o la de siempre.
  function leer(x) {
    const r = {};
    Object.keys(PARTES).forEach(k => { r[k] = x && PARTES[k].some(o => o[0] === x[k]) ? x[k] : CLASICO[k]; });
    return r;
  }
  const igual = (a, b) => Object.keys(PARTES).every(k => a[k] === b[k]);
  const lookDe = x => (LOOKS.find(l => igual(l[2], x)) || [null])[0];
  // ¿Se puede poner? `ganadas`: los id de las medallas ganadas. Lo que ya lleva puesto se queda, aunque después se corrija un registro.
  const abierta = (id, ganadas) => !Object.hasOwn(PREMIOS, id) || (ganadas || []).includes(PREMIOS[id]);
  // El nombre de la prenda que trae una medalla, o null.
  const premioDe = medalla => { const id = Object.keys(PREMIOS).find(k => PREMIOS[k] === medalla), o = id && Object.values(PARTES).flat().find(p => p[0] === id); return o ? o[1] : null; };
  // Distinto del que lleva puesto. `azar`: función que da un número de 0 a 1.
  function sorpresa(x, azar, ganadas) {
    for (let i = 0; i < 9; i++) { const r = {}; Object.keys(PARTES).forEach(k => { const l = PARTES[k].filter(o => abierta(o[0], ganadas)); r[k] = l[Math.floor(azar() * l.length)][0]; }); if (!igual(r, x)) return r; }
    return Object.assign({}, LOOKS[lookDe(x) === 'nina' ? 2 : 1][2]);
  }

  // Lo que lleva puesto el perfil abierto: lo fija app.js al pintar, y desde ahí sale en todas las pantallas.
  let puesta = CLASICO;
  const usar = x => { puesta = leer(x); }, actual = () => puesta;
  const de = (lista, id) => lista.find(o => o[0] === id), colores = x => { const p = de(PIEL, x.piel); return { cuerpo: p[2], sombra: p[3], brazo: p[4], tela: de(COLOR, x.color)[2] }; };

  /* ---------- El dibujo plano. Las medidas son las del cuerpo: un círculo de radio 50 en (0, 0), con el asa hasta y = -78 ---------- */
  const domo = c => `<path d="M-49 -22C-52 -66 52 -66 49 -22Q0 -36 -49 -22Z" fill="${c}" ${T}/>`;
  const CABEZAS = {
    gorra: (c, lado) => domo(c) + (lado ? `<path d="M22 -33Q56 -38 80 -23Q72 -14 46 -21Q32 -26 22 -27Z" fill="${c}" ${T}/>` : `<path d="M0 -55V-36" fill="none" ${T} stroke-width="2.5" opacity=".5"/><path d="M-41 -29Q0 -46 41 -29Q50 -9 0 -18Q-50 -9 -41 -29Z" fill="${c}" ${T}/><path d="M-41 -29Q0 -46 41 -29Q50 -9 0 -18Q-50 -9 -41 -29Z" fill="${TINTA}" opacity=".2"/>`),
    lana: c => `${domo(c)}<path d="M-51 -19Q0 -35 51 -19L49 -34Q0 -50 -49 -34Z" fill="#fff8ee" ${T}/><path d="M-32 -39L-33 -26M-16 -43V-29M0 -44V-31M16 -43V-29M32 -39L33 -26" fill="none" ${T} stroke-width="2.5" opacity=".45"/><circle cy="-83" r="12" fill="#fff8ee" ${T}/>`,
    pintao: () => `<path d="M-68 -36Q0 -16 68 -36Q58 -50 0 -48Q-58 -50 -68 -36Z" fill="#f6e8cb" ${T}/><path d="M-57 -36Q0 -21 57 -36" fill="none" stroke="${TINTA}" stroke-width="2.5"/><path d="M-35 -40C-36 -78 36 -78 35 -40Q0 -30 -35 -40Z" fill="#f6e8cb" ${T}/><path d="M-35 -43Q0 -33 35 -43L34 -52Q0 -42 -34 -52Z" fill="${TINTA}"/><path d="M-30 -58Q0 -49 30 -58" fill="none" stroke="${TINTA}" stroke-width="2.5"/>`,
    corona: () => `<path d="M-31 -38L-39 -66L-19 -54L0 -74L19 -54L39 -66L31 -38Q0 -29 -31 -38Z" fill="#ffc94f" ${T}/><circle cx="-39" cy="-67" r="4.5" fill="#fff8ee" ${T} stroke-width="3"/><circle cy="-75" r="4.5" fill="#fff8ee" ${T} stroke-width="3"/><circle cx="39" cy="-67" r="4.5" fill="#fff8ee" ${T} stroke-width="3"/><circle cy="-43" r="5" fill="#e8564f"/>`,
    lazo: c => `<g transform="translate(30 -50) rotate(16)"><path d="M0 0L-23 -14Q-31 0 -23 14ZM0 0L23 -14Q31 0 23 14Z" fill="${c}" ${T}/><rect x="-6" y="-7" width="12" height="14" rx="5" fill="${c}" ${T}/></g>`,
    flor: c => `<g transform="translate(32 -47)">${[0, 1, 2, 3, 4].map(i => `<circle cx="${(10.5 * Math.sin(i * 1.2566)).toFixed(1)}" cy="${(-10.5 * Math.cos(i * 1.2566)).toFixed(1)}" r="8" fill="${c}" ${T} stroke-width="3"/>`).join('')}<circle r="6.5" fill="#fff8ee" ${T} stroke-width="3"/></g>`,
    audifonos: (c, lado) => (lado ? `<path d="M-22 -8Q-26 -50 -6 -57" fill="none" stroke="${TINTA}" stroke-width="13"/><path d="M-22 -8Q-26 -50 -6 -57" fill="none" stroke="${c}" stroke-width="6"/><circle cx="-22" cy="-1" r="13" fill="${c}" ${T}/><circle cx="-22" cy="-1" r="5" fill="#fff8ee"/>` : `<path d="M-51 -6C-58 -74 58 -74 51 -6" fill="none" stroke="${TINTA}" stroke-width="14"/><path d="M-51 -6C-58 -74 58 -74 51 -6" fill="none" stroke="${c}" stroke-width="6.5"/><rect x="-61" y="-18" width="17" height="33" rx="8" fill="${c}" ${T}/><rect x="44" y="-18" width="17" height="33" rx="8" fill="${c}" ${T}/>`),
    gato: (c, lado) => (lado ? [[-14, 1]] : [[-27, 1], [27, -1]]).map(([x, s]) => `<g transform="translate(${x} -40) rotate(${-18 * s})"><path d="M-16 6Q-14 -24 -2 -36Q14 -22 17 6Z" fill="${c}" ${T}/><path d="M-7 0Q-6 -14 -1 -22Q7 -12 8 0Z" fill="#fff8ee"/></g>`).join(''),
    casco: (c, lado) => `${domo(c)}<path d="M-51 -20Q0 -36 ${lado ? 60 : 51} -20L49 -30Q0 -46 -49 -30Z" fill="${c}" ${T}/><path d="M-22 -54Q-18 -44 -20 -37M22 -54Q18 -44 20 -37" fill="none" ${T} stroke-width="3" opacity=".5"/><circle cx="${lado ? 34 : 0}" cy="-42" r="10" fill="#ffd08a" ${T}/><circle cx="${lado ? 34 : 0}" cy="-42" r="4" fill="#fff8ee"/>`,
    laurel: (c, lado) => [[-46, -24, -70], [-40, -40, -48], [-28, -52, -28], [-12, -59, -8], [46, -24, 70], [40, -40, 48], [28, -52, 28], [12, -59, 8]].filter(h => !lado || h[0] < 30).map(([x, y, g]) => `<path transform="translate(${x} ${y}) rotate(${g})" d="M0 9Q-9 -2 0 -15Q9 -2 0 9Z" fill="#7cc79a" ${T} stroke-width="3"/>`).join(''),
    dormir: c => `${domo(c)}<path d="M-30 -48Q-4 -86 40 -70Q66 -58 66 -30Q50 -52 30 -44Z" fill="${c}" ${T}/><path d="M-51 -19Q0 -35 51 -19L49 -33Q0 -49 -49 -33Z" fill="#fff8ee" ${T}/><circle cx="66" cy="-24" r="10" fill="#fff8ee" ${T}/>`,
  };
  // En las coordenadas de la cara: de lado se corren y se angostan con ella.
  const RASGOS = {
    pestanas: () => `<path d="M-23.5 -8Q-29 -8 -31 -13M-24 -4Q-30 -3 -33 -7M23.5 -8Q29 -8 31 -13M24 -4Q30 -3 33 -7" fill="none" ${T} stroke-width="3"/>`,
    rubor: () => '<g fill="#f58a86" opacity=".6"><ellipse cx="-30" cy="9" rx="8" ry="5"/><ellipse cx="30" cy="9" rx="8" ry="5"/></g>',
    pecas: () => '<g fill="#b9794a"><circle cx="-34" cy="7" r="2"/><circle cx="-28" cy="11" r="2"/><circle cx="-24" cy="6" r="2"/><circle cx="34" cy="7" r="2"/><circle cx="28" cy="11" r="2"/><circle cx="24" cy="6" r="2"/></g>',
  };
  const corazon = x => `M${x} 9C${x - 9} 2 ${x - 16} -4 ${x - 14} -12C${x - 12} -19 ${x - 2} -18 ${x} -11C${x + 2} -18 ${x + 12} -19 ${x + 14} -12C${x + 16} -4 ${x + 9} 2 ${x} 9Z`;
  const astro = x => `M${Array.from({ length: 10 }, (_, i) => { const r = i % 2 ? 7.5 : 16, a = i * 0.6283; return `${(x + r * Math.sin(a)).toFixed(1)} ${(-5 - r * Math.cos(a)).toFixed(1)}`; }).join('L')}Z`;
  const LENTE = {
    redondos: () => `<path d="M-5 -6Q0 -10 5 -6M-31 -6L-42 -9M31 -6L42 -9" fill="none" ${T} stroke-width="3.5"/><circle cx="-18" cy="-4" r="13" fill="#8fd3dc" fill-opacity=".25" ${T} stroke-width="3.5"/><circle cx="18" cy="-4" r="13" fill="#8fd3dc" fill-opacity=".25" ${T} stroke-width="3.5"/>`,
    sol: () => `<path d="M-34 -13H34M-34 -13L-43 -10M34 -13L43 -10" fill="none" ${T}/><path d="M-34 -13H-3Q-4 7 -18 7T-34 -13ZM34 -13H3Q4 7 18 7T34 -13Z" fill="${TINTA}" ${T}/><path d="M-27 -8L-22 0M10 -8L15 0" stroke="#bdd3d5" stroke-width="3" stroke-linecap="round"/>`,
    estrella: c => `<path d="M-4 -8H4M-32 -9L-42 -11M32 -9L42 -11" fill="none" ${T} stroke-width="3.5"/><path d="${astro(-18)}${astro(18)}" fill="${c}" fill-opacity=".45" ${T} stroke-width="3.5"/>`,
    nieve: c => `<path d="M-38 -8H-48M38 -8H48" fill="none" stroke="${TINTA}" stroke-width="13"/><path d="M-37 -8H-48M37 -8H48" fill="none" stroke="${c}" stroke-width="6"/><path d="M-36 -18Q0 -24 36 -18Q42 -4 32 7Q14 12 5 4Q0 1 -5 4Q-14 12 -32 7Q-42 -4 -36 -18Z" fill="#4c9be0" fill-opacity=".55" ${T}/><path d="M-28 -10L-20 -15M10 -8L22 -15" stroke="#fff8ee" stroke-width="4" stroke-linecap="round"/>`,
    corazon: c => `<path d="M-4 -8H4M-32 -9L-42 -11M32 -9L42 -11" fill="none" ${T} stroke-width="3.5"/><path d="${corazon(-18)}${corazon(18)}" fill="${c}" fill-opacity=".45" ${T} stroke-width="3.5"/>`,
  };
  const ROPAS = {
    cinturon: c => `<path d="M-48 14Q0 30 48 14L45 30Q0 46 -45 30Z" fill="${c}" ${T}/><rect x="-11" y="19" width="22" height="20" rx="4" fill="#ffc94f" ${T}/><path d="M0 24V34" ${T} stroke-width="3"/>`,
    medalla: c => `<path d="M-30 20L-6 38M30 20L6 38" fill="none" stroke="${TINTA}" stroke-width="13"/><path d="M-30 20L-6 38M30 20L6 38" fill="none" stroke="${c}" stroke-width="6.5"/><circle cy="43" r="13" fill="#ffc94f" ${T}/><path d="M0 35L2.5 40.5L8 41L4 45L5 51L0 48L-5 51L-4 45L-8 41L-2.5 40.5Z" fill="#fff8ee"/>`,
    short: c => `<path d="M-41 28Q0 41 41 28A50 50 0 0 1 -41 28Z" fill="${c}" ${T}/><path d="M0 36V49" ${T} stroke-width="3" opacity=".6"/>`,
    falda: c => `<path d="M-41 27Q0 40 41 27L61 49Q52 58 41 50Q31 60 20 53Q10 62 0 54Q-10 62 -20 53Q-31 60 -41 50Q-52 58 -61 49Z" fill="${c}" ${T}/><path d="M-20 38L-25 49M0 41V50M20 38L25 49" fill="none" ${T} stroke-width="2.5" opacity=".5"/>`,
  };
  const CAPA = (c, lado) => (lado ? `<path d="M-14 -30Q-46 -30 -50 0Q-68 34 -92 78Q-68 90 -48 78Q-34 84 -20 74L-6 30Z" fill="${c}" ${T}/>` : `<path d="M-36 -20L-72 80Q-48 90 -26 80Q0 92 26 80Q48 90 72 80L36 -20Z" fill="${c}" ${T}/>`);

  // Las capas para companero.js. `detras` va antes que las piernas; `cara`, con la cara; el resto, sobre el cuerpo.
  function capas(x, lado) {
    const c = colores(x).tela, pon = (t, id) => (t[id] ? t[id](c, lado) : '');
    return { detras: x.ropa === 'capa' ? CAPA(c, lado) : '', ropa: pon(ROPAS, x.ropa), cara: pon(RASGOS, x.rasgo) + pon(LENTE, x.lentes), cabeza: pon(CABEZAS, x.cabeza) };
  }

  return { PARTES, PREMIOS, abierta, premioDe, LOOKS, CLASICO, leer, igual, lookDe, sorpresa, usar, actual, colores, capas, ICONOS, icono };
});
