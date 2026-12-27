/* Núcleo del generador · núcleo v2 (DEC-070). «Ejercicios que no quiero»: comprueba qué le pasa al plan con lo que el usuario excluyó.
 *
 * La preferencia elige el ejercicio y la evidencia fija el volumen: se comparan dos planes del mismo perfil, con y sin las exclusiones. No se
 * aceptan si por ellas un músculo baja de su mínimo semanal de series (DEC-014, DEC-017). Lo que ya estaba bajo el mínimo no cuenta. Con una
 * lesión declarada nunca se rechaza, sin importar qué se marcó primero: la app no obliga a conservar un ejercicio y solo avisa.
 * Lo demás que el plan pierde (un movimiento, el ejercicio directo de un músculo) lo avisa el reparto en `avisos.porExclusion`.
 *
 * Funciones puras. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../knowledge.js'), require('./catalogo.js'), require('./reparto.js'), require('./plan.js'));
  else root.CORE_V2_EXCLUSIONES = factory(root.KNOWLEDGE, root.CORE_V2_CATALOGO, root.CORE_V2_REPARTO, root.CORE_V2_PLAN);
})(typeof self !== 'undefined' ? self : this, function (K, CATALOGO, REPARTO, PLAN) {
  'use strict';
  const EPS = 1e-9;
  const n1 = x => String(Math.round(x * 10) / 10).replace('.', ',');
  const nombre = id => CATALOGO.variantePorId(id).nombre;

  // Las series que cuentan para el mínimo: las fraccionadas y, en los grupos mayores, también las directas (DEC-014). Gana la más baja.
  const seriesDe = (plan, m) => { const s = plan.semanal[m]; return REPARTO.GRUPOS_MAYORES.includes(m) ? Math.min(s.cubierto, s.directas) : s.cubierto; };

  /* { acepta, bajoMinimo: [{ musculo, antes, despues, minimo, quitar }] }. `quitar`: los ejercicios que, si se vuelven a permitir uno por uno,
   * devuelven el músculo a su mínimo; si ninguno alcanza solo, todos los excluidos que lo trabajan. */
  function revisar(perfil) {
    const base = PLAN.perfilParaReparto(perfil), n = REPARTO.normalizarPerfil(base), excluidos = n.excluidos || [];
    if (!excluidos.length) return { acepta: true, bajoMinimo: [] };
    const planCon = xs => REPARTO.generarPlan(Object.assign({}, base, { excluidos: xs }));
    const sin = planCon([]), con = planCon(excluidos);
    const cumple = (plan, m) => seriesDe(plan, m) >= plan.semanal[m].piso - EPS;
    const caen = REPARTO.MUSCULOS.filter(m => cumple(sin, m) && !cumple(con, m));
    const deUno = caen.length ? excluidos.map(id => [id, planCon(excluidos.filter(x => x !== id))]) : [];
    const bajoMinimo = caen.map(m => {
      const solos = deUno.filter(([, plan]) => cumple(plan, m)).map(([id]) => id);
      const trabajan = excluidos.filter(id => REPARTO.pesosDe(CATALOGO, id)[m]);
      return { musculo: m, antes: seriesDe(sin, m), despues: seriesDe(con, m), minimo: con.semanal[m].piso, quitar: solos.length ? solos : trabajan.length ? trabajan : excluidos, alcanzaUno: solos.length > 0 };
    });
    return { acepta: n.zonas.length > 0 || !bajoMinimo.length, bajoMinimo };
  }

  // Los errores del formulario: qué músculo falla, con los números, y qué volver a permitir. Vacío si las exclusiones se aceptan.
  function errores(perfil) {
    const r = revisar(perfil);
    return r.acepta ? [] : r.bajoMinimo.map(x => `Con lo que excluiste, ${K.MUSCLE_LABELS[x.musculo]} queda con ${n1(x.despues)} series por semana y su mínimo es ${n1(x.minimo)}. ${x.alcanzaUno ? `Vuelve a permitir ${x.quitar.length > 1 ? 'uno de estos' : 'este ejercicio'}: ${x.quitar.map(nombre).join(', ')}.` : `Vuelve a permitir algunos de estos: ${x.quitar.map(nombre).join(', ')}.`}`);
  }

  // Cada movimiento que se puede perder, en palabras.
  const MOVIMIENTO = {
    sentadilla: 'la sentadilla', bisagra: 'la bisagra de cadera', flexion_rodilla: 'la flexión de rodilla', empuje_horizontal: 'el empuje horizontal', empuje_vertical: 'el empuje vertical',
    tiron_vertical: 'el tirón vertical', tiron_horizontal: 'el tirón horizontal', extension_cadera: 'la extensión de cadera', abduccion_cadera: 'la abducción de cadera', bisagra_cadera: 'la bisagra de cadera',
  };

  // Los avisos del plan guardado: lo que se pierde y, con una lesión declarada, qué músculo queda bajo el mínimo (nunca propone entrenar con dolor).
  function avisos(plan, perfil) {
    const pierde = plan.avisos.porExclusion;
    if (!pierde) return []; // un plan sin exclusiones
    const out = [...new Set(pierde.filter(x => x.patron || x.subPatron).map(x => MOVIMIENTO[x.subPatron || x.patron]))].map(m => `Por lo que excluiste, tu plan no entrena ${m}.`);
    pierde.filter(x => x.musculo && !x.subPatron).forEach(x => out.push(`${K.MUSCLE_LABELS[x.musculo]}: sin ejercicio directo, por lo que excluiste. Solo recibe trabajo de otros ejercicios.`));
    if (plan.perfil.zonas.length) revisar(perfil).bajoMinimo.forEach(x => out.push(`${K.MUSCLE_LABELS[x.musculo]}: queda con ${n1(x.despues)} series por semana y el mínimo es ${n1(x.minimo)}, por lo que excluiste. Con una lesión no te pedimos volver a ese ejercicio: pregúntale a tu profesional qué puedes hacer en su lugar.`));
    return out;
  }

  return { revisar, errores, avisos };
});
