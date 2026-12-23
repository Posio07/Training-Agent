/* Núcleo del generador · núcleo v2 (B-039, DEC-023). Conectado a la app en el corte (docs/specs/nucleo-v2.md, "El corte").
 *
 * Registro único de reglas (docs/specs/nucleo-v2.md, "Registro único de reglas"). Todo número del núcleo
 * vive acá y en ningún otro lado: las reglas de entrenamiento en REGLAS y, aparte, los ajustes y cálculos en
 * PARAMETROS (DEC-043). Cada regla lleva:
 *   id, valor, unidad, dec (DEC de origen), nivel (E1 a E4, o M: manual de referencia), fuente (texto citable o "criterio de diseño"),
 *   fuentes (ids de KNOWLEDGE.SOURCES que respalda la regla), tipo (estricta | aviso), paso (del algoritmo
 *   de reparto, 1 a 7, o 'fuera' si es de un bloque fuera del núcleo), estado (implementada | pendiente),
 *   cuando (condición del perfil para que la regla, y sus fuentes, estén activas; sin ella, siempre activa)
 *   y origen (dónde vivía el número antes del corte: `VALIDATOR_RULES` o `engine.js`).
 *
 * Requisito de B-039: una fuente aparece en el plan solo cuando la regla que respalda está activa (`cuando`): ver estaActiva().
 *
 * `estado`: 'implementada' si el código de core-v2 la lee con regla() o valor(); 'pendiente' si ninguna
 * lógica la lee todavía (la usará el reparto, paso 2 de la construcción). Un test comprueba el estado
 * contra el uso real (CLAUDE.md, regla 3). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CORE_V2_REGISTRO = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const CRITERIO = 'criterio de diseño';
  const SIN_RESPALDO_PUNTUAL = 'rango general consistente con la literatura; valores puntuales sin respaldo, criterio de diseño E4';
  const PELLAND = 'Pelland JC et al. 2026, Sports Med 56(2):481-505, doi 10.1007/s40279-025-02344-w';
  const ACSM_2026 = 'ACSM 2026, postura sobre prescripción del entrenamiento de fuerza: infografía oficial (~10 series por grupo muscular a la semana para hipertrofia)';
  const KEOGH_TUNG = 'Keogh y Winwood 2017, Sports Med 47(3):479-501 (PMID 27328853) y Tung et al. 2024, BMJ Open Sport Exerc Med 10(4):e001884 (PMID 39650568): dónde ocurren las lesiones, no cómo evitarlas';
  const OMS_2020 = 'Bull FC et al. 2020, Br J Sports Med 54(24):1451-1462, doi 10.1136/bjsports-2020-102955 (PMID 33239350); directrices de la OMS 2020 (ISBN 9789240015128): 150 a 300 min por semana de actividad aeróbica moderada, el extremo inferior como mínimo de salud para la población general (aplicarlo a un plan de definición es una extrapolación)';

  // Fuentes de DEC-043. Las páginas son las de docs/specs/registro-simplificado.md (NSCA: las del PDF completo, no las impresas).
  const NSCA_5 = 'NSCA, Essentials of Strength Training and Conditioning, 5.ª ed. (Haff y colaboradores, eds.)';
  const ACSM_2026_TEXTO = 'ACSM 2026 (Currier et al., Med Sci Sports Exerc 58(4):851-872, PMID 41843416; texto completo sin los apéndices en línea)';
  const CRITERIO_PROPIO = 'criterio propio de la app: ninguna fuente fija este valor';
  // Etiqueta de un manual de referencia (DEC-043): no es un estudio. Vale menos que E1, E2 y E3, y más que E4.
  const MANUAL = 'M';

  const DEFINICION = { goal: 'cut' };

  // e(): una entrada del registro. `estado` arranca en 'pendiente'; las que lee catalogo.js se marcan abajo.
  const e = (id, valor, unidad, dec, nivel, fuente, props) => Object.assign({
    id, valor, unidad, dec, nivel, fuente, fuentes: [], tipo: 'estricta', paso: null, estado: 'pendiente', cuando: null, origen: null,
  }, props);

  const REGLAS = [
    /* ---- Paso 1 · capacidad en minutos (DEC-024) ---- */
    e('DESCANSO_MULTIARTICULAR_S', 150, 's', 'DEC-024', MANUAL, NSCA_5 + ', p. 1254 (2 a 3 min)', { paso: 1, estado: 'implementada', origen: 'engine.js (descanso 150 s)', nota: 'Es también el descanso de las series de back-off (DEC-043).' }),
    e('DESCANSO_AISLAMIENTO_S', 75, 's', 'DEC-024', MANUAL, NSCA_5 + ', p. 1254 (60 a 90 s)', { paso: 1, estado: 'implementada', origen: 'engine.js (descanso 75 s)', nota: 'Cae dentro del rango de la fuente.' }),
    e('DESCANSO_PISO_RESPALDADO_S', 60, 's', 'DEC-024', 'E2', 'Singer et al. 2024, Front Sports Act Living 6:1429789 (PMID 39205815) y otras; leídas en resumen. E2 con salvedad: respalda un piso de 60 a 90 s, no los valores por tipo de ejercicio', { paso: 1, origen: 'DECISIONS.md DEC-024', nota: 'Ningún descanso del registro puede bajar de este piso (test).' }),

    /* ---- Paso 2 · restricciones de seguridad ---- */
    e('MAX_LUMBAR_ALTA_POR_SESION', 1, 'ejercicios', 'DEC-022', 'E4', CRITERIO_PROPIO + '; para el contexto: ' + KEOGH_TUNG, { paso: 2, estado: 'implementada', tipo: 'aviso', origen: 'VALIDATOR_RULES.maxLumbarHighPerSession', nota: 'A2. Ninguna fuente prueba que el tope prevenga lesiones.' }),
    // DEC-040: tope de series de lumbar `media` por sesión, análogo a A2 pero en series. Restricción dura del relleno, de la cuota
    // y del ejercicio directo semanal; un patrón obligatorio entra aunque lo pase y el aviso único lo dice.
    e('MAX_SERIES_LUMBAR_MEDIA_POR_SESION', 8, 'series', 'DEC-040', 'E4', CRITERIO_PROPIO + '; para el contexto: ' + KEOGH_TUNG, { paso: 2, estado: 'implementada', reviewRequired: true, origen: 'DEC-040 (decisión de Emanuel, 2026-11-13: tope de 8)', nota: 'Parametrizable. Ninguna fuente prueba que el tope prevenga lesiones ni mide la compresión lumbar de los ejercicios de nivel media: el nivel del hip thrust (media) es criterio de diseño E4, `a_verificar`, confianza baja (revisión del investigador, 2026-11-13). Pendiente de revisión del investigador.' }),
    e('UMBRAL_DOLOR_BANDERA', 5, '0-10', 'DEC-011', 'E4', 'Pain-Monitoring Model (Thomeé 1997; adaptado en Silbernagel et al. 2007, Am J Sports Med 35(6):897-906, PMID 17307888). Umbral verificado en una fuente secundaria (Sprague et al. 2021); la especificación registra además la lectura del texto completo, pp. 899 y 902', { paso: 2, estado: 'implementada', fuentes: ['SILBERNAGEL_2007'], origen: 'VALIDATOR_RULES.painFlagThreshold', nota: 'A6. Marcado para revisión. Se usa como techo. La fuente solo estudió el tendón de Aquiles; aplicarlo a otras zonas es una extrapolación.' }),
    e('DOLOR_SESIONES_MINIMAS', 2, 'sesiones', 'DEC-011', 'E4', CRITERIO, { paso: 2, estado: 'implementada', origen: 'VALIDATOR_RULES.painAdviceMinSessions', nota: 'Sesiones distintas con dolor sobre el umbral en la misma zona (DEC-034; el motor viejo contaba por patrón).' }),
    e('DOLOR_VENTANA_DIAS', 28, 'días', 'DEC-011', 'E4', CRITERIO, { paso: 2, estado: 'implementada', origen: 'VALIDATOR_RULES.painAdviceWindowDays', nota: 'Últimas 4 semanas, contadas hacia atrás.' }),
    e('DOLOR_SESIONES_LIMPIAS_DESMARCAR', 2, 'sesiones distintas seguidas', 'DEC-034', 'E4', CRITERIO, { paso: 2, estado: 'implementada', origen: 'engine.js (applyPainReading: cleanStreak >= 2)', nota: 'A6. La marca de dolor de una zona se limpia con dos sesiones DISTINTAS seguidas sin pasarse del umbral (DEC-009 y DEC-011).' }),
    e('MAX_HOMBRO_ALTO_POR_SESION', 2, 'ejercicios', 'DEC-034', 'E4', KEOGH_TUNG, { paso: 2, estado: 'implementada', tipo: 'aviso', origen: 'docs/specs/validador-fase3.md (A4)', nota: 'A4. Solo se activa si A6 registró dolor de hombro; sin esa bandera no se avisa (saltaba en el 71 % de los 360 planes). Ninguna fuente prueba que el tope prevenga lesiones.' }),

    // DEC-047: indicación de técnica al entrenar con lesión de hombro declarada. Es un texto: no cambia ejercicios, series ni planes.
    e('TECNICA_HOMBRO_APERTURAS', { zona: 'shoulder', variantes: ['chest.fly_cable', 'chest.fly_pecdeck'], texto: 'Mantén los codos un poco por delante de los hombros y por debajo de su altura.' }, 'texto por variante', 'DEC-047', 'E4', 'Durall CJ, Manske RC, Davies GJ 2001, Strength Cond J 23(5):10-18, doi 10.1519/00126548-200110000-00002, p. 12: opinión clínica (texto completo)', { paso: 2, estado: 'implementada', tipo: 'aviso', origen: 'DEC-047', nota: 'No está probado que reduzca el dolor ni las lesiones.' }),
    e('TECNICA_HOMBRO_PRESS_INCLINADO', { zona: 'shoulder', variantes: ['chest.incline_press_db'], texto: 'No bajes los codos por detrás del cuerpo ni los abras en línea con los hombros.' }, 'texto por variante', 'DEC-047', 'E4', 'aplicación de la app a partir de Durall CJ, Manske RC, Davies GJ 2001, Strength Cond J 23(5):10-18, pp. 11-12 (opinión clínica; texto completo)', { paso: 2, estado: 'implementada', tipo: 'aviso', origen: 'DEC-047', nota: 'La frase es de la app, no de los autores. No está probado que reduzca el dolor ni las lesiones.' }),

    /* ---- Paso 3 · estructura ---- */
    e('SERIES_MIN_POR_EJERCICIO', 2, 'series', 'DEC-026', 'E1', ACSM_2026_TEXTO + ', p. 865: aconseja a los adultos sanos completar al menos dos series por ejercicio', { paso: 5, estado: 'implementada', origen: 'engine.js (mínimo de series por ejercicio)', nota: 'E1 como mínimo por ejercicio (DEC-045). La cuota por sub-patrón, el ejercicio directo semanal y el paseo del granjero usan el mismo número, pero son lectura de la app.' }),

    /* ---- Paso 4 · necesidad semanal y demandas mínimas ---- */
    e('NECESIDAD_SEMANAL_POR_NIVEL', { advanced: 18, intermediate: 14, novice: 10 }, 'series por semana', 'DEC-026', 'E4', SIN_RESPALDO_PUNTUAL, { paso: 4, estado: 'implementada', origen: 'engine.js (volumen base 18/14/10)', nota: 'Contexto: ACSM 2026 (PMID 41843416), pp. 856 y 865, según docs/specs/registro-simplificado.md. No fija estos tres valores; el 14 es punto medio entre 10 y 18.' }),
    e('FACTOR_NECESIDAD_DEFINICION', 0.85, '×', 'DEC-001', 'E4', SIN_RESPALDO_PUNTUAL, { paso: 4, estado: 'implementada', cuando: DEFINICION, origen: 'engine.js (×0,85)', nota: 'Se aplica una sola vez, sobre la necesidad.' }),
    e('FACTOR_NECESIDAD_ENFASIS', 1.25, '×', 'DEC-001', 'E4', CRITERIO_PROPIO, { paso: 4, estado: 'implementada', origen: 'engine.js (×1,25 énfasis y rezagados)', nota: 'Rezagados y énfasis de la división; se aplica una sola vez, sobre la necesidad.' }),
    e('FACTOR_NECESIDAD_GRUPO_CHICO', 0.6, '×', 'DEC-026', 'E4', CRITERIO_PROPIO, { paso: 4, estado: 'implementada', origen: 'engine.js (×0,6 grupos chicos)', nota: 'Aprobado el 2026-11-07 como criterio de diseño.' }),
    e('TOPE_SEMANAL_SERIES', 20, 'series por semana', 'DEC-049', 'E4', ACSM_2026_TEXTO + ', p. 865: el beneficio se aplana hacia 18-20 series por semana. La fuente no lo fija como tope', { paso: 4, estado: 'implementada', origen: 'engine.js (tope de 20 para rezagados)', nota: 'Tope de la necesidad semanal de todos los músculos (antes, solo de los rezagados).' }),
    // El mínimo de 4 series por semana (NECESIDAD_MINIMA_SERIES) se eliminó en el paso 2: era redundante (DEC-026, análisis del 2026-11-08).
    e('PISO_SEMANAL_GRUPO', 10, 'series fraccionadas por semana', 'DEC-017', 'E1', ACSM_2026, { paso: 4, estado: 'implementada', origen: 'VALIDATOR_RULES.minWeeklySetsPerMuscle', nota: 'Piso protector de los grupos mayores; se informa para todos (T11, aprobado). Verificado contra el material oficial del ACSM, no contra el artículo completo.' }),
    e('FACTOR_PISO_MANTENIMIENTO', 0.5, '×', 'DEC-017', 'E4', 'Spiering et al. 2021, J Strength Cond Res 35(5):1449-1458 (revisión narrativa), p. 1456: se mantiene con 33 a 66 % menos de volumen. El 0,5 cae en ese rango, pero la fuente no lo fija', { paso: 4, estado: 'implementada', fuentes: ['SPIERING_MANT_2021'], origen: 'VALIDATOR_RULES.maintenanceFloorFactor', nota: 'Convención alineada con DEC-001: el grupo con énfasis reducido solo se mantiene. Es también el factor del énfasis reducido y el del mínimo de los grupos chicos (DEC-043).' }),
    e('FRECUENCIA_MINIMA_GRUPOS_MAYORES', 2, 'sesiones por semana', 'DEC-010', 'E1', 'ACSM 2026, postura sobre prescripción del entrenamiento de fuerza (resumen)', { paso: 4, estado: 'implementada', tipo: 'aviso', origen: 'VALIDATOR_RULES.minWeeklyFrequencyMajorGroups', nota: 'DEC-036: un grupo mayor que entrena menos días que este mínimo entra al aviso único; no se fuerza (el ACSM 2026 dice que, con igual volumen, la frecuencia no cambia los resultados).' }),

    /* ---- Paso 5 · relleno por cobertura marginal ---- */
    e('MAX_SERIES_FRACCIONADAS_MUSCULO_SESION', 11, 'series fraccionadas', 'DEC-025', 'E3', 'Remmert JF et al. 2026, Sports Med, doi 10.1007/s40279-026-02590-6 (leído en resumen): cerca de 11 series fraccionadas por sesión, más series no dan una mejora detectable; los autores piden interpretarlo con cautela y no lo dan como límite superior', { paso: 5, estado: 'implementada', origen: 'VALIDATOR_RULES.maxFractionalSetsPerMuscleSession', nota: 'R1. Desde el corte es restricción del reparto (DEC-025); ganan las demandas mínimas si chocan.' }),
    e('PESO_SERIE_DIRECTA', 1, 'series', 'DEC-014', 'E2', PELLAND + ' (E2 con salvedad; texto completo leído el 2026-12-22)', { paso: 5, estado: 'implementada', origen: 'VALIDATOR_RULES.directSetWeight', nota: 'Conteo fraccionado: convención global, nunca por ejercicio.' }),
    e('PESO_SERIE_INDIRECTA', 0.5, 'series', 'DEC-014', 'E4', PELLAND + ': 0,5 es la convención del modelo de mejor ajuste, declarada por los autores como supuesto y heurística', { paso: 5, estado: 'implementada', origen: 'VALIDATOR_RULES.secondaryMuscleWeight', nota: 'El valor 0,5 es criterio de diseño.' }),

    /* ---- Paso 6 · orden y top set ---- */
    e('ORDEN_POR_DEMANDA', true, 'regla', 'DEC-022', MANUAL, NSCA_5 + ', p. 1218; Keogh y Winwood 2017 (PMID 27328853), p. 28 del manuscrito aceptado; ' + ACSM_2026_TEXTO + ', p. 855', { paso: 6, estado: 'implementada', origen: 'VALIDATOR_RULES.sessionOrderByDemand', nota: 'A1. La hipertrofia es similar en cualquier orden (Nunes et al. 2021, solo resumen); proteger la espalda como motivo es criterio de diseño.' }),
    e('TOP_SET_REPETICIONES', [4, 6], 'repeticiones', 'DEC-002', MANUAL, NSCA_5 + ', p. 1237', { paso: 6, estado: 'implementada', origen: 'engine.js (top set 4–6)' }),
    e('TOP_SET_RIR', [1, 2], 'RIR', 'DEC-002', MANUAL, NSCA_5 + ', p. 1241', { paso: 6, estado: 'implementada', origen: 'engine.js (RIR 1–2)' }),
    e('TOP_SET_PORCENTAJE_1RM', 85, '% del 1RM, aproximado', 'DEC-048', MANUAL, NSCA_5 + ', p. 1237 (fuerza: 85 % o más, 6 repeticiones o menos)', { paso: 6, estado: 'implementada', fuentes: ['NSCA_5'], origen: 'DEC-048', nota: 'NSCA pide 85 % o más; con RIR 1-2 sale algo menos, por eso el texto dice cerca de. Las series siguientes (back-off) son series normales de hipertrofia: usan INTENSIDAD_PORCENTAJE_1RM.' }),
    e('TOP_SET_DIAS_POR_PATRON', 1, 'días por semana', 'DEC-049', 'E4', NSCA_5 + ', p. 1241: propone un solo día pesado por semana en los ejercicios principales y los demás más livianos. Es una estrategia que sugiere, no un límite; contarlo por patrón es lectura de la app', { paso: 6, estado: 'implementada', fuentes: ['NSCA_5'], origen: 'DEC-049', nota: 'Si un patrón es el principal de dos días, solo el primero lleva top set; el otro cambia de variante.' }),
    e('DESCANSO_TOP_SET_S', 180, 's', 'DEC-024', MANUAL, NSCA_5 + ', p. 1253 (2 a 5 min)', { paso: 1, estado: 'implementada', origen: 'engine.js (180 s del top set)' }),

    /* ---- Paso 2b de la construcción · estructura del reparto (pedido por Emanuel, 2026-11-08; DEC-029) ---- */
    e('SERIES_MIN_PATRON_PRINCIPAL', 3, 'series de trabajo', 'DEC-029', MANUAL, NSCA_5 + ', p. 1249 (intermedio y avanzado: 3 series o más; novato: 1 a 3)', { paso: 3, estado: 'implementada', origen: 'pedido de Emanuel (2026-11-08); DEC-049 (antes 4)', nota: 'Mínimo de series de trabajo del patrón principal de cada sesión (el top set más sus back-offs): recibe su volumen en la estructura, antes del relleno.' }),
    e('MAX_SERIES_POR_EJERCICIO', 5, 'series por ejercicio y sesión', 'DEC-053', MANUAL, NSCA_5 + ', p. 1250 (3 a 6 series). Amirthalingam T et al. 2017, J Strength Cond Res 31(11):3109-3119, doi 10.1519/JSC.0000000000001747 (19 hombres entrenados, 6 semanas: 10 series no dieron más que 5; los autores recomiendan 4 a 6)', { paso: 5, estado: 'implementada', origen: 'pedido de Emanuel (2026-11-08, DEC-031); sin excepciones desde DEC-053', nota: 'Tope real: al llegar a 5, el reparto elige otro ejercicio. El ensayo es chico, solo de hombres y probó el tope en ejercicios multiarticulares; en aislamientos se aplica por extensión.' }),

    /* ---- Paso 2 de la construcción · reparto: entradas nuevas (propuestas, nivel 2) ---- */
    /* ---- Paso 4 · sub-patrones del músculo (DEC-037) ---- */
    // Un músculo se cubre con movimientos que no son intercambiables: la abducción de cadera no sustituye a la extensión,
    // ni el jalón al remo. El mapa agrupa los PATRONES que aportan a cada músculo en sub-patrones, para que una cuota
    // pueda exigir volumen en cada uno (la cuota llega en el paso siguiente de DEC-037; acá solo se informa la cobertura).
    // Clave reservada `otros`: el patrón aporta al músculo pero no cuenta para ninguna cuota. Todo patrón que aporte a un
    // músculo del mapa tiene que estar en exactamente una lista; un test de datos lo exige.
    // Solo se abren los tres músculos que pidió Emanuel (2026-11-12); abrir los demás es otra decisión.
    e('SUB_PATRONES_POR_MUSCULO', {
      glutes: {
        extension_cadera: ['sentadilla', 'prensa', 'zancada', 'puente_cadera', 'patada_gluteo'],
        abduccion_cadera: ['abduccion_cadera'],
      },
      back: {
        tiron_vertical: ['tiron_vertical'],
        tiron_horizontal: ['tiron_horizontal'],
        otros: ['pullover'],
      },
      hamstrings: {
        bisagra_cadera: ['bisagra'],
        flexion_rodilla: ['flexion_rodilla'],
      },
    }, 'patrones por sub-patrón', 'DEC-037', 'E4', ACSM_2026_TEXTO + ', p. 866: las direcciones horizontal y vertical pueden considerarse para el tren superior. En este mapa solo toca la espalda', { paso: 4, estado: 'implementada', origen: 'DEC-037 (pedido de Emanuel, 2026-11-12)', nota: 'Es un criterio de equilibrio entre movimientos, no una exigencia de la evidencia; qué patrón entra en cada sub-patrón es lectura de la app. Pendiente de validar por el investigador: qué movimientos cubren qué porción de cada músculo. La patada de glúteo entra en extensión de cadera (es extensión, no abducción) y el pullover queda sin cuota (no es tirón vertical ni horizontal).' }),
    e('EXCLUSIONES_POR_LESION', {
      shoulder: ['chest.bench_press_barbell', 'chest.dip_parallel', 'chest.press_machine', 'shoulders.press_overhead_barbell', 'shoulders.press_overhead_db', 'shoulders.press_overhead_db_seated', 'triceps.close_grip_press', 'triceps.dips'],
      elbow: ['biceps.curl_barbell', 'biceps.curl_ez', 'triceps.close_grip_press', 'triceps.dips'],
      wrist: ['chest.bench_press_barbell', 'back.row_barbell', 'back.row_pendlay', 'biceps.curl_barbell', 'biceps.curl_ez'],
      lower_back: ['back.row_barbell', 'back.row_pendlay', 'quads.squat_back', 'quads.squat_hack', 'hamstrings.rdl', 'shoulders.press_overhead_barbell', 'shoulders.press_overhead_db'],
      hip: ['quads.squat_back', 'quads.squat_hack', 'quads.lunge', 'quads.bulgarian_split_squat', 'glutes.bulgarian_hip', 'functional.bulgarian_db'],
      knee: ['quads.squat_back', 'quads.squat_hack', 'quads.lunge', 'quads.bulgarian_split_squat', 'quads.leg_extension', 'functional.bulgarian_db'],
      ankle: ['quads.lunge', 'quads.bulgarian_split_squat', 'glutes.bulgarian_hip', 'calves.calf_raise_standing', 'functional.bulgarian_db'],
    }, 'variantes por zona', 'DEC-009', 'E4', CRITERIO_PROPIO, { paso: 2, estado: 'implementada', origen: 'knowledge.js (INJURY_EXCLUSIONS)', nota: 'Mapa cerrado de DEC-009 (capa 3) expresado por variante. DEC-044 (aceptado) suma el press banca con barra en hombro (según la especificación: NSCA 5.ª ed., p. 166-167 y 1636; Keogh y Winwood 2017, PDF 16 y 53) y los dos press militares de pie en espalda baja (prudencia, sin fuente directa: se apoya en el perfil articular del catálogo). Que un ejercicio esté excluido sigue siendo criterio de la app. DEC-047: las cifras de Keogh, tabla 8 (PDF 53), no se usan como evidencia de riesgo, porque el resumen de Raske y Norlin 2002 (PMID 11912096), de donde salen, no halló correlación entre lesión de hombro y ningún ejercicio; la exclusión del press banca se mantiene por NSCA y prudencia; la cita de PDF 53 queda solo como registro de lo que citó DEC-044.' }),

    /* ---- Fuera del núcleo v2 · cardio y funcionales (los números se registran; la lógica no cambia) ---- */
    e('CARDIO_MINIMO_SALUD', 150, 'min por semana', 'DEC-005', 'E1', OMS_2020, { paso: 'fuera', estado: 'implementada', fuentes: ['WHO_PA'], origen: 'engine.js (piso de 150 min con la bandera)', nota: 'DEC-050: es la meta de todos los perfiles y fases (antes, solo con la bandera salud/funcional en definición).' }),
    e('CARDIO_SESIONES', 3, 'sesiones por semana, como mínimo', 'DEC-050', MANUAL, NSCA_5 + ', p. 1521: hace falta más de 2 sesiones por semana para mejorar el VO2máx', { paso: 'fuera', estado: 'implementada', fuentes: ['NSCA_5'], origen: 'engine.js (3 sesiones con la bandera)' }),
    e('CARDIO_INTENSIDAD_PORCENTAJE_FCMAX', [72, 82], '% de la FC máxima', 'DEC-026', MANUAL, NSCA_5 + ', p. 1524 (zona 2) y pp. 1537-1538 (ritmo de conversación)', { paso: 'fuera', estado: 'implementada', fuentes: ['NSCA_5'], origen: 'engine.js (60–70 % FCmáx)', nota: 'DEC-050 (antes 60-70 % para todos). La escala viene de atletas de resistencia: manda el ritmo de conversación y el porcentaje orienta. Solo para quien hace ejercicio regular y no declara una condición ni síntomas.' }),
    e('CARDIO_INTENSIDAD_PRUDENTE_PORCENTAJE_FCMAX', [60, 70], '% de la FC máxima', 'DEC-050', 'E4', CRITERIO_PROPIO + '; cae en la zona 1 de ' + NSCA_5 + ', p. 1524 (60-72 %)', { paso: 'fuera', estado: 'implementada', fuentes: ['NSCA_5'], origen: 'engine.js (60–70 % FCmáx)', nota: 'Para quien declara una condición o síntomas, o no marcó que hace ejercicio regular (no se sabe).' }),
    e('CARDIO_SEPARACION_HORAS', 3, 'horas', 'DEC-050', 'E2', 'Schumann et al. 2022, Sports Med 52(3):601-612, PMID 34757594 (metaanálisis de 43 estudios; texto completo): el cardio no frenó la fuerza máxima ni el músculo; la fuerza explosiva sí bajó, más en la misma sesión que con 3 h o más de separación', { paso: 'fuera', estado: 'implementada', fuentes: ['SCHUMANN_2022'], origen: 'DEC-050', nota: 'La diferencia entre la misma sesión y 3 h o más no fue significativa entre subgrupos. El mismo artículo cita otro metaanálisis (Petré et al.) que vio menos fuerza máxima solo en personas entrenadas y con todo en la misma sesión; no se leyó.' }),
    e('DIAS_POR_SEMANA', [2, 6], 'días por semana', 'spec núcleo v2', 'E4', 'criterio de diseño dentro de lo que describe ' + NSCA_5 + ', p. 1213 (de 2 a 7 sesiones por semana según el nivel)', { paso: 3, estado: 'implementada', origen: 'docs/specs/nucleo-v2.md (splits de 3 a 6 días)', nota: 'Mínimo y máximo de días de entrenamiento por semana que acepta el reparto. DEC-051: el mínimo baja de 3 a 2.' }),
    e('DIAS_RECOMENDADOS_POR_NIVEL', { novice: [2, 3], intermediate: [3, 4], advanced: [4, 6] }, 'días por semana', 'DEC-051', MANUAL, NSCA_5 + ', p. 1213 (principiante 2-3, intermedio 3-4, avanzado 4-7)', { paso: 3, estado: 'implementada', tipo: 'aviso', fuentes: ['NSCA_5'], origen: 'DEC-051', nota: 'Es una recomendación del formulario: no limita lo que elige el usuario. El 7 del manual queda en 6, el máximo de la app. Si el perfil no trae días, se usa el mínimo del nivel.' }),

    /* ---- Fuera del núcleo v2 · intensidad, progresión y descarga (requisito del corte de B-039; DEC-033; revisión del investigador 2026-11-08) ---- */
    // Los valores son los de los textos fijos que tenía el motor viejo (engine.js). El nivel es el más conservador de los que propuso el investigador;
    // las lecturas completas están en docs/research/intensidad-progresion-descarga.md. Solo hubo lectura del texto completo del ACSM 2009
    // (pp. 687-695) y del ACSM 2026 (pp. 851-866), en copias de terceros; Helms 2015 y el resto, solo resúmenes.
    e('INTENSIDAD_REPETICIONES_PRINCIPAL', [6, 12], 'repeticiones', 'DEC-033', MANUAL, NSCA_5 + ', p. 1249', { paso: 'fuera', estado: 'implementada', fuentes: ['NSCA_5', 'ACSM_2026'], origen: 'engine.js (texto de intensidad)', nota: 'NSCA: 6-12 es la fila de intermedio (novato 8-12, avanzado 3-12). Es también el rango de los ejercicios principales del catálogo (DEC-048). El ACSM 2026 dice que la carga no influye en la hipertrofia y no da un rango de repeticiones; ante un choque manda el ACSM.' }),
    e('INTENSIDAD_PORCENTAJE_1RM', [67, 80], '% del 1RM', 'DEC-033', MANUAL, NSCA_5 + ', p. 1238 (hipertrofia: 67-80 %)', { paso: 'fuera', estado: 'implementada', fuentes: ['NSCA_5', 'ACSM_2026'], origen: 'engine.js (texto de intensidad)', nota: 'DEC-048 (antes 70-80 %). Es una guía, no una zona única: el ACSM 2026 (pp. 855-856) encontró hipertrofia similar de 30 % a 100 % del 1RM. Una serie de 15 repeticiones queda algo por debajo de 67 % (NSCA, p. 1229).' }),
    e('INTENSIDAD_RIR', [2, 3], 'repeticiones en reserva', 'DEC-033', 'E4', ACSM_2026_TEXTO + ', p. 865: series cerca del fallo o con 2-3 repeticiones en reserva; pp. 865-866: no hay datos para fijar una cifra exacta. ' + NSCA_5 + ', p. 1232', { paso: 'fuera', estado: 'implementada', fuentes: ['ACSM_2026', 'NSCA_5'], origen: 'engine.js (texto de intensidad)', nota: 'DEC-048 (antes 1-3: el 1 no salía de ninguna fuente leída). Las fuentes proponen el rango, pero no lo fijan.' }),
    e('INTENSIDAD_REPETICIONES_ASISTENCIA', [8, 15], 'repeticiones', 'DEC-048', 'E4', NSCA_5 + ', p. 1229: los ejercicios de asistencia no deben ser más pesados que 8RM. El 15 es criterio de la app; el ACSM 2026 (p. 856) no fija un rango', { paso: 'fuera', estado: 'implementada', fuentes: ['NSCA_5'], origen: 'engine.js (texto de intensidad) y catálogo', nota: 'Rango de todo lo que no es ejercicio principal. Reemplaza cuatro rangos del catálogo sin fuente (8-12, 10-15, 12-15 y el tope de 15).' }),
    e('REPETICIONES_PROPIAS', { vacuum: [5, 8], carga_transportada: [20, 40] }, 'etiqueta por patrón', 'DEC-048', 'E4', CRITERIO, { paso: 'fuera', estado: 'implementada', origen: 'catálogo (vacuum y paseo del granjero)', nota: 'Dos ejercicios que no se cuentan como los demás: conservan su etiqueta de siempre. La del paseo del granjero no dice la unidad.' }),
    e('PROGRESION_CARGA', [2.5, 10], '% de aumento de carga', 'DEC-048', MANUAL, NSCA_5 + ', pp. 1242-1243', { paso: 'fuera', estado: 'implementada', fuentes: ['NSCA_5'], origen: 'engine.js (texto de progresión)', nota: 'Una sola regla. El manual pide aumentos menores en el tren superior y da cerca de 5 % como ejemplo; no parte el rango en dos.' }),
    e('PROGRESION_REPETICIONES_EXTRA', 2, 'repeticiones sobre el objetivo', 'DEC-048', MANUAL, NSCA_5 + ', pp. 1241-1242 (regla "2 por 2")', { paso: 'fuera', estado: 'implementada', fuentes: ['NSCA_5'], origen: 'engine.js (texto de progresión)', nota: 'En la última serie. El manual advierte que la regla no mira la técnica y puede acercar al fallo: por eso el texto pide buena técnica y repeticiones en reserva.' }),
    e('PROGRESION_SESIONES_SEGUIDAS', 2, 'sesiones seguidas', 'DEC-048', MANUAL, NSCA_5 + ', pp. 1241-1242 (regla "2 por 2")', { paso: 'fuera', estado: 'implementada', fuentes: ['NSCA_5'], origen: 'engine.js (texto de progresión)' }),
    e('DESCARGA_INTERVALO_SEMANAS', [4, 6], 'semanas', 'DEC-033', 'E4', 'Práctica habitual, no efecto demostrado: Bell et al. 2023, Sports Med Open 9(1):87, PMID 37730925, p. 2 (4 a 6 semanas; consenso Delphi de entrenadores que no votó un intervalo); Rogerson et al. 2024, Sports Med Open 10(1):26, PMID 38499934 (encuesta: media de 5,6 semanas); Bell et al. 2025, Strength Cond J, doi 10.1519/SSC.0000000000000910, tabla 3 (4 a 8 semanas)', { paso: 'fuera', estado: 'implementada', fuentes: ['BELL_2023', 'BELL_2025', 'ROGERSON_2024'], origen: 'engine.js (texto de descarga)' }),
    e('DESCARGA_REDUCCION_VOLUMEN_PORCENTAJE', 50, '% del volumen', 'DEC-033', 'E4', 'Bell et al. 2025, Strength Cond J, doi 10.1519/SSC.0000000000000910, tabla 3 (40 a 60 % menos volumen con necesidad de recuperación moderada)', { paso: 'fuera', estado: 'implementada', fuentes: ['BELL_2025'], origen: 'engine.js (texto de descarga)', nota: 'Opinión experta para atletas de fuerza y físico: no define «moderada» ni explica de dónde sale el porcentaje.' }),
    e('DESCARGA_DURACION_SEMANAS', 1, 'semanas', 'DEC-033', MANUAL, NSCA_5 + ', p. 1599 (práctica aceptada, no efecto demostrado)', { paso: 'fuera', estado: 'implementada', fuentes: ['NSCA_5'], origen: 'engine.js (texto de descarga)' }),
    e('AVISO_DESCARGA_EJERCICIOS_MIN', 3, 'ejercicios comparados', 'DEC-057', 'E4', CRITERIO_PROPIO + '. Las fuentes piden mirar el rendimiento (Bell et al. 2025, Strength Cond J, doi 10.1519/SSC.0000000000000910, pp. 7-9), sin decir en cuántos ejercicios', { paso: 'fuera', estado: 'implementada', tipo: 'aviso', origen: 'DEC-057', nota: 'Con menos ejercicios comparados no se avisa por rendimiento. El aviso pide además que baje la mayoría, también criterio propio.' }),

  ];

  /* ---- No son reglas de entrenamiento (DEC-043): ajustes que el usuario puede cambiar y constantes de cálculo. No llevan nivel ni fuente. ---- */
  // p(): una entrada de esta lista; `clase` es 'ajuste' o 'calculo'.
  const p = (id, valor, unidad, dec, clase, props) => Object.assign({ id, valor, unidad, dec, clase, estado: 'pendiente', origen: null }, props);

  const PARAMETROS = [
    p('TIEMPO_DISPONIBLE_POR_DEFECTO_MIN', 75, 'min por sesión', 'propuesta del agente', 'ajuste', { paso: 1, estado: 'implementada', origen: 'propuesta del agente (nivel 2)', nota: 'Capacidad de la sesión cuando el perfil no declara su tiempo. 75 min está dentro del rango de las sesiones del motor viejo (53 a 82 min en el perfil de Emanuel). Emanuel lo confirma o lo cambia.' }),
    p('MAX_EJERCICIOS_PRIORITARIOS', 3, 'variantes', 'spec núcleo v2', 'ajuste', { paso: 3, estado: 'implementada', origen: 'docs/specs/nucleo-v2.md', nota: 'Decidido por Emanuel (2026-11-07).' }),
    p('ENFASIS_POR_DIVISION', {
      bodybuilding_m: { up: ['back', 'quads'], down: [] },
      classic_m: { up: ['shoulders', 'back', 'quads'], down: [] },
      physique_m: { up: ['shoulders', 'back', 'abs'], down: ['quads', 'hamstrings', 'glutes'] },
      physique_w: { up: ['shoulders', 'back', 'quads'], down: [] },
      figure_w: { up: ['shoulders', 'back', 'glutes'], down: [] },
      bikini_w: { up: ['glutes', 'hamstrings', 'shoulders'], down: ['quads', 'chest', 'biceps', 'triceps'] },
      wellness_w: { up: ['glutes', 'quads', 'hamstrings'], down: ['chest', 'shoulders', 'biceps', 'triceps'] },
      general_m: { up: [], down: [] },
      general_w: { up: [], down: [] },
    }, 'grupos', 'DEC-001', 'ajuste', { paso: 4, estado: 'implementada', origen: 'engine.js (EMPHASIS_MAP)', nota: 'Tabla de datos (grupos con énfasis ×1,25 y reducido ×0,5 por división), copiada tal cual del motor viejo.' }),
    p('SEGUNDOS_EJECUCION_SERIE', 45, 's', 'DEC-024', 'calculo', { paso: 1, estado: 'implementada', origen: 'VALIDATOR_RULES.setExecutionSeconds', nota: 'Transición más ejecución por serie. Supuesto fijo: se calibrará con los tiempos reales del modo sesión.' }),
    p('DIAS_SEMANA', 7, 'días', 'DEC-057', 'calculo', { paso: 'fuera', estado: 'implementada', origen: 'DEC-057 (conversión de semanas a días)' }),
    p('FACTOR_UNILATERAL', 2, '×', 'DEC-007', 'calculo', { paso: 1, estado: 'implementada', origen: 'engine.js (unilateralFactor)', nota: 'Los unilaterales cuentan ambos lados.' }),
    p('PESO_SIN_RELACION', 0, 'series', 'DEC-014', 'calculo', { paso: 5, estado: 'implementada', origen: 'VALIDATOR_RULES.noRelationWeight', nota: 'Relación ninguna o a_verificar cuenta 0.' }),
    // DEC-037 punto 5 y DEC-039: el relleno ordena por la evidencia de la relación del ejercicio con el músculo de su grupo (mejor primero).
    p('ORDEN_EVIDENCIA', ['verificado', 'verificado (1 estudio)', 'probable', 'a_verificar'], 'niveles, de mejor a peor', 'DEC-037', 'calculo', { paso: 5, estado: 'implementada', reviewRequired: true, origen: 'DEC-037 punto 5 (criterio de diseño del agente a pedido de Emanuel, 2026-11-12)', nota: 'Solo ordena candidatos factibles: la evidencia no mueve pesos ni relaciones (regla 4 de CLAUDE.md). Pendiente de revisión del investigador: si un ejercicio con mejor evidencia debe ganar siempre sobre uno con menos redundancia.' }),
    p('DIVISOR_1RM_EPLEY', 30, 'repeticiones', 'DEC-015', 'calculo', { paso: 6, estado: 'implementada', origen: 'app.js (1RM estimado con la fórmula de Epley: peso × (1 + repeticiones / 30))', nota: 'Solo para el récord y el progreso por variante: informativo, no entra en ningún cálculo del plan.' }),
  ];

  const POR_ID = {};
  REGLAS.concat(PARAMETROS).forEach(r => { if (POR_ID[r.id]) throw new Error('Regla duplicada en el registro: ' + r.id); POR_ID[r.id] = r; });

  // Las reglas que lee código de core-v2 (catalogo.js) pasan a 'implementada' desde su propia definición
  // (arriba); acá solo se valida que el id existe cuando alguien lo pide.
  function regla(id) {
    if (!POR_ID[id]) throw new Error('Regla inexistente en el registro: ' + id);
    return POR_ID[id];
  }
  const valor = id => regla(id).valor;

  // ¿La condición `cuando` de la regla se cumple con este perfil? Una condición es un objeto de igualdades
  // sobre campos del perfil ({ goal: 'cut', healthGoal: true }); sin condición, la regla siempre está activa.
  function estaActiva(r, perfil) {
    if (!r.cuando) return true;
    const p = perfil || {};
    return Object.keys(r.cuando).every(k => p[k] === r.cuando[k]);
  }

  return { REGLAS, PARAMETROS, regla, valor, estaActiva };
});
