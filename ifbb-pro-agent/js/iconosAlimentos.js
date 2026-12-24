/* Qué dibujo lleva cada alimento (DEC-065 y DEC-068). La imagen, iconos/alimentos.webp, la hace scripts/blender/iconos-alimentos.py: 6 columnas y este mismo orden.
 * El dibujo orienta la vista, no informa: no dice si el alimento tiene un alérgeno. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ICONOS_ALIMENTOS = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const COLUMNAS = 6;
  const ORDEN = ['pollo', 'res', 'pescado', 'camaron', 'huevo', 'leche', 'queso', 'arroz', 'avena', 'pan', 'maiz', 'papa', 'platano', 'legumbre', 'manzana', 'citrico', 'brocoli', 'zanahoria', 'aguacate', 'aceite', 'nuez', 'taza', 'galleta', 'plato', 'tomate', 'mantequilla', 'granos', 'pasta', 'coco', 'uva', 'lechuga', 'repollo', 'pepino', 'cebolla', 'pimenton', 'zapallo', 'chayote', 'habichuela', 'esparrago', 'apio', 'berenjena', 'remolacha', 'hongos', 'ajo', 'pina', 'mango', 'papaya', 'sandia', 'melon', 'fresa', 'arandano', 'guayaba', 'guanabana', 'kiwi', 'pasas', 'nance', 'aceituna', 'cangrejo', 'pulpo', 'almeja', 'tofu', 'cerdo', 'embutido', 'yogur', 'miel', 'azucar', 'crema_untar', 'chocolate', 'refresco', 'cerveza', 'helado', 'empanada', 'pizza', 'tamal', 'panqueque', 'polvo', 'tortilla', 'salsa', 'soya', 'mani', 'hummus', 'mermelada', 'mostaza', 'mayonesa'];
  const GRUPO = { carnes: 'res', pescados: 'pescado', huevos: 'huevo', lacteos: 'leche', granos: 'arroz', tuberculos: 'papa', legumbres: 'legumbre', frutas: 'plato', verduras: 'plato', grasas: 'plato', extras: 'plato', platos: 'plato' };
  const PROPIOS = {
    pollo: ['pollo_pechuga', 'pollo_muslo', 'pollo_pierna', 'pavo_pechuga'], cerdo: ['cerdo_chuleta', 'cerdo_lomo', 'cerdo_pernil', 'cerdo_costilla', 'tocino', 'jamon'], embutido: ['salchicha_res', 'chorizo_cerdo'],
    camaron: ['camaron', 'langosta'], cangrejo: ['cangrejo'], pulpo: ['pulpo'], almeja: ['almeja'], tofu: ['tofu_firme', 'tempeh'], polvo: ['proteina_suero'],
    queso: ['queso_blanco', 'queso_cottage', 'queso_mozzarella', 'queso_amarillo', 'queso_ricotta', 'queso_parmesano', 'queso_crema'], yogur: ['yogur_natural', 'yogur_griego_0', 'yogur_griego_2', 'crema_agria'],
    avena: ['avena_seca', 'avena_cocida', 'corn_flakes', 'granola'], pan: ['pan_blanco', 'pan_integral', 'pan_frances', 'pan_sin_gluten', 'bagel', 'pan_hamburguesa', 'pan_pita', 'bizcocho'], tortilla: ['tortilla_harina'],
    maiz: ['maiz', 'maiz_pelado', 'harina_maiz', 'arepa', 'tortilla_maiz', 'palomitas'], galleta: ['galleta_soda', 'galleta_arroz', 'galleta_chocolate'], pasta: ['pasta', 'pasta_integral', 'fideos_arroz'],
    granos: ['cebada', 'cuscus', 'quinoa', 'chia', 'linaza', 'ajonjoli', 'girasol'], mani: ['mani'], nuez: ['almendra', 'nuez', 'maranon', 'pistacho', 'nuez_brasil'], papa: ['papitas'],
    platano: ['platano_verde', 'platano_maduro', 'patacones', 'tajadas', 'guineo', 'platanitos'], citrico: ['naranja', 'mandarina', 'limon', 'jugo_naranja', 'maracuya'],
    manzana: ['manzana', 'pera'], uva: ['uva'], coco: ['coco', 'agua_pipa', 'leche_coco'], pina: ['pina'], mango: ['mango'], papaya: ['papaya'], sandia: ['sandia'], melon: ['melon'], fresa: ['fresa'], arandano: ['arandano'], guayaba: ['guayaba'], guanabana: ['guanabana'], kiwi: ['kiwi'], nance: ['nance'], pasas: ['datil', 'pasas'],
    lechuga: ['lechuga_romana', 'lechuga', 'espinaca', 'espinaca_cocida'], repollo: ['repollo', 'repollo_cocido'], pepino: ['pepino', 'zucchini'], cebolla: ['cebolla'], pimenton: ['pimenton_rojo', 'pimenton_verde'], zapallo: ['zapallo', 'zapallo_claro'], chayote: ['chayote'], habichuela: ['habichuela', 'okra'], esparrago: ['esparrago'], apio: ['apio'],
    berenjena: ['berenjena'], remolacha: ['remolacha'], hongos: ['hongos'], ajo: ['ajo'], tomate: ['tomate'], brocoli: ['brocoli', 'coliflor'], zanahoria: ['zanahoria', 'zanahoria_cocida'],
    aguacate: ['aguacate'], aceituna: ['aceituna'], mantequilla: ['mantequilla'], aceite: ['aceite_oliva', 'aceite_canola', 'aceite_soya', 'aceite_coco'], soya: ['salsa_soya'], crema_untar: ['mantequilla_mani'], hummus: ['hummus'], mermelada: ['mermelada'], mayonesa: ['mayonesa'], mostaza: ['mostaza'], salsa: ['ketchup', 'salsa_tomate_picante'],
    leche: ['leche_condensada'], miel: ['miel'], azucar: ['azucar', 'azucar_morena'], chocolate: ['chocolate_oscuro'], helado: ['helado'], refresco: ['soda'], cerveza: ['cerveza'], taza: ['cafe', 'te'],
    empanada: ['empanada_carne'], tamal: ['tamal_cerdo', 'tamal_maiz'], pizza: ['pizza_queso'], panqueque: ['panqueque'], plato: ['leche_soya'] // sin dibujo propio: con el del cartón parecería leche de vaca
  };
  const POR_ID = {}; Object.keys(PROPIOS).forEach(k => PROPIOS[k].forEach(id => { POR_ID[id] = k; }));

  const cual = a => POR_ID[a.id] || GRUPO[a.grupo];
  function html(a) {
    const i = ORDEN.indexOf(cual(a)), filas = ORDEN.length / COLUMNAS;
    return `<i class="ali" aria-hidden="true" style="background-position:${(i % COLUMNAS) / (COLUMNAS - 1) * 100}% ${Math.floor(i / COLUMNAS) / (filas - 1) * 100}%"></i>`;
  }
  return { ORDEN, COLUMNAS, PROPIOS, cual, html };
});
