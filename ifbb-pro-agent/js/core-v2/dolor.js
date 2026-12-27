/* Núcleo del generador · núcleo v2 (B-039, paso 3.4). Conectado a la app en el corte
 * (docs/specs/validador-fase3.md, A5 y A6; DEC-009, DEC-034, DEC-073).
 *
 * Reglas que dependen de lo que se registra durante la sesión, como funciones puras:
 *   - A5, back-off válido: un back-off pesa menos que el top set de esa sesión; si pesa igual o más, se guarda como serie de trabajo (DEC-048).
 *   - A6, bandera de dolor por zona (lumbar, hombro, rodilla) con escala 0-10 y las tres condiciones del modelo de Silbernagel 2007 (DEC-073): no pasar
 *     del umbral, que a la mañana siguiente haya vuelto a como estaba y que no suba de una semana a la otra. Si falla una, la zona queda marcada.
 *     Se desmarca con una sesión POSTERIOR que trabaje la zona sin pasarse y que a la mañana siguiente haya cedido. Sin respuesta, la marca sigue.
 *     Con la zona marcada, los ejercicios de demanda alta en esa zona no reciben top set ni progresión de carga, y se propone cambiarlos por
 *     variantes de demanda menor del mismo patrón, con confirmación del usuario (nunca se cambia solo).
 * El dolor por serie no sale del dispositivo (DEC-009): estas funciones no lo exportan ni lo guardan; el llamador decide dónde vive. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./registro.js'), require('./catalogo.js'), require('./sesion.js'));
  else root.CORE_V2_DOLOR = factory(root.CORE_V2_REGISTRO, root.CORE_V2_CATALOGO, root.CORE_V2_SESION);
})(typeof self !== 'undefined' ? self : this, function (REGISTRO, CATALOGO, SESION) {
  'use strict';

  const valor = id => REGISTRO.valor(id);
  const ZONAS = ['lumbar', 'hombro', 'rodilla'];
  const ETIQUETA_ZONA = { lumbar: 'la zona lumbar', hombro: 'el hombro', rodilla: 'la rodilla' };
  const NIVELES = ['ninguna', 'baja', 'media', 'alta'];
  const ORDEN_NIVEL = NIVELES.reduce((o, n, i) => Object.assign(o, { [n]: i }), {});

  /* ---------- A5: back-off válido ---------- */

  // Un back-off es válido si pesa menos que el top set (DEC-048: sale el 90 % fijo de DEC-002, que no tenía fuente).
  function clasificarBackoff(pesoBackoff, pesoTopSet) {
    const valida = !(pesoTopSet > 0) || !(pesoBackoff > 0) || pesoBackoff < pesoTopSet;
    return { valida, tipo: valida ? 'backoff' : 'normal' };
  }

  // Las series registradas de UN ejercicio en UNA sesión: los back-offs que pesan lo mismo o más que el top set pasan a serie de trabajo (`normal`) y
  // el aviso lo dice. No muta las filas recibidas. Sin top set en la sesión no hay con qué comparar y no cambia nada.
  function corregirBackoffs(filas) {
    const tops = (filas || []).filter(f => f.setType === 'top' && f.weight > 0).map(f => f.weight);
    const top = tops.length ? Math.max(...tops) : 0;
    const avisos = [];
    const out = (filas || []).map(f => {
      if (f.setType !== 'backoff' || !top) return f;
      const c = clasificarBackoff(f.weight, top);
      if (c.valida) return f;
      avisos.push({ regla: 'A5', setNumber: f.setNumber, texto: `Un back-off va con menos peso que el top set (${top}); esta serie pesa ${f.weight} y se guarda como serie de trabajo.` });
      return Object.assign({}, f, { setType: 'normal' });
    });
    return { filas: out, avisos };
  }

  /* ---------- A6: bandera de dolor por zona ---------- */

  // El registro de una zona: { marcada, motivo, marcadaEn, preguntada, lecturas: [{ sesionId, fecha, maximo, cedio, trabajo }] }.
  //   `motivo`: 'umbral' | 'manana' | 'semana'. `marcadaEn`: la sesión que la marcó; hace falta otra para desmarcar. `preguntada`: el día del «Ahora no».
  //   `maximo` null: trabajó la zona marcada y no anotó dolor (no se supone que fue 0). `cedio`: true, false o null (sin respuesta).
  //   `trabajo`: la sesión terminó con series hechas que trabajan la zona. Solo una así puede quitar la marca; para marcar, cuenta cualquiera.
  const SEMANA = valor('DIAS_SEMANA'); // se guardan las lecturas de esta semana y la anterior
  const dias = (desde, hasta) => Math.round((Date.parse(hasta) - Date.parse(desde)) / 86400000);
  // Una lectura con fecha futura (el teléfono cambió de fecha hacia atrás) se conserva: si fue la que marcó, tiene que seguir contando.
  const vigentes = (rec, hoy) => ((rec && rec.lecturas) || []).filter(l => dias(l.fecha, hoy) < 2 * SEMANA).map(l => Object.assign({}, l));
  const copiar = (rec, hoy) => ({ marcada: !!(rec && rec.marcada), motivo: (rec && rec.motivo) || null, marcadaEn: (rec && rec.marcadaEn) || null, preguntada: (rec && rec.preguntada) || null, lecturas: vigentes(rec, hoy) });
  const marcar = (sig, motivo, sesionId) => Object.assign(sig, { marcada: true, motivo, marcadaEn: sesionId });

  // Registra una lectura de dolor (0-10) en el registro de una zona y devuelve el registro nuevo (no muta el anterior). De cada sesión cuenta el máximo.
  // `dolor` null: trabajó la zona y no anotó nada.
  function aplicarLectura(rec, dolor, sesionId, hoy) {
    const sig = copiar(rec, hoy);
    let l = sig.lecturas.find(x => x.sesionId === sesionId);
    if (!l) { l = { sesionId, fecha: hoy, maximo: null, cedio: null, trabajo: false }; sig.lecturas.push(l); }
    if (dolor == null) return sig;
    l.fecha = hoy; l.cedio = null; // una sesión reanudada con dolor nuevo se vuelve a preguntar: lo que respondió antes ya no vale
    l.maximo = Math.max(l.maximo == null ? 0 : l.maximo, dolor);
    // «No subir de una semana a la otra»: contra el máximo de la semana anterior. Sin nada anotado en ella no hay con qué comparar.
    const antes = sig.lecturas.filter(x => x.maximo != null && dias(x.fecha, hoy) >= SEMANA).map(x => x.maximo);
    if (l.maximo > valor('UMBRAL_DOLOR_BANDERA')) marcar(sig, 'umbral', sesionId);
    else if (antes.length && l.maximo >= valor('DOLOR_ACEPTABLE_DESDE') && l.maximo > Math.max(...antes)) marcar(sig, 'semana', sesionId);
    return sig;
  }

  // Las banderas de todas las zonas (`{ lumbar: registro, ... }`) con una lectura nueva. `lectura`: { zona, dolor }. No muta lo recibido.
  function registrarDolor(banderas, lectura, sesionId, hoy) {
    if (!ZONAS.includes(lectura.zona)) throw new Error('Zona inválida: ' + lectura.zona);
    return Object.assign({}, banderas, { [lectura.zona]: aplicarLectura((banderas || {})[lectura.zona], lectura.dolor, sesionId, hoy) });
  }

  // Al terminar una sesión: en qué zonas trabajó de verdad (algún ejercicio de demanda media o alta con series hechas). Una zona MARCADA que trabajó sin
  // dolor anotado también queda con su lectura, para preguntar a la mañana siguiente: sin esto, quien ya no siente dolor nunca podría quitar la marca.
  // `variantes`: ids con series hechas.
  function cerrarSesion(banderas, variantes, sesionId, hoy, catalogo) {
    const cat = catalogo || CATALOGO, out = Object.assign({}, banderas);
    ZONAS.filter(z => out[z]).forEach(z => {
      const trabajo = variantes.some(id => ORDEN_NIVEL[nivelEn(cat, id, z)] >= ORDEN_NIVEL.media), es = l => l.sesionId === sesionId;
      if (!trabajo || (!out[z].marcada && !(out[z].lecturas || []).some(es))) return;
      const sig = (out[z].lecturas || []).some(es) ? copiar(out[z], hoy) : aplicarLectura(out[z], null, sesionId, hoy);
      sig.lecturas.filter(es).forEach(l => { l.trabajo = true; });
      out[z] = sig;
    });
    return out;
  }

  // La lectura de una zona que falta preguntar, o null: la última sin respuesta que lo amerite, desde el día siguiente. Una respuesta cierra también lo
  // anterior a ella. Amerita la que llegó a doler (DOLOR_ACEPTABLE_DESDE) y, con la zona marcada, la que la trabajó. `enCurso`: la sesión sin terminar, que no se pregunta.
  function pendiente(rec, hoy, enCurso) {
    const ls = vigentes(rec, hoy), ultima = ls.map(l => l.cedio != null).lastIndexOf(true);
    return ls.slice(ultima + 1).filter(l => l.sesionId !== enCurso && dias(l.fecha, hoy) >= 1 && (l.maximo >= valor('DOLOR_ACEPTABLE_DESDE') || (rec.marcada && l.trabajo))).pop() || null;
  }
  // Lo que falta preguntar hoy: [{ zona, sesionId, fecha, maximo }]. No más si hoy ya dijo «Ahora no».
  function preguntasDeHoy(banderas, hoy, enCurso) {
    return ZONAS.map(zona => {
      const rec = (banderas || {})[zona], l = rec && rec.preguntada !== hoy ? pendiente(rec, hoy, enCurso) : null;
      return l && { zona, sesionId: l.sesionId, fecha: l.fecha, maximo: l.maximo };
    }).filter(Boolean);
  }

  // La respuesta a «¿ya había vuelto a como estaba antes de entrenar?» por la sesión que se preguntó. `cedio` null: «Ahora no», que no cambia la marca.
  // No muta lo recibido.
  function responder(banderas, zona, sesionId, cedio, hoy) {
    const sig = copiar((banderas || {})[zona], hoy), lugar = id => sig.lecturas.findIndex(x => x.sesionId === id), l = sig.lecturas[lugar(sesionId)];
    if (!l || cedio == null) sig.preguntada = hoy;
    else {
      l.cedio = cedio;
      // Puede responder por una sesión anterior a la que marcó: esa no quita la marca ni la mueve hacia atrás. Si la que marcó ya no está en las lecturas
      // (venció, o la marca es del formato anterior), cualquiera de las que quedan es posterior.
      const posterior = lugar(sesionId) > lugar(sig.marcadaEn);
      if (!cedio) { if (!sig.marcada || posterior) marcar(sig, 'manana', l.sesionId); }
      else if (sig.marcada && posterior && l.trabajo && !(l.maximo > valor('UMBRAL_DOLOR_BANDERA'))) Object.assign(sig, { marcada: false, motivo: null, marcadaEn: null });
    }
    return Object.assign({}, banderas, { [zona]: sig });
  }

  // Qué hacer si sigue. Lo de urgencia en la espalda son señales de cauda equina (NHS Lothian 2024; Todd 2025).
  const consejo = zona => 'Si sigue o empeora, consulta a un médico o fisioterapeuta.' + (zona === 'lumbar' ? ' Ve a urgencias si pierdes fuerza en las piernas, se te duerme la zona de la entrepierna o cambia tu control para orinar o evacuar.' : '');

  const zonasMarcadas = banderas => ZONAS.filter(z => banderas && banderas[z] && banderas[z].marcada);

  const nivelEn = (cat, varianteId, zona) => ((cat.perfilArticularDe(varianteId)[zona] || {}).nivel) || 'ninguna';

  // Qué cambia en una sesión con zonas marcadas. Por cada ejercicio de demanda ALTA en una zona marcada: sin top set y sin progresión de
  // carga mientras siga marcada (DEC-009) y la lista de variantes de demanda menor del mismo patrón (habilitadas para el perfil y que no
  // están ya en la sesión), de menor a mayor demanda. Siempre `requiereConfirmacion`: la app propone, el usuario decide.
  function restriccionesPorDolor(planSesion, banderas, perfil, catalogo) {
    const cat = catalogo || CATALOGO;
    const marcadas = zonasMarcadas(banderas);
    const enSesion = new Set(planSesion.ejercicios.map(e => e.varianteId));
    const out = [];
    planSesion.ejercicios.forEach((e, indice) => {
      marcadas.forEach(zona => {
        if (nivelEn(cat, e.varianteId, zona) !== 'alta') return;
        const sustituciones = cat.VARIANTES
          .filter(v => v.patron === e.patron && v.id !== e.varianteId && !enSesion.has(v.id) && SESION.habilitada(v, perfil, cat) && ORDEN_NIVEL[nivelEn(cat, v.id, zona)] < ORDEN_NIVEL.alta)
          .map(v => ({ varianteId: v.id, nombre: v.nombre, nivel: nivelEn(cat, v.id, zona) }))
          .sort((a, b) => ORDEN_NIVEL[a.nivel] - ORDEN_NIVEL[b.nivel]);
        out.push({
          indice, varianteId: e.varianteId, zona, sinTopSet: true, sinProgresion: true, sustituciones, requiereConfirmacion: true,
          texto: `Tienes marcado dolor en ${ETIQUETA_ZONA[zona]}: ${e.nombre} exige mucho a esa zona. ${sustituciones.length ? 'Te propongo cambiarlo por una variante más suave; tú decides.' : 'No hay una variante más suave disponible: puedes saltarlo o bajar la carga.'}`,
        });
      });
    });
    return out;
  }

  return { ZONAS, clasificarBackoff, corregirBackoffs, aplicarLectura, registrarDolor, cerrarSesion, preguntasDeHoy, responder, consejo, zonasMarcadas, restriccionesPorDolor };
});
