/* Dieta que se ajusta con los pesajes (DEC-056). Compara el ritmo real de peso (peso.js) con el previsto y PROPONE sumar o restar calorías.
 *
 * Nunca cambia nada sola: `proponer` solo lee, y `aplicar` se llama cuando el usuario confirma. El piso (gasto en reposo y 1200 kcal, DEC-061) y el déficit máximo (30 %)
 * son los de engine.js: la propuesta se calcula pasando por ellos, así que no los puede cruzar.
 *
 * Estado, en `perfil.ajusteDieta`: { kcal: lo sumado o restado a las calorías calculadas, desde: la fecha desde la que se come así, ahoraNo: la fecha en que
 * se descartó una propuesta }. No sale del dispositivo (DEC-009: `exportProfile` lo excluye). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./engine.js'), require('./peso.js'));
  else root.AJUSTE_DIETA = factory(root.ENGINE, root.PESO);
})(typeof self !== 'undefined' ? self : this, function (ENGINE, PESO) {
  'use strict';

  // El extremo bajo del 100-150 que ya decía la app (criterio propio, E4). Helms et al. 2014 (HELMS_NUT, texto completo) pone un ejemplo de 100-200 kcal, pero para sumar.
  const PASO_KCAL = 100;
  const DIAS_MINIMOS = 14; // al menos 2 semanas de pesajes (pedido de Emanuel, 2026-12-22)
  const PERDIDA_MAXIMA_PCT = 1; // por semana: el tope de 0,5-1 % de Helms et al. 2014. E4 (revisión narrativa)
  const MARGEN_SOBRE_LO_PREVISTO = 1.1; // criterio propio (E4): a quien se le previó 1 % por semana y lo cumple no se le propone comer más
  const DESVIO_MANTENIMIENTO_PCT = 0.5; // por semana: el "1 % en 2 semanas" que ya decía la app. Criterio propio (E4)
  const PESAJE_VIGENTE_DIAS = 7; // criterio propio (E4): con el último pesaje más viejo que una semana no se propone nada
  const PAUSA_AHORA_NO_DIAS = 7; // criterio propio (E4): "Ahora no" calla la propuesta una semana
  const DEFICIT_MODERADO_KCAL = 500; // NSCA 5.ª ed., p. 645, y Murphy y Koehler 2022 (doi 10.1111/sms.14075, resumen). Solo avisa: el tope sigue siendo el de engine.js
  const IMC_BAJO = 18.5; // por debajo es bajo peso (NSCA 5.ª ed., tabla 11.5): nunca se propone comer menos

  const dias = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
  const estado = perfil => Object.assign({ kcal: 0, desde: perfil.createdAt || '' }, perfil.ajusteDieta);
  const planCon = (perfil, hoy, kcal) => ENGINE.buildPlan(perfil.data, hoy, kcal);

  // Qué hacer según el ritmo, en kg por semana: 'baja' | 'sube' | null. `previsto` es la meta sin signo.
  function direccion(goal, ritmo, previsto, peso) {
    const pct = ritmo / peso * 100;
    if (goal === 'cut') return -pct > PERDIDA_MAXIMA_PCT && -ritmo > previsto * MARGEN_SOBRE_LO_PREVISTO ? 'sube' : -ritmo < previsto / 2 ? 'baja' : null;
    if (goal === 'bulk') return ritmo > previsto * 2 ? 'baja' : ritmo <= 0 ? 'sube' : null;
    return pct > DESVIO_MANTENIMIENTO_PCT ? 'baja' : -pct > DESVIO_MANTENIMIENTO_PCT ? 'sube' : null;
  }

  /* Devuelve { tipo, ritmoKg, ... }:
   *   'propuesta' { de, a, kcal, deficitAlto }: cambiar las calorías de `de` a `a`; `kcal` es el ajuste total que quedaría guardado y `deficitAlto`, el
   *     déficit que resulta si pasa de lo moderado;
   *   'tope' { de }: tocaría bajar, pero ya se está en el piso o en el déficit máximo;
   *   'tope-arriba' { de }: tocaría subir, pero en definición ya se come el gasto calculado;
   *   'sin-dieta': la app no le arma dieta por una condición de salud (DEC-061);
   *   'en-ritmo' | 'faltan-pesajes' | 'pesaje-viejo' | 'menor' (de edad) | 'bajo-peso' | 'meta' (alcanzada) | 'en-pausa' (respondió "Ahora no"). */
  function proponer(perfil, hoy) {
    const e = estado(perfil), plan = planCon(perfil, hoy, e.kcal), p = plan.input;
    const log = (perfil.log || []).filter(x => x && x.weightKg > 0 && x.date && x.date >= e.desde && x.date <= hoy);
    const fechas = log.map(x => x.date).sort();
    const tendencia = PESO.ritmo(log);
    const s = tendencia.semanas, ritmoKg = tendencia.ritmoKg;
    if (!plan.nutrition) return { tipo: 'sin-dieta', ritmoKg };
    if (p.age < 18) return { tipo: 'menor', ritmoKg };
    if (ritmoKg === null || dias(fechas[0], fechas[fechas.length - 1]) < DIAS_MINIMOS - 1) return { tipo: 'faltan-pesajes', ritmoKg };
    if (dias(fechas[fechas.length - 1], hoy) > PESAJE_VIGENTE_DIAS) return { tipo: 'pesaje-viejo', ritmoKg };
    const peso = s[s.length - 1].promedio, meta = plan.targets.targetWeight;
    // En volumen la meta sale de un techo de grasa y puede nacer por debajo del peso actual: ahí no dice nada (`delta` es lo que falta según los datos).
    if ((p.goal === 'cut' && peso <= meta) || (p.goal === 'bulk' && plan.targets.delta > 0 && peso >= meta)) return { tipo: 'meta', ritmoKg };
    const d = direccion(p.goal, ritmoKg, plan.targets.rateKg, peso);
    if (!d) return { tipo: 'en-ritmo', ritmoKg };
    if (d === 'baja' && peso / Math.pow(p.heightCm / 100, 2) < IMC_BAJO) return { tipo: 'bajo-peso', ritmoKg };
    if (e.ahoraNo && dias(e.ahoraNo, hoy) < PAUSA_AHORA_NO_DIAS) return { tipo: 'en-pausa', ritmoKg };
    // Las calorías que quedarían, después del piso, del déficit máximo y, en definición, del gasto.
    // Se parte del ajuste que hoy tiene efecto: si los datos o la fecha objetivo cambiaron, un límite puede estar tapando parte del guardado.
    const calorias = kcal => planCon(perfil, hoy, kcal).nutrition.calories, de = plan.nutrition.calories, efectivo = de - calorias(0);
    const a = calorias(efectivo + (d === 'baja' ? -PASO_KCAL : PASO_KCAL));
    // Si ya no se mueve al menos medio paso, no hay nada que proponer. Se guarda solo lo que de verdad se mueve: no se acumula un ajuste escondido.
    if (Math.abs(a - de) < PASO_KCAL / 2) return { tipo: d === 'baja' ? 'tope' : 'tope-arriba', de, ritmoKg };
    return { tipo: 'propuesta', de, a, kcal: efectivo + (a - de), ritmoKg, deficitAlto: d === 'baja' && plan.nutrition.tdee - a > DEFICIT_MODERADO_KCAL ? plan.nutrition.tdee - a : null };
  }

  // Las tres modifican `perfil.ajusteDieta` y solo se llaman con una acción del usuario.
  function aplicar(perfil, propuesta, hoy) { perfil.ajusteDieta = { kcal: propuesta.kcal, desde: hoy }; }
  function ahoraNo(perfil, hoy) { perfil.ajusteDieta = Object.assign(estado(perfil), { ahoraNo: hoy }); }
  function quitar(perfil, hoy) { perfil.ajusteDieta = { kcal: 0, desde: hoy }; }

  // Al cambiar los datos del perfil: con otro objetivo el ajuste deja de valer; si las calorías cambian un paso o más, los pesajes de antes ya no dicen cómo
  // va la dieta nueva y la cuenta de 2 semanas empieza de nuevo. `antes`: los datos anteriores.
  function alCambiarDatos(perfil, antes, hoy) {
    const e = estado(perfil), otro = ENGINE.normalizeProfile(antes).goal !== ENGINE.normalizeProfile(perfil.data).goal;
    // DEC-061: sin dieta (0) o al volver a tenerla, la cuenta también empieza de nuevo.
    const cal = data => { const n = ENGINE.buildPlan(data, hoy, e.kcal).nutrition; return n ? n.calories : 0; };
    if (otro) perfil.ajusteDieta = { kcal: 0, desde: hoy };
    else if (Math.abs(cal(perfil.data) - cal(antes)) >= PASO_KCAL) perfil.ajusteDieta = { kcal: e.kcal, desde: hoy };
  }

  return { PASO_KCAL, DIAS_MINIMOS, estado, proponer, aplicar, ahoraNo, quitar, alCambiarDatos };
});
