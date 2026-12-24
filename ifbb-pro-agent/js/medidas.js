/* Medidas caseras de los alimentos (DEC-065): pasa de gramos a «3 huevos» o «1½ tazas» y al revés. Sin pantalla ni guardado.
 * Lo que se guarda siguen siendo gramos: la medida sale de la porción de USDA (`porcion` y `porcionG` de alimentos.js). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MEDIDAS = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const CASI = 0.1; // hasta 10 % de diferencia se dice «cerca de»; con más, solo gramos (criterio de pantalla, E4)
  const REDONDEO = 0.1; // los gramos se guardan con un decimal
  // Mucha gente llama «una pechuga» a la mitad, que es la porción de USDA: se cuenta por mitades y se dice.
  const PROPIAS = { pollo_pechuga: { sola: 'media pechuga', una: 'media pechuga', varias: 'medias pechugas', g: 86, paso: 1 } };

  const palabras = (s, f) => s.split(' ').map(f).join(' ');
  const varias = w => (/ón$/.test(w) ? w.replace(/ón$/, 'ones') : /[aeiou]$/.test(w) ? w + 's' : w + 'es');
  const una = w => (w === 'dátiles' ? 'dátil' : w.replace(/s$/, ''));

  // { una, varias, g: gramos de una, paso: de cuánto en cuánto se suma }
  function medida(a) {
    if (PROPIAS[a.id]) return PROPIAS[a.id];
    const m = /^(\d+)(?:\/(\d+))? ([^,]+)/.exec(a.porcion), n = Number(m[1]) / Number(m[2] || 1), nombre = n > 1 ? palabras(m[3], una) : m[3];
    return { una: nombre, varias: palabras(nombre, varias), g: a.porcionG / n, paso: m[2] === '3' ? 1 / 3 : nombre === 'taza' ? 0.25 : nombre.startsWith('onza') ? 1 : 0.5 };
  }

  const FRACCION = { 25: '¼', 33: '⅓', 50: '½', 67: '⅔', 75: '¾' };
  const numero = n => { const e = Math.floor(n + 0.001); return (e ? String(e) : '') + (FRACCION[Math.round((n - e) * 100)] || ''); };
  const contar = (m, n) => (n === 1 && m.sola) || `${numero(n)} ${n > 1.001 ? m.varias : m.una}`;

  // «3 huevos» si es justo, «cerca de 1½ tazas» si se acerca y '' si no se parece a ninguna.
  function texto(a, g) {
    const m = medida(a), n = Math.round(g / m.g / m.paso) * m.paso, dif = Math.abs(n * m.g - g);
    return !n || dif > g * CASI ? '' : dif <= REDONDEO ? contar(m, n) : `cerca de ${contar(m, n)}`;
  }
  // Igual, pero siempre dice algo: lo usa el contador.
  function siempre(a, g) {
    const t = texto(a, g); if (t) return t;
    const m = medida(a), n = Math.floor(g / m.g / m.paso) * m.paso;
    return n ? `entre ${numero(n)} y ${contar(m, n + m.paso)}` : `menos de ${contar(m, m.paso)}`;
  }

  // Los gramos de la medida siguiente (dir 1) o la anterior (dir −1). Nunca baja de la primera ni pasa de `max`.
  function mover(a, g, dir, max) {
    const m = medida(a), k = g / m.g / m.paso, margen = REDONDEO / m.g / m.paso;
    const n = dir > 0 ? Math.floor(k + margen) + 1 : Math.max(1, Math.ceil(k - margen) - 1), r = Math.round(n * m.paso * m.g * 10) / 10;
    return r <= max ? r : dir > 0 ? g : max;
  }

  return { medida, texto, siempre, mover };
});
