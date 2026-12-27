/* Comidas de una persona: qué alimentos le sirven según sus alergias, cuánto suma lo que anota y por qué puede cambiar una proteína (DEC-063) o de la celiaquía (DEC-064). Sin pantalla ni guardado.
 *
 * Las alergias son datos de salud (DEC-009), en `perfil.data.health.alergias`:
 *   { marcadas: ['leche'], quitados: [ids que no quiere], tolerados: [ids que ya come sin problema], etiquetas: [ids cuya etiqueta ya revisó], sospecha: cree tener celiaquía y no está diagnosticada }
 * La celiaquía es una marca más, `gluten`, con una diferencia: nunca se puede «tolerar», porque el daño puede no dar síntomas.
 * Las comidas van en `perfil.platos` (su día normal) y en `perfil.diario` (cada día, js/diario.js): una lista por comida, con { id, g }. Nada de eso sale del dispositivo. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./alimentos.js'));
  else root.COMIDAS = factory(root.ALIMENTOS);
})(typeof self !== 'undefined' ? self : this, function (ALIMENTOS) {
  'use strict';

  const ALERGENOS = { leche: 'Leche', huevo: 'Huevo', pescado: 'Pescado', crustaceos: 'Camarón, langosta y cangrejo', moluscos: 'Pulpo, almejas y otros moluscos', nueces: 'Nueces y marañón', mani: 'Maní', trigo: 'Trigo', soya: 'Soya', sesamo: 'Ajonjolí' };
  const NOMBRES = Object.assign({ gluten: 'Gluten' }, ALERGENOS); // la celiaquía se marca aparte de las alergias
  const AVENA = ['avena_seca', 'avena_cocida', 'granola']; // solo la que dice «sin gluten» (ACG 2023, pp. 69-70)
  // Criterio propio (E4): de la pantalla, no de un estudio.
  const PROTEINA_MINIMA = 5; // g por 100 g para contar como fuente de proteína
  const PARTE_PROTEINA = 0.2; // de sus calorías
  const PORCION_MAXIMA_G = 400; // más que eso no se propone: nadie come 700 g de lentejas para cambiar una pechuga
  const PORCIONES_MAXIMAS = 3; // de su porción casera: seis huevos tampoco se proponen
  const PROTEINA_POR_SUGERENCIA = 40; // g: lo que cabe en una comida
  const OPCIONES = 6, POR_GRUPO = 2;
  const FALTA_MINIMA = 10; // g de proteína: con menos ya se cumplió

  const POR_ID = Object.fromEntries(ALIMENTOS.map(a => [a.id, a]));
  const VACIAS = { marcadas: [], quitados: [], tolerados: [], etiquetas: [], sospecha: false };
  const alergiasDe = data => Object.assign({}, VACIAS, data && data.health && data.health.alergias);
  const choca = (a, marcadas) => a.alergenos.filter(x => marcadas.includes(x));
  const conGluten = (a, al) => a.gluten === 'si' && al.marcadas.includes('gluten');
  // Por qué no puede comerlo: lo marcado que contiene y no ha dicho que tolera, y el gluten siempre.
  const impide = (a, al) => (al.tolerados.includes(a.id) ? [] : choca(a, al.marcadas)).concat(conGluten(a, al) ? ['gluten'] : []);
  // Lo marcado que este producto suele traer según la marca o por contacto.
  const puedeTraer = (a, al) => a.posibles.concat(a.gluten === 'revisar' ? ['gluten'] : []).filter(x => al.marcadas.includes(x));
  const hay = al => al.marcadas.length + al.quitados.length > 0;

  // Quien reacciona a unos mariscos a veces reacciona a los otros (Ruethers et al. 2018, resumen): no se quitan, pero se pregunta y no se proponen.
  const PARIENTE = { crustaceos: 'moluscos', moluscos: 'crustaceos' };
  const pariente = (a, al) => (al.tolerados.includes(a.id) ? [] : a.alergenos.map(x => PARIENTE[x]).filter(x => al.marcadas.includes(x)));
  // Lo que falta buscar en la etiqueta. Lo que ya come sin problema no se pregunta otra vez, salvo las nueces: el paquete puede traer otras.
  const porBuscar = (a, al) => al.marcadas.filter(x => x === 'nueces' || !(al.tolerados.includes(a.id) && a.alergenos.includes(x)));

  // 'no': lo tiene o lo quitó. 'pariente': es de una familia que a veces da la misma reacción. 'etiqueta': puede traerlo y falta que revise el producto. 'si': sin problema conocido.
  function estado(a, al) {
    if (al.quitados.includes(a.id)) return 'no';
    if (impide(a, al).length) return 'no';
    if (pariente(a, al).length) return 'pariente';
    return porBuscar(a, al).length && a.revisarEtiqueta && !al.etiquetas.includes(a.id) ? 'etiqueta' : 'si';
  }
  // Marcar o quitar un alérgeno. Con uno nuevo se pierden las etiquetas revisadas (se leyeron buscando otra cosa) y lo tolerado que lo contenga.
  function marcar(al, alergeno, si) {
    const r = Object.assign({}, al, { marcadas: al.marcadas.filter(x => x !== alergeno).concat(si ? [alergeno] : []) });
    if (si && !al.marcadas.includes(alergeno)) { r.etiquetas = []; r.tolerados = al.tolerados.filter(id => POR_ID[id] && !POR_ID[id].alergenos.some(x => x === alergeno || PARIENTE[x] === alergeno)); }
    return r;
  }
  const alternar = (al, lista, id, si) => Object.assign({}, al, { [lista]: al[lista].filter(x => x !== id).concat(si ? [id] : []) });

  const de = (a, g) => ({ kcal: a.kcal * g / 100, proteina: a.proteina * g / 100, carbohidrato: a.carbohidrato * g / 100, grasa: a.grasa * g / 100 });
  function sumar(items) {
    const t = { kcal: 0, proteina: 0, carbohidrato: 0, grasa: 0 };
    items.forEach(i => { const a = POR_ID[i.id]; if (a) { const x = de(a, i.g); Object.keys(t).forEach(k => { t[k] += x[k]; }); } });
    return t;
  }

  const FUENTES = ['carnes', 'pescados', 'huevos', 'lacteos', 'legumbres'];
  const esProteina = a => FUENTES.includes(a.grupo) && a.proteina >= PROTEINA_MINIMA && a.proteina * 4 >= a.kcal * PARTE_PROTEINA;
  const aCinco = g => Math.max(5, Math.round(g / 5) * 5);

  // Fuentes que dan `gramos` de proteína: [{ a, g, kcal }]. Primero las que se sugieren antes y, dentro de ellas, las de menos cambio en calorías.
  function opciones(gramos, al, { menos, kcal } = {}) {
    const lista = ALIMENTOS.filter(a => esProteina(a) && a.sugerir !== 'no' && a.estado !== 'crudo' && a.id !== menos && estado(a, al) === 'si')
      .map(a => { const g = aCinco(gramos / a.proteina * 100); return { a, g, kcal: de(a, g).kcal }; }).filter(o => o.g <= PORCION_MAXIMA_G && o.g <= o.a.porcionG * PORCIONES_MAXIMAS);
    const lejos = o => (kcal == null ? o.kcal : Math.abs(o.kcal - kcal)), cuenta = {};
    lista.sort((x, y) => (x.a.sugerir === 'primero' ? 0 : 1) - (y.a.sugerir === 'primero' ? 0 : 1) || lejos(x) - lejos(y) || x.a.id.localeCompare(y.a.id));
    return lista.filter(o => { cuenta[o.a.grupo] = (cuenta[o.a.grupo] || 0) + 1; return cuenta[o.a.grupo] <= POR_GRUPO; }).slice(0, OPCIONES);
  }
  function cambios(item, al) {
    const a = POR_ID[item.id]; if (!a || !esProteina(a)) return [];
    const x = de(a, item.g);
    return opciones(x.proteina, al, { menos: a.id, kcal: x.kcal }).map(o => Object.assign(o, { difKcal: o.kcal - x.kcal }));
  }
  const paraCompletar = (falta, al) => (falta < FALTA_MINIMA ? [] : opciones(Math.min(falta, PROTEINA_POR_SUGERENCIA), al));

  // Lo que ya anotó en las otras comidas, con la cantidad que le puso (DEC-065); si está en varias, la de la última. Pasa por las mismas preguntas que un alimento nuevo.
  // `otros` (DEC-072): lo de otros días, que va después de lo del día.
  function usados(platos, c, al, otros) {
    const vistos = {}, aqui = ((platos || [])[c] || []).map(i => i.id), ver = it => { const a = POR_ID[it.id]; if (a && !aqui.includes(it.id) && estado(a, al) !== 'no') vistos[it.id] = { a, g: it.g, kcal: de(a, it.g).kcal }; };
    (platos || []).forEach((l, i) => { if (i !== c) (l || []).forEach(ver); }); (otros || []).forEach(ver);
    return Object.values(vistos).slice(0, OPCIONES);
  }
  // Al copiar una comida solo pasa lo que hoy se puede comer sin preguntar nada. `revisar` se puede agregar a mano, tras la pregunta; `no`, no: tiene lo que marcó o lo quitó.
  function copiables(items, al) {
    const l = items.filter(it => POR_ID[it.id]), con = (...e) => l.filter(it => e.includes(estado(POR_ID[it.id], al)));
    return { van: con('si').map(it => ({ id: it.id, g: it.g })), revisar: con('etiqueta', 'pariente'), no: con('no') };
  }

  const llano = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const INDICE = ALIMENTOS.map(a => ({ a, nombre: llano(a.nombre), todo: llano([a.nombre].concat(a.otrosNombres).join(' ')) }));
  // Lo que se puede anotar: todo menos lo que quitó o lo que contiene su alérgeno.
  function buscar(texto, al, max) {
    const q = llano(texto).trim().split(/\s+/).filter(Boolean); if (!q.length) return [];
    return INDICE.filter(x => q.every(w => (' ' + x.todo).includes(' ' + w)) && estado(x.a, al) !== 'no').sort((x, y) => (x.nombre.startsWith(q[0]) ? 0 : 1) - (y.nombre.startsWith(q[0]) ? 0 : 1)).slice(0, max || 12).map(x => x.a);
  }

  const esPescado = i => !!POR_ID[i.id] && POR_ID[i.id].grupo === 'pescados';
  return { ALERGENOS, NOMBRES, AVENA, POR_ID, impide, puedeTraer, conGluten, alergiasDe, hay, estado, choca, pariente, porBuscar, marcar, alternar, de, sumar, esProteina, esPescado, cambios, paraCompletar, usados, copiables, buscar, PORCION_MAXIMA_G, FALTA_MINIMA };
});
