/* Núcleo del generador · núcleo v2 (B-039, paso 3.6). Utilidades compartidas de las pantallas (esc, n1, icon). Vienen de `app.js`, que las
 * perdió en el corte y usa estas. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CORE_V2_COMUN = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const n1 = v => (Math.round(v * 10) / 10).toLocaleString('es');
  const icon = (name, cls) => `<svg class="icon${cls ? ' ' + cls : ''}" aria-hidden="true"><use href="#icon-${name}"></use></svg>`;
  // DEC-054: la sugerencia de carga de un ejercicio (core-v2/progresion.js). `corta`: una línea para la lista del plan, sin el porqué.
  const NOMBRE_BLOQUE = { top: 'Top set', trabajo: 'Back-off' };
  function htmlSugerencia(s, corta) {
    if (!s) return '';
    const con = b => (s.bloques.length > 1 ? `${NOMBRE_BLOQUE[b.bloque]}: ` : '');
    if (corta) return `<p class="help" data-sugerencia="${esc(s.estado)}">${s.variante ? `${esc(s.variante)} · ` : ''}<b>${s.bloques.map(b => esc(con(b) + b.titulo)).join(' · ')}</b></p>`;
    return `<div class="alert info" data-sugerencia="${esc(s.estado)}">${s.bloques.map(b => `<p><b>${esc(con(b) + b.titulo)}.</b> ${esc(b.texto)}</p>`).join('')}</div>`;
  }
  return { esc, n1, icon, htmlSugerencia };
});
