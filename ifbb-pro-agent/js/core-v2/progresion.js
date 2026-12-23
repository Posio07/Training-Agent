/* Núcleo del generador · núcleo v2. Sugerencia de carga por ejercicio (DEC-054): "sube a X", "repite" o "sin datos todavía".
 *
 * Aplica la regla que ya fijó DEC-048 (NSCA, regla "2 por 2") a las series registradas de cada VARIANTE:
 *   - el objetivo es el número más alto que deja sumar las repeticiones extra sin salir del rango (10 en 6-12, 13 en 8-15, 4 en el top set de 4-6):
 *     cumplir la regla es llegar al tope del rango en la última serie;
 *   - tiene que pasar en 2 sesiones seguidas de ese ejercicio, con el mismo peso y con todas las series que tocan;
 *   - se sugiere el salto más chico dentro del 2,5-10 %, así que el tren superior nunca recibe un salto grande.
 * El top set y las demás series se miran por separado, porque llevan pesos distintos.
 * Con dolor nunca se sugiere subir. Este módulo LEE las banderas de dolor.js, no las cambia. Funciones puras: no guardan ni exportan nada. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../engine.js'), require('./registro.js'), require('./catalogo.js'), require('./dolor.js'), require('./descarga.js'));
  else root.CORE_V2_PROGRESION = factory(root.ENGINE, root.CORE_V2_REGISTRO, root.CORE_V2_CATALOGO, root.CORE_V2_DOLOR, root.CORE_V2_DESCARGA);
})(typeof self !== 'undefined' ? self : this, function (ENGINE, REGISTRO, CATALOGO, DOLOR, DESCARGA) {
  'use strict';

  const valor = id => REGISTRO.valor(id);
  const round2 = v => Math.round(v * 100) / 100;
  const num = v => String(round2(v)).replace('.', ',');

  /* ---------- Barra cargada: reparto de discos por lado ----------
   * De mayor a menor entre los discos del perfil. Si no da exacto, se queda en el valor más cercano POR DEBAJO y devuelve la diferencia. */
  function platesForWeight(totalWeight, barWeight, availablePlates) {
    const perSide = (totalWeight - barWeight) / 2;
    if (!(perSide > 0)) return { plates: [], achieved: barWeight, diff: round2(totalWeight - barWeight) };
    const sorted = availablePlates.slice().sort((a, b) => b - a);
    const used = []; let remaining = perSide;
    sorted.forEach(p => { while (remaining >= p - 1e-6) { used.push(p); remaining -= p; } });
    const achieved = barWeight + used.reduce((a, b) => a + b, 0) * 2;
    return { plates: used, achieved: round2(achieved), diff: round2(totalWeight - achieved) };
  }

  /* ---------- Dolor: motivos para no subir ---------- */

  const NOMBRE_ZONA = { lumbar: 'la zona lumbar', hombro: 'el hombro', rodilla: 'la rodilla' };
  // Zonas de lesión del perfil que tienen perfil articular; las demás (codo, muñeca, cadera, tobillo) no lo tienen.
  const ZONA_DE_LESION = { shoulder: 'hombro', lower_back: 'lumbar', knee: 'rodilla' };
  // Un ejercicio "carga" una zona desde demanda media. Con "baja" no se puede cortar: todo el catálogo tiene al menos baja en las tres zonas.
  const cargaLaZona = (varianteId, zona) => ['media', 'alta'].includes((CATALOGO.perfilArticularDe(varianteId)[zona] || {}).nivel);

  // El texto de por qué no se sugiere subir en esta variante, o null. `perfil`: { data, painFlags }.
  function motivoDolor(varianteId, perfil) {
    const conDolor = (((perfil.data || {}).health || {}).injuries || []).filter(i => i.painNow).map(i => i.zone);
    const zonas = DOLOR.zonasMarcadas(perfil.painFlags || {}).concat(conDolor.map(z => ZONA_DE_LESION[z]).filter(Boolean));
    const zona = zonas.find(z => cargaLaZona(varianteId, z));
    if (zona) return `Tienes dolor marcado en ${NOMBRE_ZONA[zona]}: no subas la carga mientras siga.`;
    // Sin datos de cuánto carga cada ejercicio esa zona, no se sugiere subir en ninguno.
    if (conDolor.some(z => !ZONA_DE_LESION[z])) return 'Declaraste una lesión con dolor hoy: no subas la carga mientras siga.';
    return null;
  }

  /* ---------- La regla ---------- */

  const esTop = w => w.setType === 'top';

  // Las sesiones en las que se registró el bloque (top set o el resto) de una variante, de la más reciente a la más vieja.
  function sesionesDelBloque(workouts, varianteId, top, sesionActualId) {
    const porId = {};
    (workouts || []).filter(w => w.exerciseId === varianteId && w.sessionId !== sesionActualId && esTop(w) === top)
      .forEach(w => { (porId[w.sessionId] = porId[w.sessionId] || []).push(w); });
    return Object.values(porId).map(filas => ({
      fecha: filas[0].date || '', hora: Math.max(...filas.map(f => f.savedAt || 0)),
      filas: filas.slice().sort((a, b) => (a.setNumber || 0) - (b.setNumber || 0)),
    })).sort((a, b) => b.fecha.localeCompare(a.fecha) || b.hora - a.hora);
  }

  // Sesiones de la variante con algún dolor anotado, en cualquiera de sus series: el dolor es del ejercicio, no del top set o de los back-offs.
  const sesionesConDolor = (workouts, varianteId) => new Set((workouts || []).filter(w => w.exerciseId === varianteId && w.pain > 0).map(w => w.sessionId));

  // ¿La sesión cumple? Todas las series que tocan, y la última con el peso más alto de la sesión y con las repeticiones pedidas.
  function cumple(sesion, series, repsParaSubir) {
    const f = sesion.filas, ultima = f[f.length - 1];
    return f.length >= series && ultima.reps >= repsParaSubir && ultima.weight >= Math.max(...f.map(x => x.weight));
  }

  // El salto más chico dentro del rango de la regla. Con barra, el primer peso que se arma con los discos del perfil; sin barra la app no conoce los
  // saltos del gimnasio y redondea hacia arriba a medio kilo o libra. Devuelve { peso, tope }; `peso` null si no hay ninguno en el margen.
  function siguientePeso(peso, conBarra, datos) {
    const [minimo, maximo] = valor('PROGRESION_CARGA');
    const desde = peso * (1 + minimo / 100), tope = peso * (1 + maximo / 100);
    let sig = Math.ceil(desde * 2 - 1e-9) / 2;
    if (conBarra) {
      const barra = datos.barWeight, discos = datos.availablePlates;
      const paso = 2 * Math.min(...discos);
      sig = barra + Math.ceil((desde - barra) / paso - 1e-9) * paso;
      while (sig <= tope + 1e-9 && Math.abs(platesForWeight(sig, barra, discos).diff) > 1e-9) sig += paso;
    }
    return { peso: sig <= tope + 1e-9 ? round2(sig) : null, tope: Math.floor(tope * 2 + 1e-9) / 2 };
  }

  // `ej`: un ejercicio de SESION.ejerciciosParaSesion (id de la variante y series de hoy). `perfil`: { data, workouts, painFlags }.
  // Devuelve { estado, bloques: [{ bloque: 'top' | 'trabajo', estado, peso, titulo, texto }] }, con `estado` 'sube' | 'repite' | 'sin_datos'.
  // `hoy`: para saber si está en su semana de descarga (DEC-057), en la que el peso no sube.
  function sugerir(ej, perfil, sesionActualId, hoy) {
    const v = CATALOGO.variantePorId(ej.exerciseId);
    const equipo = ENGINE.normalizeProfile(perfil.data || {}), unidad = equipo.plateUnit; // la barra y los discos, con sus valores por defecto
    const extra = valor('PROGRESION_REPETICIONES_EXTRA'), seguidas = valor('PROGRESION_SESIONES_SEGUIDAS');
    const dolor = motivoDolor(v.id, perfil), conDolor = sesionesConDolor(perfil.workouts, v.id);
    // La última vez del ejercicio, con el bloque que sea: quien paró por dolor en el top set no tiene back-offs ese día.
    const ultima = [true, false].map(t => sesionesDelBloque(perfil.workouts, v.id, t, sesionActualId)[0]).filter(Boolean).sort((a, b) => b.fecha.localeCompare(a.fecha) || b.hora - a.hora)[0];

    function bloque(top, pesoTop) {
      const series = ej.sets.filter(s => (s.setType === 'top') === top).length;
      const nombre = top ? 'top' : 'trabajo';
      const r = (estado, peso, titulo, texto) => ({ bloque: nombre, estado, peso, titulo, texto });
      const sesiones = sesionesDelBloque(perfil.workouts, v.id, top, sesionActualId);
      if (!sesiones.length) return r('sin_datos', null, 'Sin datos todavía', 'Elige un peso con el que te sobren repeticiones. La próxima vez te digo si subes.');
      const filas = sesiones[0].filas, peso = filas[filas.length - 1].weight, parejo = filas.every(f => f.weight === peso);
      if (!(peso > 0) && !v.pesoCorporal) return r('sin_datos', null, 'Sin datos todavía', 'La última vez no anotaste el peso.');
      const repite = texto => r('repite', peso, !(peso > 0) ? 'Repite' : parejo ? `Repite ${num(peso)} ${unidad}` : 'Repite los pesos de la última vez', texto);
      if (dolor) return repite(dolor);
      if (hoy && DESCARGA.descargaActiva(perfil, hoy)) return repite('Estás en semana de descarga: mismo peso y menos series.');
      if (conDolor.has(sesionActualId)) return repite('Hoy anotaste dolor en este ejercicio.');
      if (conDolor.has(ultima.filas[0].sessionId)) return repite('La última vez anotaste dolor en este ejercicio.');
      // El vacuum y el paseo del granjero no cuentan repeticiones como los demás (DEC-048): la regla no les aplica.
      if (valor('REPETICIONES_PROPIAS')[v.patron]) return repite('Este ejercicio no lleva la regla de subir la carga.');

      const tope = (top ? valor('TOP_SET_REPETICIONES') : v.reps)[1];
      // Sesiones seguidas que cumplen, desde la última y con el mismo peso.
      let n = 0;
      while (n < seguidas && sesiones[n] && !conDolor.has(sesiones[n].filas[0].sessionId) && cumple(sesiones[n], series, tope) && sesiones[n].filas[sesiones[n].filas.length - 1].weight === peso) n++;
      if (n < seguidas) return repite(`Sube cuando hagas ${tope} repeticiones en ${series > 1 ? 'la última serie' : 'esa serie'}, ${seguidas} sesiones seguidas con el mismo peso (${tope - extra} de objetivo y ${extra} de más). Llevas ${n} de ${seguidas}.`);
      if (v.pesoCorporal) return repite('Ya cumpliste las repeticiones. Aquí no te digo cuánto subir, porque no sé si el peso que anotas es extra o de ayuda. Tú decides.');
      const s = siguientePeso(peso, v.barra, equipo);
      if (!s.peso) return repite(`Ya cumpliste las repeticiones, pero no hay un peso para subir entre ${valor('PROGRESION_CARGA').map(num).join(' y ')} %. Quédate en este.`);
      // DEC-048 (A5): un back-off pesa menos que el top set.
      if (pesoTop > 0 && s.peso >= pesoTop) return repite(`Ya cumpliste las repeticiones, pero subir lo igualaría con tu top set (${num(pesoTop)} ${unidad}). Primero sube el top set.`);
      return r('sube', s.peso, `Sube a ${num(s.peso)} ${unidad}`, `Llegaste a ${tope} repeticiones en ${seguidas} sesiones seguidas con ${num(peso)} ${unidad}. Sube si las hiciste con buena técnica y sin llegar al fallo.${v.barra ? '' : ` Si no tienes ese peso, usa el siguiente sin pasar de ${num(s.tope)} ${unidad}; si no hay, repite.`}`);
    }

    const bloques = [];
    if (ej.sets.some(s => s.setType === 'top')) bloques.push(bloque(true));
    if (ej.sets.some(s => s.setType !== 'top')) bloques.push(bloque(false, bloques.length ? bloques[0].peso : null));
    const estados = bloques.map(b => b.estado);
    return { estado: ['sube', 'repite'].find(e => estados.includes(e)) || 'sin_datos', bloques };
  }

  return { platesForWeight, siguientePeso, sugerir };
});
