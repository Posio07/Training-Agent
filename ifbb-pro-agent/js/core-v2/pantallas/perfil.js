/* Núcleo del generador · núcleo v2 (B-039, paso 3.6). Pantalla de PERFIL (la pestaña Datos de la app): el formulario (viene de `renderData` de `app.js`,
 * que el corte borró) con los campos nuevos (tiempo disponible por sesión y por día, ejercicios prioritarios) y la lectura de sus
 * campos como funciones puras.
 *
 * El perfil guarda, además de lo que ya normaliza el motor (`ENGINE.normalizeProfile`), `tiempoDisponibleMin` (general), `tiempoPorDia`
 * ({ día: min }), `prioritarios` y, si hay, `excluidos` (ids de variantes, DEC-070); `core-v2/plan.js` los lee tal cual. La aceptación de sesiones largas (DEC-016) ya no
 * vive en el perfil: está en el plan guardado. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../../knowledge.js'), require('../../engine.js'), require('../registro.js'), require('../catalogo.js'), require('./comun.js'), require('../exclusiones.js'));
  else root.CORE_V2_PERFIL = factory(root.KNOWLEDGE, root.ENGINE, root.CORE_V2_REGISTRO, root.CORE_V2_CATALOGO, root.CORE_V2_COMUN, root.CORE_V2_EXCLUSIONES);
})(typeof self !== 'undefined' ? self : this, function (K, ENGINE, REGISTRO, CATALOGO, COMUN, EXCLUSIONES) {
  'use strict';
  const { esc, n1 } = COMUN;
  const [DIAS_MIN, DIAS_MAX] = REGISTRO.valor('DIAS_POR_SEMANA');
  const rangoDias = nivel => REGISTRO.valor('DIAS_RECOMENDADOS_POR_NIVEL')[nivel].join('-');

  function platesCheckboxes(unit, selected) {
    const canon = unit === 'lb' ? K.PLATES_LB : K.PLATES_KG;
    const sel = Array.isArray(selected) && selected.length ? selected.map(Number) : canon;
    return canon.map(p => `<label class="check"><input type="checkbox" name="availablePlates" value="${p}" ${sel.includes(p) ? 'checked' : ''}> ${String(p).replace('.', ',')} ${unit}</label>`).join('');
  }

  /* DEC-009: una fila por zona de lesión, con el diagnóstico y el dolor
   * actual ocultos hasta marcar la zona (JS, puramente visual: lo que
   * decide qué cuenta es normalizeHealth en engine.js). */
  function injuryZoneRow(zone, label, inj) {
    const checked = !!inj;
    // Nota: no usar `hidden` + estilo inline `display` en el mismo
    // elemento. El estilo inline siempre le gana a la regla [hidden] de
    // la hoja del navegador, así que quedaría visible igual. El propio
    // display inline (none/flex) es lo único que hace falta.
    return `<div class="injury-zone" data-zone="${zone}">
      <label class="check"><input type="checkbox" name="injuryZones" value="${zone}" class="injury-toggle" ${checked ? 'checked' : ''}> ${esc(label)}</label>
      <div class="injury-sub" style="display:${checked ? 'flex' : 'none'}">
        <label class="check"><input type="checkbox" name="injuryDiagnosed" value="${zone}" ${inj && inj.diagnosed ? 'checked' : ''}> Diagnóstico profesional</label>
        <label class="check"><input type="checkbox" name="injuryPainNow" value="${zone}" ${inj && inj.painNow ? 'checked' : ''}> Dolor actualmente</label>
        ${inj && inj.clearanceDate ? `<span class="nota">Autorización profesional registrada el ${esc(inj.clearanceDate)}</span>` : ''}
      </div>
    </div>`;
  }


  // Variantes que el usuario puede pedir como prioritarias: las del catálogo que aportan volumen (sin los funcionales de la bandera).
  const prioritariasPosibles = () => CATALOGO.VARIANTES.filter(v => !v.habilitaPor && !v.sinAporte);
  function opcionesPrioritarios(sel) {
    const porPatron = {};
    prioritariasPosibles().forEach(v => { (porPatron[v.patron] = porPatron[v.patron] || []).push(v); });
    return Object.keys(porPatron).map(p => `<optgroup label="${esc((CATALOGO.patronPorId(p) || { nombre: p }).nombre)}">${porPatron[p].map(v => `<option value="${esc(v.id)}" ${v.id === sel ? 'selected' : ''}>${esc(v.nombre)}</option>`).join('')}</optgroup>`).join('');
  }

  // DEC-070: todo el catálogo, funcionales incluidos, en casillas por patrón.
  function casillasExcluidos(sel) {
    const elegidos = new Set(sel || []);
    return CATALOGO.PATRONES.map(p => [p, CATALOGO.variantesDePatron(p.id)]).filter(([, vs]) => vs.length)
      .map(([p, vs]) => `<div role="group" aria-label="${esc(p.nombre)}"><p class="fuerte">${esc(p.nombre)}</p>${vs.map(v => `<label class="check"><input type="checkbox" name="excluidos" value="${esc(v.id)}" ${elegidos.has(v.id) ? 'checked' : ''}> ${esc(v.nombre)}</label>`).join('')}</div>`).join('');
  }

  const PERFIL_NUEVO = { sex: 'M', activity: 'moderate', level: 'intermediate', daysPerWeek: 4, goal: 'cut', division: 'classic_m' };

  // El formulario. `editing`: el perfil guardado ({ data }) o null para un perfil nuevo.
  function htmlPerfil(editing) {
    const d = editing ? editing.data : PERFIL_NUEVO;
    const opt = (list, val, fmt) => list.map(x => `<option value="${esc(fmt ? fmt(x).v : x.id)}" ${(fmt ? fmt(x).v : x.id) === val ? 'selected' : ''}>${esc(fmt ? fmt(x).l : x.label)}</option>`).join('');
    const divisions = Object.values(K.DIVISIONS);
    // DEC-009: estructura por defecto si el perfil todavía no tiene datos de salud.
    const h = Object.assign({ screening: {}, diabetes: { type: 'none' }, injuries: [] }, d.health || {});
    h.screening = h.screening || {};
    const injuriesByZone = {};
    (h.injuries || []).forEach(inj => { injuriesByZone[inj.zone] = inj; });
    const dieta = h.diet || {}; // DEC-061
    const hasHealthData = ENGINE.healthHasContent(h);
    return `
      <form id="form" novalidate>
        <div class="card accent">
          <h2>${editing ? 'Editar datos' : 'Nuevo perfil'}</h2>
          <p class="muted">Mientras más datos reales pongas, más preciso será el plan. Los campos con * son obligatorios.</p>
        </div>
        <fieldset>
          <legend>Persona</legend>
          <label>Nombre del perfil *</label>
          <input name="name" value="${esc(d.name || '')}" placeholder="Ej. Óscar · Prep 2027" required>
          <div class="row3">
            <div><label>Sexo *</label><select name="sex" id="sex"><option value="M" ${d.sex === 'M' ? 'selected' : ''}>Hombre</option><option value="F" ${d.sex === 'F' ? 'selected' : ''}>Mujer</option></select></div>
            <div><label>Edad *</label><input name="age" type="number" inputmode="numeric" min="14" max="90" value="${esc(d.age || '')}"></div>
            <div><label>Estatura (cm) *</label><input name="heightCm" type="number" inputmode="decimal" step="0.5" value="${esc(d.heightCm || '')}"></div>
          </div>
          <div class="row2">
            <div><label>Peso (kg) *</label><input name="weightKg" type="number" inputmode="decimal" step="0.1" value="${esc(d.weightKg || '')}"></div>
            <div data-solo-adulto><label>% grasa medido (si lo sabes)</label><input name="bodyFatPct" type="number" inputmode="decimal" step="0.1" value="${esc(d.bodyFatPct || '')}" placeholder="DXA, plicometría…"></div>
          </div>
          <p class="help" data-solo-adulto>Si no tienes % de grasa medido, rellena las circunferencias y se estimará con el método de la US Navy (±3-4 %).</p>
          <div class="row3">
            <div><label>Cuello (cm)</label><input name="neckCm" type="number" inputmode="decimal" step="0.5" value="${esc(d.neckCm || '')}"></div>
            <div><label>Cintura (cm)</label><input name="waistCm" type="number" inputmode="decimal" step="0.5" value="${esc(d.waistCm || '')}"></div>
            <div><label>Cadera (cm)</label><input name="hipCm" type="number" inputmode="decimal" step="0.5" value="${esc(d.hipCm || '')}" placeholder="mujeres"></div>
          </div>
          <p class="help">Cintura: a la altura del ombligo (hombres) o en el punto más estrecho (mujeres). Cuello: justo bajo la laringe. Cadera: en el punto más ancho.</p>
        </fieldset>
        <fieldset>
          <legend>Actividad y experiencia</legend>
          <label>Actividad diaria *</label>
          <select name="activity">${opt(K.ACTIVITY, d.activity)}</select>
          <label>Experiencia en entrenamiento de fuerza *</label>
          <select name="level">
            <option value="novice" ${d.level === 'novice' ? 'selected' : ''}>Principiante (&lt; 1 año seguido)</option>
            <option value="intermediate" ${d.level === 'intermediate' ? 'selected' : ''}>Intermedio (1-4 años)</option>
            <option value="advanced" ${d.level === 'advanced' ? 'selected' : ''}>Avanzado (&gt; 4 años o competidor)</option>
          </select>
          <label>Días de entrenamiento por semana *</label>
          <select name="daysPerWeek">${Array.from({ length: DIAS_MAX - DIAS_MIN + 1 }, (_, i) => DIAS_MIN + i).map(n => `<option value="${n}" ${Number(d.daysPerWeek) === n ? 'selected' : ''}>${n} días</option>`).join('')}</select>
          <p class="help">Orientación según tu experiencia: principiante ${rangoDias('novice')}, intermedio ${rangoDias('intermediate')} y avanzado ${rangoDias('advanced')} días. Tú decides: con menos días, sesiones más completas. Con 2, deja al menos un día de descanso entre ellos.</p>
          <label>Grupos musculares rezagados (opcional)</label>
          <p class="help">Reciben un 25 % más de series que el resto, por encima incluso del recorte que les tocaría por tu división.</p>
          <div class="check-grid">${Object.entries(K.MUSCLE_LABELS).map(([id, label]) => `<label class="check"><input type="checkbox" name="laggingMuscles" value="${id}" ${(d.laggingMuscles || []).includes(id) ? 'checked' : ''}> ${esc(label)}</label>`).join('')}</div>
        </fieldset>
        <fieldset>
          <legend>Tiempo y ejercicios prioritarios</legend>
          <label for="tiempoDisponibleMin">Tiempo disponible por sesión (min)</label>
          <input id="tiempoDisponibleMin" name="tiempoDisponibleMin" type="number" inputmode="numeric" min="1" step="5" value="${esc(d.tiempoDisponibleMin || '')}" placeholder="${REGISTRO.valor('TIEMPO_DISPONIBLE_POR_DEFECTO_MIN')}">
          <p class="help">Es la capacidad de cada sesión: el plan reparte las series para que entren en este tiempo. Vacío usa ${REGISTRO.valor('TIEMPO_DISPONIBLE_POR_DEFECTO_MIN')} min.</p>
          <details class="card"><summary>Cambiarlo en algunos días</summary>
            <div class="row3" id="tiempo-por-dia">${[0, 1, 2, 3, 4, 5].map(i => `<div data-dia="${i}" ${i < (Number(d.daysPerWeek) || 4) ? '' : 'hidden'}><label for="tiempoDia_${i}">Día ${i + 1} (min)</label><input id="tiempoDia_${i}" name="tiempoDia_${i}" type="number" inputmode="numeric" min="1" step="5" value="${esc((d.tiempoPorDia || {})[i] || '')}" placeholder="general"></div>`).join('')}</div>
          </details>
          <label>Ejercicios prioritarios (hasta ${REGISTRO.valor('MAX_EJERCICIOS_PRIORITARIOS')}, opcional)</label>
          <p class="help">Entran fijos en los días cuyo tipo de sesión incluye su patrón, antes de repartir el resto. Si una lesión declarada lo contraindica, la seguridad gana y el plan te avisa.</p>
          <div class="stack">${Array.from({ length: REGISTRO.valor('MAX_EJERCICIOS_PRIORITARIOS') }, (_, i) => `<select name="prioritarios" aria-label="Ejercicio prioritario ${i + 1}"><option value="">—</option>${opcionesPrioritarios((d.prioritarios || [])[i])}</select>`).join('')}</div>
          <details class="card" id="excluidos"><summary>Ejercicios que no quiero (opcional)${(d.excluidos || []).length ? `: ${d.excluidos.length}` : ''}</summary>
            <p class="help">El plan nunca los usa. Si por eso un músculo baja de su mínimo de series por semana, te avisamos cuál volver a permitir. No es para lesiones: esas van en Salud.</p>
            ${casillasExcluidos(d.excluidos)}
          </details>
        </fieldset>
        <fieldset>
          <legend>Objetivo</legend>
          <label>División IFBB Pro League *</label>
          <select name="division" id="division">${opt(divisions.filter(x => x.sex === d.sex), d.division)}</select>
          <p class="help" id="division-help"></p>
          <label>Fase *</label>
          <select name="goal">
            <option value="cut" ${d.goal === 'cut' ? 'selected' : ''}>Definición / preparación (perder grasa)</option>
            <option value="bulk" ${d.goal === 'bulk' ? 'selected' : ''}>Volumen / off-season (ganar músculo)</option>
            <option value="maintain" ${d.goal === 'maintain' ? 'selected' : ''}>Mantenimiento / recomposición</option>
          </select>
          <p class="help" id="nota-menor" hidden>Con menos de 18 años la app no te propone comer menos de lo que gastas, ni metas de peso o de grasa.</p>
          <div class="row2">
            <div data-solo-adulto><label>Fecha objetivo (opcional)</label><input name="targetDate" type="date" max="9999-12-31" value="${esc(d.targetDate || '')}"></div>
            <div data-solo-adulto><label>% grasa objetivo (opcional)</label><input name="targetBf" type="number" inputmode="decimal" step="0.5" value="${esc(d.targetBf || '')}" placeholder="auto según división"></div>
          </div>
          <div id="classic-wrap" ${d.division === 'classic_m' ? '' : 'hidden'}>
            <label>Límite oficial Classic Physique para tu estatura (lb, opcional)</label>
            <input name="classicLimitLb" type="number" inputmode="numeric" value="${esc(d.classicLimitLb || '')}" placeholder="Deja vacío para usar la tabla orientativa">
            <p class="help">La tabla incluida es la de agosto de 2023 y no pudo verificarse contra el reglamento vigente. Si conoces el límite actual, escríbelo aquí.</p>
          </div>
          <label class="check"><input type="checkbox" name="healthGoal" ${d.healthGoal ? 'checked' : ''}> Priorizar salud/funcional sobre estética</label>
          <p class="help">Suma sentadilla búlgara, step-up con carga y paseo del granjero en los días que entrenan cuádriceps.</p>
          <label class="check"><input type="checkbox" name="barbellRow" ${d.barbellRow ? 'checked' : ''}> Incluir remo con barra</label>
          <p class="help">Por defecto el remo del plan es con apoyo de pecho, que carga menos la espalda baja. No hay estudios que muestren más hipertrofia de espalda con el remo con barra. Si lo incluyes, el plan puede avisarte cuando junte dos ejercicios de mucha demanda lumbar en un día.</p>
        </fieldset>
        <fieldset>
          <legend>Dieta</legend>
          <div class="row2">
            <div><label>Prefiero comer</label><select name="prefMacro">${[['equilibrio', 'Equilibrado'], ['carbohidrato', 'Más carbohidratos'], ['grasa', 'Más grasas']].map(([v, l]) => `<option value="${v}" ${(d.prefMacro || 'equilibrio') === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
            <div><label>Comidas al día</label><select name="comidas">${[3, 4, 5, 6].map(n => `<option value="${n}" ${(Number(d.comidas) || 4) === n ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
          </div>
          <p class="help">Elige lo que te sea más fácil de sostener. Las calorías y la proteína del día no cambian.</p>
          <div data-solo-adulto><label for="ritmo">Ritmo para bajar de peso</label><select id="ritmo" name="ritmo" aria-describedby="ritmo-ayuda">${[['normal', 'Normal: 0,7 % de tu peso por semana'], ['suave', 'Suave: 0,5 % de tu peso por semana']].map(([v, l]) => `<option value="${v}" ${(d.ritmo || 'normal') === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
            <p class="help" id="ritmo-ayuda">Solo cuenta en definición. Con el suave comes más y tardas más, salvo que un límite de la app ya frene tu déficit: ahí puede no cambiar nada. Si eres avanzado o ya tienes poca grasa, la app usa el suave aunque elijas normal.</p></div>
        </fieldset>
        <fieldset>
          <legend>Barra cargada</legend>
          <p class="help">Para que el modo sesión te muestre qué discos poner en cada lado, en los ejercicios de barra (sentadilla, press banca, press militar, peso muerto rumano, remo con barra, hip thrust).</p>
          <div class="row2">
            <div><label>Unidad</label><select name="plateUnit" id="plateUnit"><option value="kg" ${(d.plateUnit || 'kg') === 'kg' ? 'selected' : ''}>Kilogramos</option><option value="lb" ${d.plateUnit === 'lb' ? 'selected' : ''}>Libras</option></select></div>
            <div><label>Peso de la barra</label><input name="barWeight" id="barWeight" type="number" inputmode="decimal" step="0.5" value="${esc(d.barWeight || '')}" placeholder="${(d.plateUnit || 'kg') === 'lb' ? '45' : '20'}"></div>
          </div>
          <label>Discos disponibles</label>
          <div class="check-grid" id="plates-wrap">${platesCheckboxes(d.plateUnit || 'kg', d.availablePlates)}</div>
        </fieldset>
        <fieldset>
          <legend>Salud</legend>
          <p class="help">La app NO reemplaza a un médico, fisioterapeuta ni entrenador certificado. El tamizaje y los avisos de diabetes aplican posicionamientos oficiales. Para lesiones la app no adapta la rutina: te pide la autorización de un profesional y solo evita, como precaución (E4), algunos ejercicios de la zona. Una condición sin regla cargada queda registrada y no cambia nada.</p>
          <label class="check"><input type="checkbox" name="healthRegularExercise" ${h.screening.regularExercise ? 'checked' : ''}> Hago ejercicio planificado ≥30 min, 3 días/semana, desde hace al menos 3 meses</label>
          <label class="check"><input type="checkbox" name="healthCvMetabolicRenal" ${h.screening.cvMetabolicRenal ? 'checked' : ''}> Tengo diagnóstico de enfermedad cardiovascular, metabólica (diabetes) o renal</label>
          <p class="help">Si es diabetes o de los riñones, márcala también más abajo: cambia tu dieta.</p>
          <label class="check"><input type="checkbox" name="healthSymptoms" ${h.screening.symptoms ? 'checked' : ''}> Tengo dolor/molestia en el pecho, falta de aire en reposo o con poco esfuerzo, mareo o desmayo, palpitaciones, hinchazón de tobillos, dolor en las piernas al caminar, soplo cardíaco conocido o fatiga inusual</label>
          <label class="check"><input type="checkbox" name="healthMedicalClearance" ${h.screening.medicalClearance ? 'checked' : ''}> Tengo autorización médica para entrenar a intensidad vigorosa (vigente, últimos 12 meses)</label>
          <p class="help">Si marcaste síntomas, o la condición cardiovascular/metabólica/renal sin entrenar de forma regular, el plan queda oculto hasta marcar esta autorización.</p>

          <label>Diabetes</label>
          <select name="diabetesType">
            <option value="none" ${h.diabetes.type === 'none' ? 'selected' : ''}>Ninguna</option>
            <option value="type1" ${h.diabetes.type === 'type1' ? 'selected' : ''}>Tipo 1</option>
            <option value="type2" ${h.diabetes.type === 'type2' ? 'selected' : ''}>Tipo 2</option>
          </select>
          <label class="check"><input type="checkbox" name="healthDiabetesMed" ${h.diabetes.medication ? 'checked' : ''}> Uso insulina u otro fármaco que baja la glucosa</label>

          <label>¿Alguna de estas?</label>
          <label class="check"><input type="checkbox" name="healthRenal" ${dieta.renal ? 'checked' : ''}> Tengo una enfermedad de los riñones</label>
          <label class="check" id="pregunta-embarazo" ${d.sex === 'F' ? '' : 'hidden'}><input type="checkbox" name="healthPregnancy" ${dieta.pregnancy ? 'checked' : ''}> Estoy embarazada o dando pecho</label>
          <label class="check"><input type="checkbox" name="healthEatingDisorder" ${dieta.eatingDisorder ? 'checked' : ''}> Tengo o he tenido un trastorno alimentario</label>
          <p class="help">Con diabetes o cualquiera de estas, la app no arma tu dieta: la define un profesional. Tus respuestas no salen de este teléfono.</p>

          <label>Lesiones (marca la zona si tienes una)</label>
          <div id="injury-zones">${K.INJURY_ZONES.map(z => injuryZoneRow(z, K.INJURY_LABELS[z], injuriesByZone[z])).join('')}</div>
          <p class="help">Con cualquier zona marcada, el plan queda en pausa hasta que confirmes que un profesional te autorizó a entrenar con esa lesión (se pide una vez por zona y se vuelve a pedir si agregas otra, si el dolor de una zona aumenta o si cambia su diagnóstico). Como precaución (E4) se evitan algunos ejercicios de la zona: no es una adaptación a tu lesión. En Modo sesión puedes registrar el dolor de cada serie que la involucre.</p>

          ${hasHealthData ? '<div class="btn-row"><button type="button" class="btn btn-danger" id="btn-clear-health">Borrar datos de salud</button></div>' : ''}
        </fieldset>
        <div id="form-errors" role="alert"></div>
        <div class="btn-row">
          <button type="submit" class="gran">Guardar y generar plan</button>
        </div>
        <div class="btn-row"><button type="button" class="btn btn-ghost btn-block" id="btn-cancel">Cancelar</button></div>
      </form>`;
  }

  /* ---------- Lectura de los campos ---------- */
  const CAMPOS_LISTA = ['laggingMuscles', 'availablePlates', 'injuryZones', 'injuryDiagnosed', 'injuryPainNow', 'prioritarios', 'excluidos'];
  const num = v => { const x = parseFloat(v); return x > 0 ? x : null; };

  // `campos`: los valores del formulario como objeto plano (las casillas y selects repetidos como listas). Devuelve { errores, datos }:
  // `datos` es lo que se guarda en el perfil (lo que normaliza el motor más los campos nuevos), `previo` son los datos anteriores del
  // perfil que se edita (para conservar las autorizaciones profesionales por zona, DEC-011).
  function leerPerfil(campos, previo) {
    const data = Object.assign({}, campos);
    CAMPOS_LISTA.forEach(k => { data[k] = [].concat(campos[k] || []); });
    const errores = ENGINE.validateProfile(data);
    const tiempo = num(campos.tiempoDisponibleMin);
    if (campos.tiempoDisponibleMin && !tiempo) errores.push('El tiempo disponible por sesión debe ser un número de minutos mayor que cero.');
    const porDia = {};
    for (let i = 0; i < 6; i++) {
      const raw = campos['tiempoDia_' + i];
      if (raw && !num(raw)) errores.push(`El tiempo del día ${i + 1} debe ser un número de minutos mayor que cero.`);
      if (num(raw) && i < (Number(data.daysPerWeek) || 4)) porDia[i] = num(raw);
    }
    const posibles = new Set(prioritariasPosibles().map(v => v.id));
    const prioritarios = [...new Set(data.prioritarios.filter(id => id && posibles.has(id)))].slice(0, REGISTRO.valor('MAX_EJERCICIOS_PRIORITARIOS'));
    const excluidos = [...new Set(data.excluidos.filter(id => CATALOGO.variantePorId(id)))]; // DEC-070
    prioritarios.filter(id => excluidos.includes(id)).forEach(id => errores.push(`${CATALOGO.variantePorId(id).nombre} está como prioritario y también en los ejercicios que no quieres: déjalo en uno solo.`));
    if (errores.length) return { errores, datos: null };
    const norm = ENGINE.normalizeProfile(data);
    norm.health = ENGINE.reconcileInjuryClearances(previo && previo.health, norm.health); // DEC-011
    if (previo && previo.health && (previo.health.senales || []).length) norm.health.senales = previo.health.senales; // DEC-062: se marcan en Dieta, no en este formulario
    if (previo && previo.health && previo.health.alergias) norm.health.alergias = previo.health.alergias; // DEC-063: igual, se marcan en Dieta
    delete norm.longSessionAcceptedOn; delete norm.longSessionAcceptance; // DEC-016: la aceptación vive en el plan guardado
    if (tiempo) norm.tiempoDisponibleMin = tiempo;
    if (Object.keys(porDia).length) norm.tiempoPorDia = porDia;
    norm.prioritarios = prioritarios;
    if (excluidos.length) norm.excluidos = excluidos;
    const noAcepta = EXCLUSIONES.errores(norm); // DEC-070: la preferencia no puede dejar un músculo bajo su mínimo
    return noAcepta.length ? { errores: noAcepta, datos: null } : { errores: [], datos: norm };
  }

  return { htmlPerfil, leerPerfil, platesCheckboxes, CAMPOS_LISTA };
});
