/* Motor de cálculo de NUTRICIÓN, MÉTRICAS, MEDIDAS OBJETIVO y TAMIZAJE DE SALUD.
 * Funciones puras: entrada = datos del perfil, salida = plan. Cada número que se
 * muestra al usuario lleva la clave de la fuente (KNOWLEDGE.SOURCES) que lo
 * respalda. Las reglas de seguridad propias de la app se marcan como "guardrail"
 * y se explican como tales en la interfaz.
 *
 * El entrenamiento NO vive acá: lo genera el núcleo nuevo (`js/core-v2/`), que el
 * corte conectó (DEC-023, B-039). Reorganizar este archivo es B-047.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./knowledge.js'));
  else root.ENGINE = factory(root.KNOWLEDGE);
})(typeof self !== 'undefined' ? self : this, function (K) {
  'use strict';

  const DEFICIT_MAXIMO = 0.25; // DEC-062: del gasto diario. Criterio propio (E4) entre el 19 % que conservó mejor el músculo y el 30 % que no (GARTHE, pp. 100-101)
  const DEFICIT_MODERADO_KCAL = 500; // DEC-062: por encima se avisa, sin bloquear (MURPHY, p. 133; NSCA 5.ª ed., p. 645)
  const IMC_BAJO = 18.5; // DEC-062: por debajo es bajo peso (NSCA 5.ª ed., tabla 11.5) y no hay déficit
  const PISO_KCAL = 1200; // DEC-061: nunca menos, en ningún objetivo. Criterio propio (E4): hasta 1200 ya es una dieta de baja energía (ISSN_2026, p. 4)
  const MAYORIA_DE_EDAD = 18; // DEC-061: por debajo no hay déficit, % de grasa ni meta de peso (IOC_REDS, p. 1080)
  const FRACCION_GRASA = { equilibrio: 0.25, carbohidrato: 0.20, grasa: 0.30 }; // DEC-062: de las calorías, dentro del 15-30 % de HELMS_NUT
  const RITMO_CUT = { normal: 0.7, suave: 0.5 }; // DEC-062 y DEC-066: % del peso por semana (GARTHE, p. 104; ISSN_2026, p. 10). Avanzados o ya magros van siempre con el suave
  const KCAL_PER_KG_FAT = 7700; // aproximación clásica (Wishnofsky 1958) usada en HELMS_NUT e IRAKI
  const LB_PER_KG = 2.20462;
  const CM_PER_IN = 2.54;

  const round = (v, d = 0) => { const m = Math.pow(10, d); return Math.round(v * m) / m; };
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  /* ---------- Composición corporal ---------- */

  function bmrMifflin(sex, weightKg, heightCm, age) {
    const base = 10 * weightKg + 6.25 * heightCm - 5 * age;
    return sex === 'M' ? base + 5 : base - 161;
  }

  function bmrKatch(lbmKg) {
    return 370 + 21.6 * lbmKg;
  }

  /* Navy method, ecuaciones de densidad (unidades en cm) + Siri. */
  function bodyFatNavy(sex, heightCm, neckCm, waistCm, hipCm) {
    if (!(heightCm > 0) || !(neckCm > 0) || !(waistCm > 0)) return null;
    let density;
    if (sex === 'M') {
      if (waistCm - neckCm <= 0) return null;
      density = 1.0324 - 0.19077 * Math.log10(waistCm - neckCm) + 0.15456 * Math.log10(heightCm);
    } else {
      if (!(hipCm > 0) || waistCm + hipCm - neckCm <= 0) return null;
      density = 1.29579 - 0.35004 * Math.log10(waistCm + hipCm - neckCm) + 0.22100 * Math.log10(heightCm);
    }
    const bf = 495 / density - 450;
    if (!isFinite(bf) || bf < 2 || bf > 60) return null;
    return bf;
  }

  function ffmi(lbmKg, heightCm) {
    const h = heightCm / 100;
    const raw = lbmKg / (h * h);
    return { raw, normalized: raw + 6.1 * (1.8 - h) };
  }

  function essentialFat(sex) { return sex === 'M' ? 5 : 13; } // ACE_BF, límite superior de "grasa esencial"

  function classicLimit(heightCm, overrideLb) {
    if (overrideLb > 0) return { lb: overrideLb, kg: overrideLb / LB_PER_KG, source: 'usuario' };
    const inches = heightCm / CM_PER_IN;
    const row = K.CLASSIC_WEIGHT_TABLE.find(r => inches <= r.maxHeightIn + 1e-9);
    if (!row) return null;
    return { lb: row.maxLb, kg: row.maxLb / LB_PER_KG, source: 'tabla orientativa 2023' };
  }

  /* ---------- Plan ---------- */

  const esMenor = p => p.age < MAYORIA_DE_EDAD;

  function computeMetrics(p) {
    const warnings = [];
    const h = p.heightCm / 100;
    const bmi = p.weightKg / (h * h);

    // DEC-061: a un menor no se le estima la composición corporal. El gasto sale de Mifflin, que no la necesita.
    const menor = esMenor(p);
    let bodyFat = null, bfMethod = null;
    if (menor) {
      bfMethod = 'sin calcular (menor de 18)';
    } else if (p.bodyFatPct > 0) {
      bodyFat = p.bodyFatPct; bfMethod = 'medido (DXA, plicometría, BIA…)';
      // DEC-004: si además hay circunferencias, se contrasta con el método
      // Navy (error típico ±3-4 %, Hodgdon & Beckett 1984). Una diferencia
      // grande (umbral de criterio de la app) sugiere un dato mal tomado.
      const navyCheck = bodyFatNavy(p.sex, p.heightCm, p.neckCm, p.waistCm, p.hipCm);
      if (navyCheck != null && Math.abs(navyCheck - bodyFat) > 4) {
        warnings.push({ level: 'warn', text: `El % de grasa indicado (${round(bodyFat, 1)} %) y el estimado por circunferencias (${round(navyCheck, 1)} %) difieren en más de 4 puntos. Revisa las medidas: se usa el valor indicado (${round(bodyFat, 1)} %) para el resto del plan.` });
      }
    } else {
      const navy = bodyFatNavy(p.sex, p.heightCm, p.neckCm, p.waistCm, p.hipCm);
      if (navy != null) { bodyFat = navy; bfMethod = 'estimada con tus medidas (método Navy ±3-4 %)'; }
    }
    if (bodyFat == null && !menor) {
      bodyFat = p.sex === 'M' ? 18 : 26;
      bfMethod = 'supuesto por defecto (sin datos)';
      warnings.push({ level: 'warn', text: 'No indicaste % de grasa ni circunferencias de cuello/cintura(/cadera). Se usa un valor supuesto y el plan será menos preciso. Añade esas medidas para mejorar el cálculo.' });
    }

    const lbm = menor ? null : p.weightKg * (1 - bodyFat / 100);
    const fatMass = menor ? null : p.weightKg - lbm;
    const mifflin = bmrMifflin(p.sex, p.weightKg, p.heightCm, p.age);
    const katch = menor ? null : bmrKatch(lbm);
    const useKatch = !menor && bfMethod !== 'supuesto por defecto (sin datos)';
    const bmr = useKatch ? katch : mifflin;
    const act = K.ACTIVITY.find(a => a.id === p.activity) || K.ACTIVITY[2];
    const tdee = bmr * act.factor;
    const f = menor ? { raw: null, normalized: null } : ffmi(lbm, p.heightCm);
    const whtr = p.waistCm > 0 ? p.waistCm / p.heightCm : null;

    if (menor) warnings.push({ level: 'danger', text: 'Menor de 18 años: la app no te propone comer menos de lo que gastas, ni metas de peso o de grasa. Todavía estás creciendo: para cambiar tu peso, ve con tu familia a un médico o nutricionista.' });
    if (bmi < 17) warnings.push({ level: 'danger', text: 'IMC muy bajo. No se debe iniciar un déficit calórico sin supervisión médica.' });
    if (f.normalized > 25 && useKatch) warnings.push({ level: 'info', text: `FFMI normalizado ${round(f.normalized, 1)}: por encima del techo observado en atletas naturales (25,0). Revisa la medición de grasa; si es correcta, tu masa magra es excepcional.` });

    return {
      bmi, bodyFat, bfMethod, lbm, fatMass, bmrMifflin: mifflin, bmrKatch: katch, bmr,
      bmrMethod: useKatch ? 'KATCH' : 'MIFFLIN', activityFactor: act.factor, activityLabel: act.label,
      tdee, ffmi: f.raw, ffmiNormalized: f.normalized, whtr, warnings,
    };
  }

  function weeksBetween(fromIso, toIso) {
    const a = new Date(fromIso), b = new Date(toIso);
    if (isNaN(a) || isNaN(b)) return null;
    return (b - a) / (7 * 24 * 3600 * 1000);
  }

  function sumarSemanas(today, semanas) {
    const est = new Date(today);
    est.setDate(est.getDate() + Math.ceil(semanas * 7));
    return est.toISOString().slice(0, 10);
  }

  function computeTargets(p, m, today) {
    const warnings = [];
    const div = K.DIVISIONS[p.division] || (p.sex === 'M' ? K.DIVISIONS.general_m : K.DIVISIONS.general_w);
    const essential = essentialFat(p.sex);

    let targetBf;
    if (p.targetBf > 0) targetBf = p.targetBf;
    else if (p.goal === 'cut') targetBf = (div.stageBf[0] + div.stageBf[1]) / 2;
    else if (p.goal === 'bulk') targetBf = Math.min(m.bodyFat + 3, p.sex === 'M' ? 15 : 25);
    else targetBf = m.bodyFat;

    if (targetBf < essential) {
      warnings.push({ level: 'danger', text: `Objetivo de ${targetBf} % de grasa está por debajo de la grasa esencial (${essential} %). Se ajusta al mínimo seguro.` });
      targetBf = essential;
    }

    // Peso objetivo asumiendo masa magra constante (en un cut real se pierde algo de masa magra; en bulk se gana).
    let targetWeight;
    if (p.goal === 'cut') targetWeight = m.lbm / (1 - targetBf / 100);
    else if (p.goal === 'bulk') targetWeight = m.lbm / (1 - targetBf / 100); // ganancia mixta hasta el techo de grasa off-season
    else targetWeight = p.weightKg;

    const delta = targetWeight - p.weightKg;

    // Ritmo semanal recomendado (% del peso corporal)
    let ratePct;
    if (p.goal === 'cut') {
      const lean = p.sex === 'M' ? m.bodyFat <= 10 : m.bodyFat <= 18;
      ratePct = RITMO_CUT[p.level === 'advanced' || lean ? 'suave' : p.ritmo];
    } else if (p.goal === 'bulk') {
      ratePct = p.level === 'advanced' ? 0.25 : p.level === 'intermediate' ? 0.35 : 0.5;
    } else ratePct = 0;

    let rateKg = p.weightKg * ratePct / 100;
    let weeksNeeded = rateKg > 0 ? Math.abs(delta) / rateKg : 0;
    let dateFeasible = null;

    if (p.targetDate && p.goal !== 'maintain') {
      const wk = weeksBetween(today, p.targetDate);
      if (wk != null && wk > 0) {
        const requiredPct = Math.abs(delta) / wk / p.weightKg * 100;
        const maxPct = p.goal === 'cut' ? ratePct : 0.5; // DEC-062: una fecha no acelera la pérdida por encima del ritmo de la app
        if (requiredPct > maxPct) {
          dateFeasible = false;
          warnings.push({ level: 'danger', ritmo: true, text: `Para llegar en ${round(wk, 1)} semanas harían falta ${round(requiredPct, 2)} %/semana, por encima del ${p.goal === 'cut' && maxPct < RITMO_CUT.normal ? 'ritmo de tu plan' : 'máximo de la app'} (${maxPct} %/semana). La fecha no es alcanzable de forma segura; se mantiene ese ritmo y se indica la fecha realista.` });
          ratePct = maxPct;
        } else {
          dateFeasible = true;
          ratePct = Math.max(requiredPct, p.goal === 'cut' ? 0.3 : 0.2);
          if (requiredPct < 0.3 && p.goal === 'cut') warnings.push({ level: 'info', ritmo: true, text: 'Tienes tiempo de sobra: se usa un ritmo más lento (0,3 %/semana) para conservar masa muscular. Puedes retrasar el inicio del déficit.' });
        }
        rateKg = p.weightKg * ratePct / 100;
        weeksNeeded = rateKg > 0 ? Math.abs(delta) / rateKg : 0;
      }
    }


    let classic = null;
    if (div.weightLimit === 'classic') {
      classic = classicLimit(p.heightCm, p.classicLimitLb);
      if (classic) {
        classic.status = targetWeight <= classic.kg ? 'ok' : 'over';
        classic.marginKg = classic.kg - targetWeight;
        if (classic.status === 'over') warnings.push({ level: 'warn', text: `Tu peso objetivo (${round(targetWeight, 1)} kg) supera el límite orientativo de Classic Physique para tu estatura (${round(classic.kg, 1)} kg / ${classic.lb} lb). Verifica el reglamento vigente; si sigue siendo superior, tendrías que bajar más grasa o considerar Bodybuilding.` });
      }
    }

    const waistMaxHealth = 0.5 * p.heightCm; // ASHWELL

    return {
      division: div, targetBf, targetWeight, delta, ratePct, rateKg, weeksNeeded,
      estimatedDate: sumarSemanas(today, weeksNeeded), dateFeasible, classic, waistMaxHealth,
      targetLbm: m.lbm, targetFatMass: targetWeight - m.lbm, warnings,
    };
  }

  // DEC-062: si un límite recorta el déficit, el ritmo, las semanas y la fecha salen del déficit que queda. `delta`: el de la dieta calculada, sin el ajuste
  // por pesajes, que corrige el gasto estimado y no el ritmo buscado.
  function ritmoSegunDeficit(p, t, delta, today) {
    if (p.goal !== 'cut') return;
    const real = Math.max(0, -delta * 7 / KCAL_PER_KG_FAT);
    if (real >= t.rateKg - 0.005) return;
    t.rateKg = real; t.ratePct = real / p.weightKg * 100;
    t.weeksNeeded = real > 0 ? Math.abs(t.delta) / real : 0;
    t.estimatedDate = sumarSemanas(today, t.weeksNeeded);
    t.warnings = t.warnings.filter(w => !w.ritmo); // hablaban del ritmo sin recortar
    if (t.dateFeasible === null) return;
    t.dateFeasible = real > 0 && t.estimatedDate <= p.targetDate;
    if (real > 0 && !t.dateFeasible) t.warnings.push({ level: 'warn', text: 'Con el límite de calorías de la app no llegas en la fecha que pusiste: se indica la fecha realista.' });
  }

  // DEC-062: señales de estar comiendo muy poco (IOC_REDS, tablas 2 a 4). Ninguna basta para un diagnóstico y todas pueden tener otra causa. Cuántas
  // detienen el déficit es criterio propio (E4): una de las `fuerte`, o dos cualesquiera.
  const SENALES = [
    { id: 'regla', fuerte: true, sexo: 'F', texto: 'Llevo 3 meses o más sin la regla' },
    { id: 'fractura', fuerte: true, texto: 'Tuve una fractura por estrés' },
    { id: 'mareo', fuerte: true, texto: 'Me mareo al ponerme de pie' },
    { id: 'recuperacion', texto: 'Rindo menos o no me recupero entre entrenamientos' },
    { id: 'sueno', texto: 'Duermo mal desde que hago dieta' },
    { id: 'animo', texto: 'Tengo el ánimo bajo, o ando irritable o ansioso' },
    { id: 'enfermo', texto: 'Me enfermo más seguido' },
    { id: 'deseo', texto: 'Tengo mucho menos deseo sexual' },
  ];
  const senalesDe = p => SENALES.filter(s => (!s.sexo || s.sexo === p.sex) && ((p.health && p.health.senales) || []).indexOf(s.id) !== -1);

  // DEC-062: bajo peso con el peso del perfil o con el de los últimos pesajes: bajando es como se cruza ese límite.
  const bajoPeso = (p, m, pesoReciente) => Math.min(m.bmi, pesoReciente > 0 ? pesoReciente / Math.pow(p.heightCm / 100, 2) : Infinity) < IMC_BAJO;

  // DEC-062: cuándo un adulto en definición come lo que gasta, o null. Devuelve { motivo, texto }.
  function pausaDeDeficit(p, m, pesoReciente) {
    if (p.goal !== 'cut' || esMenor(p)) return null;
    const s = senalesDe(p);
    if (s.some(x => x.fuerte) || s.length >= 2) return { motivo: 'senales', texto: 'Marcaste señales que pueden aparecer cuando se come muy poco. La app detuvo el déficit: por ahora no comes menos de lo que gastas. No es un diagnóstico: consulta a un médico o nutricionista antes de volver a bajar.' };
    if (bajoPeso(p, m, pesoReciente)) return { motivo: 'imc', texto: 'Tu peso es bajo para tu estatura. La app no te propone bajar más ni comer menos de lo que gastas. Consulta a un médico o nutricionista. Si ese ya no es tu peso, pésate o actualízalo en tus datos.' };
    return null;
  }

  // `ajusteKcal` (DEC-056): lo que el usuario aceptó sumar o restar por sus pesajes. Se suma a las calorías ya limitadas y el
  // resultado vuelve a pasar por el déficit máximo y el piso, en cualquier objetivo. En definición tampoco pasa del gasto: dejaría de ser un déficit.
  function computeNutrition(p, m, t, ajusteKcal) {
    const warnings = [];
    const sources = ['ISSN_DIET'];
    let calories, delta = 0, deltaLabel = 'mantenimiento';

    if (p.goal === 'cut') {
      delta = -(t.rateKg * KCAL_PER_KG_FAT / 7);
      sources.push('HELMS_NUT', 'ISSN_PROT');
      const maxDeficit = DEFICIT_MAXIMO * m.tdee;
      if (-delta > maxDeficit) { delta = -maxDeficit; sources.push('GARTHE'); warnings.push({ level: 'warn', text: `El déficit se limita al ${Math.round(DEFICIT_MAXIMO * 100)} % del gasto diario (regla de seguridad de la app). Por eso el ritmo de pérdida es más lento.` }); }
      deltaLabel = 'déficit';
    } else if (p.goal === 'bulk') {
      const pct = p.level === 'advanced' ? 0.10 : p.level === 'intermediate' ? 0.15 : 0.20;
      delta = m.tdee * pct;
      deltaLabel = `superávit ${Math.round(pct * 100)} %`;
      sources.push('IRAKI');
    } else {
      sources.push('IRAKI', 'ISSN_PROT');
    }
    calories = m.tdee + delta;

    const piso = Math.max(m.bmr, PISO_KCAL); // DEC-061
    if (calories < piso) {
      warnings.length = 0; // el piso manda sobre el déficit máximo: un solo aviso
      warnings.push({ level: 'warn', text: piso > m.bmr
        ? `Las calorías se elevan a ${PISO_KCAL} kcal, el mínimo de la app para cualquier persona. Para comer menos que eso hace falta la supervisión de un médico o nutricionista.`
        : `Las calorías se elevan a tu gasto en reposo (${Math.round(m.bmr)} kcal) como regla de seguridad de la app.` });
      if (piso > m.bmr) sources.push('ISSN_2026');
      calories = piso;
      delta = calories - m.tdee;
    }

    if (ajusteKcal) {
      calories = Math.max(calories + ajusteKcal, piso, (1 - DEFICIT_MAXIMO) * m.tdee);
      if (p.goal === 'cut') calories = Math.min(calories, Math.max(m.tdee, piso));
      delta = calories - m.tdee;
      if (p.goal !== 'cut') deltaLabel = delta < 0 ? 'ajustado, bajo el gasto' : 'ajustado';
    }
    if (p.goal === 'cut' && -delta > DEFICIT_MODERADO_KCAL) {
      sources.push('MURPHY');
      // DEC-066: solo se manda a elegir el ritmo suave si con él come más, con los mismos límites y el mismo ajuste de arriba.
      const minimo = Math.max(piso, (1 - DEFICIT_MAXIMO) * m.tdee), suave = Math.max(m.tdee - RITMO_CUT.suave / 100 * p.weightKg * KCAL_PER_KG_FAT / 7, minimo);
      const sirve = Math.max(suave + (ajusteKcal || 0), minimo) > calories + 1;
      warnings.push({ level: 'info', text: `Tu déficit es de ${Math.round(-delta)} kcal al día. Cuando pasa de unas ${DEFICIT_MODERADO_KCAL}, cuesta más ganar músculo mientras bajas. Si eso te importa más que la rapidez, ${sirve ? 'elige el ritmo suave en tus datos' : 'come un poco más'}.` });
    }

    // Proteína
    let proteinG, proteinRule;
    if (p.goal === 'cut') {
      // DEC-062: el mínimo por kg de peso se cuenta sobre el peso meta: con mucha grasa, el peso de hoy pide proteína de más (ISSN_2026, p. 4).
      proteinG = Math.max(2.7 * m.lbm, 1.8 * Math.min(p.weightKg, t.targetWeight));
      proteinRule = '2,3-3,1 g por kg de masa magra (se usa 2,7), con un mínimo de 1,8 g por kg de tu peso meta';
      sources.push('ISSN_2026');
    } else {
      proteinG = 2.0 * p.weightKg;
      proteinRule = '1,6-2,2 g por kg de peso (se usa 2,0)';
    }

    // Grasa: 25 % de las kcal, dentro de 15-30 % (HELMS_NUT) y ≥0,5 g/kg (IRAKI)
    // DEC-062: el usuario elige más carbohidrato (20 %) o más grasa (30 %): para bajar de peso da igual (ISSN_2026, p. 18).
    let fatG = Math.max(FRACCION_GRASA[p.prefMacro] * calories / 9, p.prefMacro === 'carbohidrato' ? 0.5 * p.weightKg : 0);
    let carbsG = (calories - proteinG * 4 - fatG * 9) / 4;
    if (carbsG < (p.prefMacro === 'grasa' ? 0 : 1.0 * p.weightKg) && p.goal === 'cut') {
      fatG = Math.max(0.20 * calories / 9, 0.5 * p.weightKg);
      carbsG = (calories - proteinG * 4 - fatG * 9) / 4;
    }
    if (fatG < 0.5 * p.weightKg) warnings.push({ level: 'info', text: 'La grasa queda por debajo de 0,5 g/kg; vigila la función hormonal y considera acortar la fase.' });
    if (carbsG < 0) { carbsG = 0; warnings.push({ level: 'danger', text: 'Las calorías no permiten cubrir proteína y grasa mínimas. Revisa los datos introducidos.' }); }
    if (p.goal === 'bulk' && carbsG < 3 * p.weightKg) warnings.push({ level: 'info', text: 'Carbohidratos por debajo de 3 g/kg en volumen: el rendimiento en el entrenamiento puede resentirse.' });

    const fiberG = 14 * calories / 1000; // FIBER
    const waterL = (p.sex === 'M' ? 2.5 : 2.0); // EFSA_WATER (DEC-019): ingesta ADECUADA de agua TOTAL (bebidas + alimentos), clima moderado y PAL 1,6; no es solo bebida ni un mínimo, y EFSA no cuantifica ningún ajuste por sudor
    const meals = p.comidas; // DEC-062
    const proteinPerMeal = proteinG / meals;
    const perMealPerKg = proteinPerMeal / p.weightKg;

    return {
      calories: Math.round(calories), delta: Math.round(delta), deltaLabel, tdee: Math.round(m.tdee),
      protein: Math.round(proteinG), proteinRule, proteinPerKg: round(proteinG / p.weightKg, 2),
      fat: Math.round(fatG), fatPct: Math.round(fatG * 9 / calories * 100),
      carbs: Math.round(carbsG), carbsPerKg: round(carbsG / p.weightKg, 1),
      fiber: Math.round(fiberG), waterL,
      meals, proteinPerMeal: Math.round(proteinPerMeal), perMealPerKg: round(perMealPerKg, 2),
      timing: [
        `${meals} comidas al día con unos ${Math.round(proteinPerMeal)} g de proteína cada una. Lo que más cuenta es la proteína total del día.`,
        'Come proteína y carbohidratos 1-2 h antes de entrenar, y otra vez en las 1-2 h después.',
        p.goal === 'cut' ? 'Come la mayor parte de los carbohidratos antes y después de entrenar.' : 'Reparte los carbohidratos de forma uniforme; sube un poco la ración pre y post entreno.',
        p.goal === 'cut' ? 'Si la dieta se te hace larga, una semana comiendo lo que gastas cada 3-5 kg perdidos puede ayudarte a sostenerla. Es un consejo práctico (ISSN 2026), no un resultado de estudios.' : 'Pésate 3-4 veces por semana en ayunas: con 2 semanas de pesajes la app te propone ajustes si te sales del ritmo.',
      ].slice(0, t ? 4 : 3), // DEC-061: sin metas de peso, no se le pide pesarse
      foodGuide: buildFoodGuide(p, Math.round(proteinG), Math.round(carbsG), Math.round(fatG)),
      sources: sources.concat(['FIBER', 'EFSA_WATER', 'SCHOENFELD_MEAL']), warnings,
    };
  }

  function buildFoodGuide(p, protein, carbs, fat) {
    // Equivalencias prácticas (valores promedio de tablas de composición de alimentos).
    return {
      protein: [
        `Pechuga de pollo o pavo: ~29 g de proteína por cada 100 g ya cocidos. Con ${Math.round(protein * 0.4 / 29 * 100)} g cubres el 40 %.`,
        'Pescado blanco, atún, clara de huevo, res magra, yogur griego sin grasa, queso fresco sin grasa, tofu o tempeh, frijoles y lentejas.',
        'Proteína en polvo, solo para completar lo que falte.',
      ],
      carbs: [
        `Arroz, papa, camote, avena, pasta, pan integral, fruta. Ejemplo: ${Math.round(carbs / 0.28)} g de arroz cocido cubren todos los carbohidratos del día.`,
        'Al menos 400 g de verduras al día, por la fibra y para quedar satisfecho.',
      ],
      fat: [
        `Aceite de oliva virgen (10 g = 1 cucharada), nueces y almendras, aguacate, pescado graso (salmón, sardina), yema de huevo. Tus ${fat} g al día serían ${String(round(fat / 10, 1)).replace('.', ',')} cucharadas de aceite si toda la grasa saliera de ahí.`,
        'Come pescado graso 2 veces por semana, o toma 1-2 g al día de EPA+DHA (recomendación general de salud).',
      ],
    };
  }

  /* ---------- DEC-009: tamizaje de salud ---------- */

  // PRINCIPIO RECTOR: esta función solo informa/bloquea según reglas con
  // respaldo cargado (ver DECISIONS.md). No inventa ajustes para
  // condiciones sin regla: esas quedan solo registradas, sin efecto.
  function computeHealthScreen(p) {
    const h = p.health;
    const warnings = [];
    const sources = [];

    // Capa 1 (ACSM / Riebe et al. 2015): el plan de la app se trata como
    // ejercicio de intensidad vigorosa a estos efectos.
    let blocked = false, blockReason = null, medicalClearanceRecommended = false;
    const condicion = h.screening.cvMetabolicRenal || !!(h.diet && h.diet.renal); // pregunta (b); la casilla de los riñones también cuenta (DEC-061)
    if (h.screening.symptoms || condicion) sources.push('RIEBE_2015');
    if (h.screening.symptoms) {
      blockReason = 'Indicaste tener síntomas de alarma (dolor en el pecho, falta de aire en reposo, mareo, palpitaciones u otros). Suspende el ejercicio y consulta a un médico antes de continuar.';
      blocked = !h.screening.medicalClearance;
    } else if (condicion && !h.screening.regularExercise) {
      blockReason = 'Indicaste una condición cardiovascular, metabólica o renal y no entrenas de forma regular en los últimos 3 meses. Se recomienda autorización médica antes de empezar.';
      blocked = !h.screening.medicalClearance;
    } else if (condicion && h.screening.regularExercise) {
      medicalClearanceRecommended = true;
      warnings.push({ level: 'warn', text: 'Autorización médica recomendada antes de entrenar a intensidad vigorosa (vigente en los últimos 12 meses), por la condición cardiovascular, metabólica o renal indicada.' });
    }

    // Capa 2 (ADA/Colberg 2016, ACSM/Kanaley 2022): para entrenar solo informa, nunca
    // cambia volumen ni ejercicios. La dieta no se arma (DEC-061, más abajo).
    let diabetesWarning = null, weightLossMedWarning = null;
    if (h.diabetes.type !== 'none' && h.diabetes.medication) {
      sources.push('COLBERG_2016', 'KANALEY_2022');
      diabetesWarning = 'Usas insulina u otro fármaco que baja la glucosa: hay riesgo de hipoglucemia asociada al ejercicio. Controla tu glucosa antes y después de entrenar, lleva contigo un carbohidrato de acción rápida y reconoce los síntomas de hipoglucemia.';
      warnings.push({ level: 'warn', text: diabetesWarning });
      if (p.goal === 'cut') {
        weightLossMedWarning = 'La pérdida de peso en esta fase puede requerir ajustar tu medicación para la diabetes: consúltalo con tu médico antes de empezar.';
        warnings.push({ level: 'warn', text: weightLossMedWarning });
      }
    }

    // DEC-061: con estas condiciones la app no arma dieta ni metas de peso, y ninguna autorización lo desbloquea: la dieta la hace un profesional.
    const d = h.diet || {}, motivos = [];
    if (h.diabetes.type !== 'none' || h.diabetes.medication) motivos.push('diabetes');
    if (d.renal) motivos.push('enfermedad renal');
    if (d.pregnancy) motivos.push('embarazo o lactancia');
    if (d.eatingDisorder) motivos.push('trastorno alimentario');
    const dietBlock = motivos.length ? { motivos, texto: `Por lo que declaraste en Salud (${motivos.join(', ')}), la app no arma tu dieta ni te pone metas de peso. Lo que necesitas comer lo define un profesional que conozca tu caso.` } : null;
    // Principio rector: sin una regla cargada para entrenar con la condición, no se ajusta nada y se deriva.
    if (d.pregnancy) warnings.push({ level: 'warn', text: 'Embarazo o lactancia: el plan de entrenamiento no está adaptado a esta etapa. Consulta con tu médico antes de seguirlo.' });
    if (d.eatingDisorder) warnings.push({ level: 'warn', text: 'Trastorno alimentario: el plan de entrenamiento no está adaptado a esta condición. Consulta con el profesional que te atiende antes de seguirlo.' });

    // Capa 3 (lesiones, DEC-011): no existe un marco validado para adaptar
    // una rutina a una lesión desde una app. Con CUALQUIER zona declarada
    // el plan queda en pausa hasta que el usuario confirme, zona por zona,
    // que un profesional lo autorizó a entrenar (se guarda con fecha en
    // `clearanceDate`). Recién entonces se muestra el plan, y la exclusión de
    // ejercicios (que aplica el núcleo nuevo al repartir) es solo una
    // precaución heurística E4, nunca una adaptación a la lesión.
    const injuries = h.injuries || [];
    if (injuries.length) sources.push('SILBERNAGEL_2007');
    const injuryLabel = zone => (K.INJURY_LABELS && K.INJURY_LABELS[zone]) || zone;
    const pendingZones = injuries.filter(i => !i.clearanceDate).map(i => i.zone);
    let injuryBlockReason = null;
    if (pendingZones.length) {
      blocked = true;
      injuryBlockReason = `Declaraste una lesión (${pendingZones.map(injuryLabel).join(', ')}). La app no puede adaptar una rutina a una lesión: no existe un marco validado para hacerlo desde una app. Consulta a un médico o fisioterapeuta antes de entrenar y, cuando un profesional te haya autorizado a entrenar con esa lesión, confírmalo para ver el plan.`;
    }
    injuries.forEach(inj => {
      const label = injuryLabel(inj.zone);
      warnings.push({ level: 'info', evidence: 'E4', text: `${label}: como precaución (E4, heurística), el plan evita algunos ejercicios que suelen cargar esta zona. No es una adaptación de la rutina a tu lesión ni reemplaza la indicación de tu profesional.` });
      if (!inj.diagnosed) warnings.push({ level: 'info', text: `${label}: te recomendamos una evaluación profesional.` });
    });
    const injuryClearance = { required: injuries.length > 0, pendingZones, evidence: 'E4' };

    const anyCondition = h.screening.cvMetabolicRenal || h.screening.symptoms || h.diabetes.type !== 'none' || injuries.length > 0 || !!dietBlock;
    return {
      blocked, dietBlock, blockReason, injuryBlockReason, injuryClearance, medicalClearanceRecommended, diabetesWarning, weightLossMedWarning,
      injuries, anyCondition,
      disclaimer: anyCondition
        ? 'Estos avisos aplican posicionamientos científicos oficiales cuando existen y no reemplazan la valoración de un médico, fisioterapeuta o entrenador certificado.' +
          (injuries.length ? ' Para lesiones la app no adapta la rutina: solo evita algunos ejercicios de la zona como precaución (E4) una vez que un profesional te autorizó a entrenar.' : '')
        : null,
      warnings, sources: unique(sources),
    };
  }

  /* ---------- Plan completo ---------- */

  // `pesoReciente` (DEC-062): el promedio de los últimos pesajes (peso.js), si hay.
  function buildPlan(profile, todayIso, ajusteKcal, pesoReciente) {
    const today = todayIso || new Date().toISOString().slice(0, 10);
    let p = normalizeProfile(profile);
    // DEC-061: un menor en definición come lo que gasta. Es solo para la dieta y las medidas: el entrenamiento sale del perfil guardado.
    const menor = esMenor(p);
    if (menor && p.goal === 'cut') p = Object.assign({}, p, { goal: 'maintain' });
    const metrics = computeMetrics(p);
    // DEC-062: con señales de comer muy poco o bajo peso, la dieta y las medidas también salen a mantenimiento.
    const pausaDeficit = pausaDeDeficit(p, metrics, pesoReciente);
    if (pausaDeficit) p = Object.assign({}, p, { goal: 'maintain', targetBf: 0 });
    const health = computeHealthScreen(p); // DEC-009
    // DEC-061: `targets` es null si no hay metas de peso ni de grasa (menores y condiciones de `dietBlock`), y `nutrition` es null si no hay dieta.
    const targets = menor || health.dietBlock ? null : computeTargets(p, metrics, today);
    let ajuste = menor || pausaDeficit ? 0 : ajusteKcal || 0;
    let nutrition = null;
    if (!health.dietBlock) {
      nutrition = computeNutrition(p, metrics, targets, 0);
      if (targets) { ritmoSegunDeficit(p, targets, nutrition.delta, today); targets.enMinimo = p.goal === 'cut' && nutrition.delta >= 0; } // `enMinimo`: ni sin ajuste cabe un déficit
      if (bajoPeso(p, metrics, pesoReciente)) ajuste = Math.max(ajuste, Math.min(0, -nutrition.delta)); // DEC-062: con bajo peso, un ajuste guardado tampoco crea un déficit
      if (ajuste) nutrition = computeNutrition(p, metrics, targets, ajuste);
      // Sin déficit (por el mínimo de calorías o por un ajuste que llega al gasto) no se muestra ritmo ni fecha.
      if (targets) targets.sinDeficit = p.goal === 'cut' && nutrition.delta >= 0;
      if (pausaDeficit) nutrition.timing = nutrition.timing.slice(0, 3); // sin el consejo de pesarse para recibir ajustes
      if (pausaDeficit) { nutrition.warnings.unshift({ level: 'danger', text: pausaDeficit.texto }); if (pausaDeficit.motivo === 'senales') nutrition.sources.push('IOC_REDS'); }
    }
    // La casilla general del tamizaje no dice cuál condición es: se pide precisar, porque con diabetes o de los riñones no hay dieta.
    if (nutrition && p.health.screening.cvMetabolicRenal) nutrition.warnings.push({ level: 'warn', text: 'Marcaste una condición cardiovascular, metabólica o renal. Si es diabetes o de los riñones, no sigas esta dieta: indícalo en Salud, en tus datos. Si es del corazón, consulta con tu médico antes de seguirla.' });
    const supplements = menor || health.dietBlock ? [] : K.SUPPLEMENTS.filter(s => p.goal !== 'bulk' || s.source !== 'HELMS_NUT');
    const warnings = [].concat(metrics.warnings, targets ? targets.warnings : [], nutrition ? nutrition.warnings : [], health.warnings);
    const sourcesUsed = unique([metrics.bmrMethod].concat(targets ? ['NAVY', 'KOURI', 'ACE_BF', 'ASHWELL', 'ROSSOW', 'IFBB_RULES'] : [], menor ? ['IOC_REDS'] : [], nutrition ? nutrition.sources : [], supplements.map(s => s.source), health.sources));
    return {
      generatedAt: today, input: p, metrics, targets, nutrition, health, pausaDeficit, supplements, warnings, sourcesUsed,
      disclaimer: 'Esta app aplica recomendaciones publicadas en revisiones por pares y posicionamientos oficiales de sociedades científicas. No sustituye la valoración de un médico, un dietista-nutricionista colegiado ni un entrenador certificado. Ante enfermedad, embarazo, trastornos alimentarios o uso de fármacos, consulta antes de aplicar cualquier plan.',
    };
  }

  // DEC-009: reconstruye los datos de salud desde los campos planos del
  // formulario (mismo patrón que laggingMuscles/availablePlates: grupos de
  // checkboxes que comparten `name`, reunidos acá en listas/objetos).
  function normalizeHealth(src) {
    src = src || {};
    // normalizeProfile se llama tanto sobre datos frescos del formulario
    // (campos planos: healthSymptoms, diabetesType, injuryZones...) como
    // sobre un perfil YA normalizado y guardado (donde esos campos planos
    // no existen más: solo existe `health`, ya anidado). `diabetesType`
    // es un <select>, siempre viaja en el envío del formulario exista o
    // no cada checkbox marcado, así que sirve para distinguir ambos casos
    // sin depender de que algún checkbox en particular esté tildado.
    if (!('diabetesType' in src) && src.health) return src.health;
    const toList = v => Array.isArray(v) ? v : (v ? [v] : []);
    const validZones = (K.INJURY_ZONES || []);
    const zones = unique(toList(src.injuryZones).filter(z => validZones.indexOf(z) !== -1));
    const diagnosedSet = new Set(toList(src.injuryDiagnosed));
    const painSet = new Set(toList(src.injuryPainNow));
    // clearanceDate: el formulario nunca la envía; la fija la pantalla de
    // pausa al confirmar la autorización profesional y se conserva entre
    // ediciones con carryOverInjuryClearances (DEC-011).
    const injuries = zones.map(zone => ({ zone, diagnosed: diagnosedSet.has(zone), painNow: painSet.has(zone), clearanceDate: null }));
    const diabetesType = ['type1', 'type2'].indexOf(src.diabetesType) !== -1 ? src.diabetesType : 'none';
    return {
      screening: {
        regularExercise: !!src.healthRegularExercise,
        cvMetabolicRenal: !!src.healthCvMetabolicRenal,
        symptoms: !!src.healthSymptoms,
        medicalClearance: !!src.healthMedicalClearance,
      },
      diabetes: { type: diabetesType, medication: !!src.healthDiabetesMed },
      diet: { renal: !!src.healthRenal, pregnancy: src.sex === 'F' && !!src.healthPregnancy, eatingDisorder: !!src.healthEatingDisorder }, // DEC-061
      injuries,
    };
  }

  // DEC-011: al guardar el formulario se reconstruyen las lesiones desde los
  // campos planos y la autorización de cada zona se perdería. Se conserva la
  // fecha de las zonas que siguen declaradas; una zona nueva, o una que se
  // quitó y se volvió a agregar, vuelve a pedirla.
  function carryOverInjuryClearances(prevHealth, nextHealth) {
    const prev = {};
    ((prevHealth && prevHealth.injuries) || []).forEach(i => { if (i.clearanceDate) prev[i.zone] = i.clearanceDate; });
    return Object.assign({}, nextHealth, {
      injuries: (nextHealth.injuries || []).map(i => Object.assign({}, i, { clearanceDate: prev[i.zone] || i.clearanceDate || null })),
    });
  }

  // DEC-011 (re-autorización): conserva la fecha de autorización de las zonas
  // que siguen declaradas (carryOverInjuryClearances) y la INVALIDA en las que
  // empeoraron respecto de lo guardado antes de editar: el dolor actual subió
  // (de "sin dolor" a "con dolor") o el diagnóstico cambió (en cualquier
  // sentido). Si el dolor baja o no cambia nada, la autorización se mantiene.
  // Una zona invalidada vuelve a pasar por advertencia → derivación →
  // confirmación fechada, el mismo flujo de la primera vez.
  function reconcileInjuryClearances(prevHealth, nextHealth) {
    const carried = carryOverInjuryClearances(prevHealth, nextHealth);
    const was = {};
    ((prevHealth && prevHealth.injuries) || []).forEach(i => { was[i.zone] = i; });
    return Object.assign({}, carried, {
      injuries: carried.injuries.map(i => {
        const before = was[i.zone];
        const worsened = !!before && ((!!i.painNow && !before.painNow) || !!i.diagnosed !== !!before.diagnosed);
        // `clearanceInvalidated` marca las zonas que PERDIERON una autorización ya
        // dada porque empeoraron (la pantalla de pausa lo explica, a diferencia de
        // la primera autorización). Se mantiene mientras la zona siga sin confirmar.
        // Solo existe la clave cuando vale true.
        const reauth = worsened ? (!!before.clearanceDate || !!before.clearanceInvalidated) : (!!before && !!before.clearanceInvalidated && !i.clearanceDate);
        const next = worsened ? Object.assign({}, i, { clearanceDate: null }) : i;
        return reauth ? Object.assign({}, next, { clearanceInvalidated: true }) : next;
      }),
    });
  }

  // Zonas que hoy esperan una confirmación NUEVA porque empeoraron después de
  // haber sido autorizadas (no las que nunca se autorizaron).
  function zonesPendingReauthorization(health) {
    return ((health && health.injuries) || []).filter(i => i.clearanceInvalidated && !i.clearanceDate).map(i => i.zone);
  }

  /* ---------- DEC-009 (Privacidad): export e import sin datos de salud ---------- */

  // Campos planos del formulario que normalizeHealth sabe leer: un archivo
  // armado a mano o por otra versión podría traerlos en vez de `health`.
  const HEALTH_FORM_FIELDS = ['healthRegularExercise', 'healthCvMetabolicRenal', 'healthSymptoms', 'healthMedicalClearance', 'healthDiabetesMed', 'healthRenal', 'healthPregnancy', 'healthEatingDisorder', 'diabetesType', 'injuryZones', 'injuryDiagnosed', 'injuryPainNow'];

  function stripHealthFields(data) {
    const copy = Object.assign({}, data);
    delete copy.health;
    HEALTH_FORM_FIELDS.forEach(k => { delete copy[k]; });
    return copy;
  }

  function healthHasContent(h) {
    const s = (h && h.screening) || {}, d = (h && h.diabetes) || {}, c = (h && h.diet) || {}, al = (h && h.alergias) || {}, conAlergias = ['marcadas', 'quitados', 'tolerados', 'etiquetas'].some(k => (al[k] || []).length) || !!al.sospecha;
    return !!(s.regularExercise || s.cvMetabolicRenal || s.symptoms || s.medicalClearance || (d.type && d.type !== 'none') || d.medication || c.renal || c.pregnancy || c.eatingDisorder || ((h && h.senales) || []).length || conAlergias || ((h && h.injuries) || []).length);
  }

  // Copia del perfil lista para exportar: sin `health` (tamizaje, diabetes,
  // lesiones y fechas de autorización por zona), sin `painFlags` y sin el
  // dolor registrado en cada serie (`workouts[].pain`). Tampoco lleva `ajusteDieta` (DEC-056), `descarga` (DEC-057), `cumplimiento` (DEC-062), `platos` (DEC-063), `diario` (DEC-072) ni `planGuardado` (core-v2): el plan trae las lesiones declaradas
  // (`perfil.zonas`), que son salud; al importar se regenera. No muta el original.
  function exportProfile(profile) {
    const out = {};
    Object.keys(profile).forEach(k => { if (k !== 'painFlags' && k !== 'planGuardado' && k !== 'ajusteDieta' && k !== 'cumplimiento' && k !== 'platos' && k !== 'diario' && k !== 'descarga' && k !== 'guiasVistas') out[k] = profile[k]; });
    out.data = stripHealthFields(profile.data || {});
    delete out.data.excluidos; // DEC-070: hay listas que la app solo acepta con una lesión declarada, así que exportarlas la delataría (DEC-009).
    if (Array.isArray(profile.workouts)) out.workouts = profile.workouts.map(w => { const c = Object.assign({}, w); delete c.pain; return c; });
    // DEC-060: `conDolor` es dato de salud. DEC-058: la marca `cima` con series sin hacer delata que hubo dolor (DEC-009). DEC-057: la descarga tampoco sale. Al importar, se vuelve a contar por las series.
    if (Array.isArray(profile.sessions)) out.sessions = profile.sessions.map(s => { const c = Object.assign({}, s); delete c.cima; delete c.conDolor; delete c.descarga; return c; });
    return JSON.parse(JSON.stringify(out));
  }

  // B-001 / DEC-018: restaura el entrenamiento registrado de un item importado. El export lleva `workouts` y
  // `sessions` (sin el dolor por serie, DEC-009) y el import los descartaba: un ciclo export -> import perdía todo el
  // entrenamiento. Se descartan las filas mal formadas y SIEMPRE se quita `pain` (un archivo de otra versión podría
  // traerlo; DEC-009: el dolor no entra al perfil por el import). Si una fila trae `profileId`, se remapea al perfil
  // nuevo (el import siempre crea un perfil nuevo con id nuevo). `droppedPain` avisa si se descartó algún dolor.
  // B-080: una fecha que no es un día real en `AAAA-MM-DD` dejaba la app en blanco al abrirla. La fila que la trae cuenta como mal formada.
  const esFecha = x => { if (typeof x !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(x)) return false; const d = new Date(x + 'T00:00:00Z'); return !isNaN(d) && d.toISOString().slice(0, 10) === x; };
  const esObjeto = x => !!x && typeof x === 'object' && !Array.isArray(x);

  function importedTraining(item, newProfileId) {
    const isRow = x => esObjeto(x) && typeof x.sessionId === 'string' && x.sessionId !== '' && esFecha(x.date);
    // DEC-023: una serie sin `setKey` (anterior a DEC-015) ya no se puede editar ni borrar, así que no se importa.
    const esSerie = x => isRow(x) && typeof x.setKey === 'string' && x.setKey !== '';
    const remap = row => { const c = Object.assign({}, row); if ('profileId' in c && newProfileId) c.profileId = newProfileId; return c; };
    let droppedPain = false;
    const workouts = (Array.isArray(item.workouts) ? item.workouts : []).filter(esSerie).map(w => {
      const c = remap(w);
      if (c.pain != null) droppedPain = true;
      delete c.pain;
      return c;
    });
    const sessions = (Array.isArray(item.sessions) ? item.sessions : []).filter(isRow).map(remap);
    sessions.forEach(s => { delete s.cima; delete s.conDolor; delete s.descarga; }); // DEC-009: tampoco entran, aunque el archivo los traiga
    return { workouts, sessions, droppedPain };
  }

  // Arma el perfil a guardar desde un item importado. Ignora (y no guarda)
  // `health`, los campos planos de salud y `painFlags`, también en archivos
  // exportados por la versión anterior que sí los incluían. `droppedHealth`
  // avisa si el archivo traía algo de salud con contenido (o dolor por serie).
  // B-001: también restaura `workouts` y `sessions` (sin dolor), con `profileId` remapeado a `newProfileId`.
  function prepareImportedProfile(item, today, newProfileId) {
    const training = importedTraining(item, newProfileId), log = (Array.isArray(item.log) ? item.log : []).filter(x => esObjeto(x) && esFecha(x.date));
    const largo = l => (Array.isArray(l) ? l.length : 0), data = normalizeProfile(stripHealthFields(item.data));
    if (data.targetDate && !esFecha(data.targetDate)) data.targetDate = '';
    const droppedHealth = healthHasContent(normalizeHealth(item.data)) || !!(item.painFlags && Object.keys(item.painFlags).length) || training.droppedPain;
    return {
      createdAt: esFecha(item.createdAt) ? item.createdAt : today, updatedAt: today,
      data, log,
      workouts: training.workouts, sessions: training.sessions,
      droppedHealth, droppedRows: largo(item.log) + largo(item.workouts) + largo(item.sessions) - log.length - training.workouts.length - training.sessions.length,
    };
  }

  // Perfiles locales con lesiones declaradas que se parecen al que se va a
  // importar (mismo id de exportación o mismo nombre). El import siempre crea
  // un perfil NUEVO, así que no pisa nada, pero el nuevo queda sin lesiones y
  // conviene avisarlo antes.
  function localHealthConflicts(localProfiles, item) {
    const name = ((item.data && item.data.name) || '').toString().trim();
    return localProfiles.filter(p => (p.id === item.id || p.data.name === name) && ((p.data.health && p.data.health.injuries) || []).length > 0);
  }

  function normalizeProfile(src) {
    const n = v => { const x = parseFloat(v); return isFinite(x) ? x : 0; };
    const sex = src.sex === 'F' ? 'F' : 'M';
    let division = src.division;
    if (!K.DIVISIONS[division] || K.DIVISIONS[division].sex !== sex) division = sex === 'M' ? 'general_m' : 'general_w';
    const validMuscles = Object.keys(K.MUSCLE_LABELS);
    const laggingRaw = Array.isArray(src.laggingMuscles) ? src.laggingMuscles : (src.laggingMuscles ? [src.laggingMuscles] : []);
    const laggingMuscles = unique(laggingRaw.filter(m => validMuscles.includes(m)));
    return {
      name: (src.name || 'Perfil').toString().trim(),
      sex, age: n(src.age), heightCm: n(src.heightCm), weightKg: n(src.weightKg),
      bodyFatPct: n(src.bodyFatPct), neckCm: n(src.neckCm), waistCm: n(src.waistCm), hipCm: n(src.hipCm),
      activity: src.activity || 'moderate',
      level: ['novice', 'intermediate', 'advanced'].includes(src.level) ? src.level : 'intermediate',
      daysPerWeek: n(src.daysPerWeek) || 4,
      division, goal: ['cut', 'bulk', 'maintain'].includes(src.goal) ? src.goal : 'cut',
      targetDate: src.targetDate || '', targetBf: n(src.targetBf), classicLimitLb: n(src.classicLimitLb),
      ritmo: Object.prototype.hasOwnProperty.call(RITMO_CUT, src.ritmo) ? src.ritmo : 'normal', // DEC-066
      prefMacro: Object.prototype.hasOwnProperty.call(FRACCION_GRASA, src.prefMacro) ? src.prefMacro : 'equilibrio', // DEC-062
      comidas: [3, 4, 5, 6].includes(n(src.comidas)) ? n(src.comidas) : 4, // DEC-062: 3 o más con proteína (ISSN_2026, p. 14)
      laggingMuscles, healthGoal: !!src.healthGoal,
      barbellRow: !!src.barbellRow, // DEC-022: el remo con barra solo entra si el usuario lo elige
      health: normalizeHealth(src), // DEC-009
      // Fase 5: ajustes de la barra cargada. No participan de ningún cálculo
      // de volumen/calorías/selección de ejercicios, solo de la vista de
      // discos del modo sesión.
      plateUnit: src.plateUnit === 'lb' ? 'lb' : 'kg',
      barWeight: (() => { const w = parseFloat(src.barWeight); return w > 0 ? w : (src.plateUnit === 'lb' ? 45 : 20); })(),
      availablePlates: Array.isArray(src.availablePlates) && src.availablePlates.length
        ? src.availablePlates.map(Number).filter(n => n > 0)
        : (src.plateUnit === 'lb' ? [55, 45, 35, 25, 10, 5, 2.5] : [25, 20, 15, 10, 5, 2.5, 1.25]),
    };
  }

  function validateProfile(src) {
    const p = normalizeProfile(src);
    const errors = [];
    if (!p.name) errors.push('Pon un nombre al perfil.');
    if (!(p.age >= 14 && p.age <= 90)) errors.push('Edad entre 14 y 90 años.');
    if (!(p.heightCm >= 130 && p.heightCm <= 230)) errors.push('Estatura entre 130 y 230 cm.');
    if (!(p.weightKg >= 35 && p.weightKg <= 250)) errors.push('Peso entre 35 y 250 kg.');
    if (p.bodyFatPct && !(p.bodyFatPct >= 3 && p.bodyFatPct <= 60)) errors.push('% de grasa entre 3 y 60.');
    if (p.targetBf && !(p.targetBf >= 3 && p.targetBf <= 40)) errors.push('% de grasa objetivo entre 3 y 40.');
    return errors;
  }

  function unique(arr) { return arr.filter((v, i) => v && arr.indexOf(v) === i); }

  return { esMenor, bmrMifflin, bmrKatch, bodyFatNavy, ffmi, computeHealthScreen, buildPlan, normalizeProfile, validateProfile, carryOverInjuryClearances, reconcileInjuryClearances, zonesPendingReauthorization, exportProfile, prepareImportedProfile, localHealthConflicts, healthHasContent, PISO_KCAL, DEFICIT_MAXIMO, DEFICIT_MODERADO_KCAL, IMC_BAJO, SENALES };
});
