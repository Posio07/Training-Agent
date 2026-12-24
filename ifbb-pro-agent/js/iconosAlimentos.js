/* Qué dibujo lleva cada alimento (DEC-065). La imagen, iconos/alimentos.webp, la hace scripts/blender/iconos-alimentos.py: 6 columnas y este mismo orden.
 * El dibujo orienta la vista, no informa: no dice si el alimento tiene un alérgeno. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ICONOS_ALIMENTOS = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const COLUMNAS = 6;
  const ORDEN = ['pollo', 'res', 'pescado', 'camaron', 'huevo', 'leche', 'queso', 'arroz', 'avena', 'pan', 'maiz', 'papa', 'platano', 'legumbre', 'manzana', 'citrico', 'brocoli', 'zanahoria', 'aguacate', 'aceite', 'nuez', 'taza', 'galleta', 'plato', 'tomate', 'mantequilla', 'granos', 'pasta', 'coco', 'uva'];
  const GRUPO = { carnes: 'res', pescados: 'pescado', huevos: 'huevo', lacteos: 'leche', granos: 'arroz', tuberculos: 'papa', legumbres: 'legumbre', frutas: 'plato', verduras: 'plato', grasas: 'plato', extras: 'plato', platos: 'plato' };
  const PROPIOS = {
    pollo: ['pollo_pechuga', 'pollo_muslo', 'pollo_pierna', 'pavo_pechuga'], camaron: ['camaron', 'langosta'], plato: ['cangrejo', 'pulpo', 'almeja', 'tofu_firme', 'tempeh', 'leche_soya', 'hummus', 'tortilla_harina'],
    queso: ['queso_blanco', 'queso_cottage', 'queso_mozzarella', 'queso_amarillo', 'queso_ricotta', 'queso_parmesano', 'queso_crema'],
    avena: ['avena_seca', 'avena_cocida', 'corn_flakes', 'granola', 'yogur_natural', 'yogur_griego_0', 'yogur_griego_2'],
    pan: ['pan_blanco', 'pan_integral', 'pan_frances', 'pan_sin_gluten', 'bagel', 'pan_hamburguesa', 'pan_pita', 'bizcocho'],
    maiz: ['maiz', 'maiz_pelado', 'harina_maiz', 'arepa', 'tortilla_maiz', 'palomitas', 'tamal_maiz'], galleta: ['galleta_soda', 'galleta_arroz', 'galleta_chocolate'],
    platano: ['platano_verde', 'platano_maduro', 'patacones', 'tajadas', 'guineo', 'platanitos'], citrico: ['naranja', 'mandarina', 'limon', 'jugo_naranja', 'maracuya'],
    manzana: ['manzana', 'pera'], tomate: ['tomate'], uva: ['uva'], coco: ['coco', 'agua_pipa', 'leche_coco'], mantequilla: ['mantequilla'], pasta: ['pasta', 'pasta_integral', 'fideos_arroz'],
    granos: ['cebada', 'cuscus', 'quinoa', 'chia', 'linaza', 'ajonjoli', 'girasol', 'mani'], nuez: ['almendra', 'nuez', 'maranon', 'pistacho', 'nuez_brasil'], brocoli: ['brocoli', 'coliflor'],
    aguacate: ['aguacate'], zanahoria: ['zanahoria', 'zanahoria_cocida'], papa: ['papitas'], leche: ['leche_condensada'],
    aceite: ['aceite_oliva', 'aceite_canola', 'aceite_soya', 'aceite_coco', 'mayonesa', 'miel', 'ketchup', 'mostaza', 'salsa_soya', 'salsa_tomate_picante'], taza: ['cafe', 'te']
  };
  const POR_ID = {}; Object.keys(PROPIOS).forEach(k => PROPIOS[k].forEach(id => { POR_ID[id] = k; }));

  const cual = a => POR_ID[a.id] || GRUPO[a.grupo];
  function html(a) {
    const i = ORDEN.indexOf(cual(a)), filas = ORDEN.length / COLUMNAS;
    return `<i class="ali" aria-hidden="true" style="background-position:${(i % COLUMNAS) / (COLUMNAS - 1) * 100}% ${Math.floor(i / COLUMNAS) / (filas - 1) * 100}%"></i>`;
  }
  return { ORDEN, COLUMNAS, PROPIOS, cual, html };
});
