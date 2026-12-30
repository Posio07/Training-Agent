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
    if (corta) {
      // En la lista del plan van los bloques que suben o, si ninguno sube, el primero; el resto se ve en la sesión.
      const suben = s.bloques.filter(x => x.estado === 'sube'), l = suben.length ? suben : s.bloques.slice(0, 1);
      return `<span class="sg${suben.length ? ' sube' : ''}" data-sugerencia="${esc(s.estado)}">${icon(suben.length ? 'arrow-up' : l[0].estado === 'repite' ? 'repite' : 'sin-datos')}${s.variante ? `${esc(s.variante)}: ` : ''}${l.map(b => esc(con(b) + b.titulo)).join(' · ')}</span>`;
    }
    return `<div class="sugerencia" data-sugerencia="${esc(s.estado)}">${s.bloques.map(b => `<p><b>${esc(con(b) + b.titulo)}.</b> ${esc(b.texto)}</p>`).join('')}</div>`;
  }
  // DEC-074: qué peso se anota, según `variante.anota` del catálogo. Se lee después de «Peso:».
  const ANOTA = {
    mancuerna: 'el de una sola mancuerna', libre: 'el de una sola mancuerna. Con barra, el total', barra: 'el total, con la barra incluida', discos: 'los discos que pones, sin la máquina ni la barra. Si no usa discos, lo que marca',
    maquina: 'lo que marca la máquina', lado: 'lo que marca un solo lado', propio: '0 si no usas peso extra ni ayuda',
  };
  const queAnotar = variante => (variante ? ANOTA[variante.anota] : '');
  return { esc, n1, icon, htmlSugerencia, queAnotar };
});
