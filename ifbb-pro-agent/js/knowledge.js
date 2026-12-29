/* Base de conocimiento del agente: fuentes, divisiones, etiquetas, suplementos y
 * discos. Todo valor numérico usado por el motor sale de una fuente identificada
 * aquí, y las claves de SOURCES se citan desde engine.js, desde el registro de
 * reglas del núcleo nuevo (js/core-v2/registro.js) y desde la interfaz.
 *
 * El catálogo de ejercicios, el aporte por músculo, el perfil articular y las
 * reglas numéricas de entrenamiento NO viven acá: son del núcleo nuevo
 * (js/core-v2/catalogo.js y js/core-v2/registro.js), que el corte conectó
 * (DEC-023, B-039).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.KNOWLEDGE = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const SOURCES = {
    MIFFLIN: {
      id: 'MIFFLIN',
      short: 'Mifflin-St Jeor 1990 / Frankenfield 2005',
      title: 'Mifflin MD et al. A new predictive equation for resting energy expenditure in healthy individuals. Am J Clin Nutr 1990;51:241-7. Validada como la ecuación más precisa por Frankenfield D et al., J Am Diet Assoc 2005;105:775-89 (revisión sistemática de la Academy of Nutrition and Dietetics).',
      url: 'https://pubmed.ncbi.nlm.nih.gov/15883556/',
      type: 'Revisión sistemática / guía clínica',
    },
    KATCH: {
      id: 'KATCH',
      short: 'Katch-McArdle (Cunningham 1991)',
      title: 'Cunningham JJ. Body composition as a determinant of energy expenditure: a synthetic review and a proposed general prediction equation. Am J Clin Nutr 1991;54(6):963-9. Solo el resumen. Ecuación basada en masa libre de grasa, útil en personas con mucha masa muscular.',
      url: 'https://pubmed.ncbi.nlm.nih.gov/1957828/',
      type: 'Artículo revisado por pares',
    },
    NAVY: {
      id: 'NAVY',
      short: 'Hodgdon & Beckett 1984 (US Navy)',
      title: 'Hodgdon JA, Beckett MB. Prediction of percent body fat for U.S. Navy men/women from body circumferences and height. Naval Health Research Center, Reports 84-11 y 84-29, 1984. Error típico ±3-4 % frente a DXA.',
      url: 'https://apps.dtic.mil/sti/citations/ADA143890',
      type: 'Informe técnico institucional',
    },
    HELMS_NUT: {
      id: 'HELMS_NUT',
      short: 'Helms, Aragon & Fitschen 2014 (JISSN)',
      title: 'Helms ER, Aragon AA, Fitschen PJ. Evidence-based recommendations for natural bodybuilding contest preparation: nutrition and supplementation. J Int Soc Sports Nutr 2014;11:20. Proteína 2,3-3,1 g/kg de masa magra, grasa 15-30 % kcal, resto carbohidrato, pérdida 0,5-1 % del peso/semana.',
      url: 'https://pubmed.ncbi.nlm.nih.gov/24864135/',
      type: 'Revisión revisada por pares',
    },
    HELMS_TRAIN: {
      id: 'HELMS_TRAIN',
      short: 'Helms et al. 2015 (J Sports Med Phys Fitness)',
      title: 'Helms ER, Fitschen PJ, Aragon AA, Cronin J, Schoenfeld BJ. Recommendations for natural bodybuilding contest preparation: resistance and cardiovascular training. J Sports Med Phys Fitness 2015;55(3):164-78. Cada grupo muscular ≥2 veces/semana, mayoría de repeticiones en 6-12 al 70-80 % 1RM, ~40-70 repeticiones por grupo y sesión, cardio mínimo necesario. No se leyó el texto completo (solo el resumen).',
      url: 'https://pubmed.ncbi.nlm.nih.gov/24998610/',
      type: 'Revisión revisada por pares',
    },
    IRAKI: {
      id: 'IRAKI',
      short: 'Iraki et al. 2019 (Sports)',
      title: 'Iraki J, Fitschen P, Espinar S, Helms E. Nutrition recommendations for bodybuilders in the off-season: a narrative review. Sports 2019;7(7):154. Superávit ~10-20 %, ganancia 0,25-0,5 % del peso/semana, proteína 1,6-2,2 g/kg, grasa 0,5-1,5 g/kg, carbohidrato ≥3-5 g/kg, 3-6 comidas con 0,40-0,55 g/kg de proteína cada una.',
      url: 'https://doi.org/10.3390/sports7070154',
      type: 'Revisión revisada por pares',
    },
    ISSN_PROT: {
      id: 'ISSN_PROT',
      short: 'ISSN Position Stand: Proteína (Jäger 2017)',
      title: 'Jäger R et al. International Society of Sports Nutrition Position Stand: protein and exercise. J Int Soc Sports Nutr 2017;14:20. 1,4-2,0 g/kg/día para la mayoría; 2,3-3,1 g/kg/día en déficit calórico para conservar masa magra.',
      url: 'https://pubmed.ncbi.nlm.nih.gov/28642676/',
      type: 'Posicionamiento oficial de sociedad científica',
    },
    ISSN_DIET: {
      id: 'ISSN_DIET',
      short: 'ISSN Position Stand: Dietas y composición corporal (Aragon 2017)',
      title: 'Aragon AA et al. International Society of Sports Nutrition position stand: diets and body composition. J Int Soc Sports Nutr 2017;14:16. La pérdida de grasa depende de un déficit calórico sostenido; la distribución de macronutrientes es secundaria una vez cubierta la proteína.',
      url: 'https://pubmed.ncbi.nlm.nih.gov/28630601/',
      type: 'Posicionamiento oficial de sociedad científica',
    },
    ISSN_2026: {
      id: 'ISSN_2026',
      short: 'ISSN Position Stand: Dietas para bajar de peso (Aragon 2026)',
      title: 'Aragon AA et al. International Society of Sports Nutrition position stand: diets for body weight reduction. J Int Soc Sports Nutr 2026;23(1):2740266. Texto completo. Llama dieta de baja energía a la de 800 a 1200 kcal al día y pide cautela por posibles carencias de nutrientes; el mínimo de 1200 es criterio de la app, no del documento.',
      url: 'https://doi.org/10.1080/15502783.2026.2740266',
      type: 'Posicionamiento oficial de sociedad científica',
    },
    IOC_REDS: {
      id: 'IOC_REDS',
      short: 'Consenso del Comité Olímpico Internacional sobre REDs (Mountjoy 2023)',
      title: 'Mountjoy M et al. International Olympic Committee consensus statement on relative energy deficiency in sport (REDs). Br J Sports Med 2023;57:1073-1098. Texto completo. Recomienda medir la composición corporal antes de los 18 años solo por razones médicas; no quitarles calorías es criterio de la app.',
      url: 'https://doi.org/10.1136/bjsports-2023-106994',
      type: 'Consenso de expertos',
    },
    AHA_2021: {
      id: 'AHA_2021',
      short: 'Guía de alimentación de la Asociación Americana del Corazón (Lichtenstein 2021)',
      title: '2021 Dietary Guidance to Improve Cardiovascular Health: A Scientific Statement From the American Heart Association. Circulation 2021;144:e472-e487. Texto completo. Es una guía para la salud del corazón, no para ganar músculo.',
      url: 'https://doi.org/10.1161/CIR.0000000000001031',
      type: 'Posicionamiento oficial de sociedad científica',
    },
    EAACI_2025: {
      id: 'EAACI_2025',
      short: 'Guía europea de alergia alimentaria (Santos 2025)',
      title: 'Santos AF et al. EAACI guidelines on the management of IgE-mediated food allergy. Allergy 2025;80:14-36. Texto completo. Pide evitar el alimento que causa la alergia y seguir comiendo los que se toleran. Revisar la etiqueta en la app es criterio propio.',
      url: 'https://doi.org/10.1111/all.16345',
      type: 'Guía clínica',
    },
    ACG_2023: {
      id: 'ACG_2023',
      short: 'Guía de celiaquía del Colegio Americano de Gastroenterología (Rubio-Tapia 2023)',
      title: 'Rubio-Tapia A et al. American College of Gastroenterology Guidelines Update: Diagnosis and Management of Celiac Disease. Am J Gastroenterol 2023;118(1):59-76. Texto completo. Tiene una corrección (doi 10.14309/ajg.0000000000002210) que no se ha podido leer.',
      url: 'https://doi.org/10.14309/ajg.0000000000002075',
      type: 'Guía clínica',
    },
    LIM_2021: {
      id: 'LIM_2021',
      short: 'Proteína animal o vegetal y músculo (Lim 2021)',
      title: 'Lim MT et al. Animal Protein versus Plant Protein in Supporting Lean Mass and Muscle Strength: A Systematic Review and Meta-Analysis of Randomized Controlled Trials. Nutrients 2021;13(2):661. Texto completo. Comparó sobre todo lácteos con soya: no dice nada directo de otros alimentos.',
      url: 'https://doi.org/10.3390/nu13020661',
      type: 'Metaanálisis',
    },
    RABER_2021: {
      id: 'RABER_2021',
      short: 'Anotar lo que se come para bajar de peso (Raber 2021)',
      title: 'Raber M et al. A systematic review of the use of dietary self-monitoring in behavioural weight loss interventions: delivery, intensity and effectiveness. Public Health Nutr 2021. 59 estudios con adultos con sobrepeso u obesidad: bajaron más de peso que el grupo de comparación en 27 de 44 que anotaban todo y en 10 de 15 que anotaban solo una parte. No separa el efecto de anotar del resto del programa.',
      url: 'https://doi.org/10.1017/S136898002100358X',
      type: 'Revisión sistemática',
    },
    USDA_SR: {
      id: 'USDA_SR',
      short: 'Composición de alimentos de USDA',
      title: 'U.S. Department of Agriculture, Agricultural Research Service. FoodData Central, SR Legacy, abril de 2018. Las marcas de alérgenos no son de USDA: son criterio de la app.',
      url: 'https://fdc.nal.usda.gov/',
      type: 'Base de datos oficial',
    },
    GARTHE: {
      id: 'GARTHE',
      short: 'Ritmo de pérdida de peso en deportistas (Garthe 2011)',
      title: 'Garthe I et al. Effect of two different weight-loss rates on body composition and strength and power-related performance in elite athletes. Int J Sport Nutr Exerc Metab 2011;21(2):97-104. Texto completo. 24 deportistas de élite: el grupo de 0,7 % por semana ganó masa magra y el de 1,4 % previsto, no. El límite de 25 % es criterio de la app.',
      url: 'https://pubmed.ncbi.nlm.nih.gov/21558571/',
      type: 'Ensayo aleatorizado',
    },
    MURPHY: {
      id: 'MURPHY',
      short: 'Déficit y ganancia de músculo (Murphy y Koehler 2022)',
      title: 'Murphy C, Koehler K. Energy deficiency impairs resistance training gains in lean mass but not strength: a meta-analysis and meta-regression. Scand J Med Sci Sports 2022;32(1):125-137. Texto completo. Un déficit de unas 500 kcal al día frenó la ganancia de masa magra, en promedio y sobre todo en personas sedentarias.',
      url: 'https://pubmed.ncbi.nlm.nih.gov/34623696/',
      type: 'Metaanálisis',
    },
    ISSN_CREATINE: {
      id: 'ISSN_CREATINE',
      short: 'ISSN Position Stand: Creatina (Kreider 2017)',
      title: 'Kreider RB et al. ISSN position stand: safety and efficacy of creatine supplementation in exercise, sport, and medicine. J Int Soc Sports Nutr 2017;14:18. 3-5 g/día de monohidrato de creatina (o 0,3 g/kg/día 5-7 días de carga).',
      url: 'https://pubmed.ncbi.nlm.nih.gov/28615996/',
      type: 'Posicionamiento oficial de sociedad científica',
    },
    ISSN_CAFFEINE: {
      id: 'ISSN_CAFFEINE',
      short: 'ISSN Position Stand: Cafeína (Guest 2021)',
      title: 'Guest NS et al. ISSN position stand: caffeine and exercise performance. J Int Soc Sports Nutr 2021;18:1. 3-6 mg/kg 60 min antes del ejercicio mejora el rendimiento.',
      url: 'https://pubmed.ncbi.nlm.nih.gov/33388079/',
      type: 'Posicionamiento oficial de sociedad científica',
    },
    ISSN_BA: {
      id: 'ISSN_BA',
      short: 'ISSN Position Stand: Beta-alanina (Trexler 2015)',
      title: 'Trexler ET et al. ISSN position stand: beta-alanine. J Int Soc Sports Nutr 2015;12:30. 4-6 g/día durante ≥2-4 semanas mejora esfuerzos de 1-4 min.',
      url: 'https://pubmed.ncbi.nlm.nih.gov/26175657/',
      type: 'Posicionamiento oficial de sociedad científica',
    },
    SPIERING_MANT_2021: {
      id: 'SPIERING_MANT_2021',
      short: 'Spiering et al. 2021 (J Strength Cond Res, mantenimiento)',
      title: 'Spiering BA, Mujika I, Sharp MA, Foulis SA. Maintaining Physical Performance: The Minimal Dose of Exercise Needed to Preserve Endurance and Strength Over Time. J Strength Cond Res 2021;35(5):1449-58. Revisión narrativa (se leyó el texto completo): la fuerza y el tamaño muscular (al menos en jóvenes) se mantienen hasta 32 semanas con muy poco volumen y frecuencia siempre que se mantenga la intensidad relativa de carga; la intensidad parece ser la variable clave para mantener. No describe el formato de serie pesada más series livianas ni la fase de definición.',
      url: 'https://pubmed.ncbi.nlm.nih.gov/33629972/',
      type: 'Revisión revisada por pares',
    },
    SCHOENFELD_VOL: {
      id: 'SCHOENFELD_VOL',
      short: 'Schoenfeld, Ogborn & Krieger 2017 (J Sports Sci)',
      title: 'Schoenfeld BJ, Ogborn D, Krieger JW. Dose-response relationship between weekly resistance training volume and increases in muscle mass: a systematic review and meta-analysis. J Sports Sci 2017;35(11):1073-82. ≥10 series semanales por grupo muscular producen más hipertrofia que <10; relación dosis-respuesta.',
      url: 'https://pubmed.ncbi.nlm.nih.gov/27433992/',
      type: 'Metaanálisis',
    },
    SCHOENFELD_FREQ: {
      id: 'SCHOENFELD_FREQ',
      short: 'Schoenfeld, Ogborn & Krieger 2016 (Sports Med)',
      title: 'Schoenfeld BJ, Ogborn D, Krieger JW. Effects of resistance training frequency on measures of muscle hypertrophy: a systematic review and meta-analysis. Sports Med 2016;46(11):1689-97. Entrenar cada grupo muscular ≥2 veces por semana supera a 1 vez a igual volumen.',
      url: 'https://pubmed.ncbi.nlm.nih.gov/27102172/',
      type: 'Metaanálisis',
    },
    KOURI: {
      id: 'KOURI',
      short: 'Kouri et al. 1995 (Clin J Sport Med)',
      title: 'Kouri EM, Pope HG, Katz DL, Oliva P. Fat-free mass index in users and nonusers of anabolic-androgenic steroids. Clin J Sport Med 1995;5(4):223-8. FFMI normalizado a 1,80 m: ningún atleta natural superó 25,0.',
      url: 'https://pubmed.ncbi.nlm.nih.gov/7496846/',
      type: 'Artículo revisado por pares',
    },
    ROSSOW: {
      id: 'ROSSOW',
      short: 'Rossow et al. 2013; Kistler et al. 2014 (estudios de caso)',
      title: 'Rossow LM et al. Natural bodybuilding competition preparation and recovery: a 12-month case study. Int J Sports Physiol Perform 2013;8(5):582-92 (DXA: 14,8 % → 4,5 % en 6 meses). Kistler BM et al. Case study: natural bodybuilding contest preparation. Int J Sport Nutr Exerc Metab 2014;24(6):694-700. Hombres en tarima: ~4-6 % de grasa (DXA); mujeres físico/bikini: ~9-16 % según Hulmi 2017 y Rohrig 2017.',
      url: 'https://pubmed.ncbi.nlm.nih.gov/23412685/',
      type: 'Estudios de caso revisados por pares',
    },
    ACE_BF: {
      id: 'ACE_BF',
      short: 'ACE: categorías de porcentaje graso',
      title: 'American Council on Exercise. Grasa esencial: 2-5 % hombres, 10-13 % mujeres. Atletas: 6-13 % hombres, 14-20 % mujeres. Referencia de seguridad: no planificar por debajo de la grasa esencial.',
      url: 'https://www.acefitness.org/resources/everyone/tools-calculators/percent-body-fat-calculator/',
      type: 'Organismo certificador (NCCA)',
    },
    ASHWELL: {
      id: 'ASHWELL',
      short: 'Ashwell et al. 2012 (Obes Rev)',
      title: 'Ashwell M, Gunn P, Gibson S. Waist-to-height ratio is a better screening tool than waist circumference and BMI for adult cardiometabolic risk factors. Obes Rev 2012;13(3):275-86. Cintura < 0,5 × estatura como umbral de salud.',
      url: 'https://pubmed.ncbi.nlm.nih.gov/22106927/',
      type: 'Metaanálisis',
    },
    FIBER: {
      id: 'FIBER',
      short: 'Institute of Medicine 2005 (DRI)',
      title: 'Institute of Medicine. Dietary Reference Intakes for Energy, Carbohydrate, Fiber, Fat, Fatty Acids, Cholesterol, Protein, and Amino Acids. 2005. Fibra: 14 g por cada 1.000 kcal.',
      url: 'https://nap.nationalacademies.org/catalog/10490',
      type: 'Institución científica nacional',
    },
    EFSA_WATER: {
      id: 'EFSA_WATER',
      short: 'EFSA 2010: agua',
      title: 'EFSA Panel on Dietetic Products, Nutrition and Allergies (NDA). Scientific Opinion on Dietary Reference Values for water. EFSA Journal 2010;8(3):1459. Ingesta adecuada de agua TOTAL (agua de beber, otras bebidas y humedad de los alimentos): 2,0 L/día mujeres (P95 3,1 L) y 2,5 L/día hombres (P95 4,0 L), solo para clima moderado y actividad moderada (PAL 1,6). EFSA supone que el 20-30 % del agua total viene de los alimentos; no da una ingesta adecuada solo de bebidas ni una cifra de ajuste por sudor o ejercicio (solo dice que las pérdidas extremas hay que reponerlas). Texto completo leído en una copia institucional.',
      url: 'https://doi.org/10.2903/j.efsa.2010.1459',
      type: 'Agencia regulatoria',
    },
    IFBB_RULES: {
      id: 'IFBB_RULES',
      short: 'IFBB Professional League: reglamento por división',
      title: 'IFBB Professional League / NPC. Reglas y criterios de juicio de cada división (Bodybuilding, Classic Physique, Men\'s Physique, Women\'s Physique, Figure, Bikini, Wellness). La tabla de peso máximo por estatura de Classic Physique se actualizó en agosto de 2023 (subida de 2-7 lb) y de nuevo para 2025. Los valores de esta app son orientativos: verifica siempre el límite en el reglamento vigente antes de un chequeo de peso.',
      url: 'https://www.ifbbpro.com/rules/',
      type: 'Reglamento federativo',
    },
    WHO_PA: {
      id: 'WHO_PA',
      short: 'OMS 2020: actividad física y sedentarismo',
      title: 'World Health Organization. WHO guidelines on physical activity and sedentary behaviour. 2020. Recomienda ≥150-300 min/semana de actividad aeróbica moderada para la salud cardiovascular.',
      url: 'https://www.who.int/publications/i/item/9789240015128',
      type: 'Organismo regulatorio internacional',
    },
    RIEBE_2015: {
      id: 'RIEBE_2015',
      short: 'ACSM Position Stand: Tamizaje previo al ejercicio (Riebe 2015)',
      title: 'Riebe D, Franklin BA, Thompson PD, Garber CE, Whitfield GP, Magal M, Pescatello LS. Updating ACSM\'s recommendations for exercise preparticipation health screening. Med Sci Sports Exerc 2015;47(11):2473-9. Algoritmo de tamizaje: actividad habitual, enfermedad cardiovascular/metabólica/renal conocida y síntomas actuales, para decidir si se recomienda autorización médica antes de ejercicio de intensidad moderada a vigorosa.',
      url: 'https://pubmed.ncbi.nlm.nih.gov/26473759/',
      type: 'Posicionamiento oficial de sociedad científica',
    },
    COLBERG_2016: {
      id: 'COLBERG_2016',
      short: 'ADA Position Statement: Ejercicio y diabetes (Colberg 2016)',
      title: 'Colberg SR et al. Physical activity/exercise and diabetes: a position statement of the American Diabetes Association. Diabetes Care 2016;39(11):2065-79. Precauciones para evitar hipoglucemia asociada al ejercicio en personas que usan insulina u otros fármacos hipoglucemiantes: control de glucosa antes/después, carbohidrato de acción rápida disponible, reconocimiento de síntomas.',
      url: 'https://pubmed.ncbi.nlm.nih.gov/27926890/',
      type: 'Posicionamiento oficial de sociedad científica',
    },
    KANALEY_2022: {
      id: 'KANALEY_2022',
      short: 'ACSM Position Stand: Ejercicio en diabetes tipo 2 (Kanaley 2022)',
      title: 'Kanaley JA et al. Exercise/physical activity in individuals with type 2 diabetes: a consensus statement from the American College of Sports Medicine. Med Sci Sports Exerc 2022;54(2):353-68.',
      url: 'https://pubmed.ncbi.nlm.nih.gov/35029593/',
      type: 'Posicionamiento oficial de sociedad científica',
    },
    SILBERNAGEL_2007: {
      id: 'SILBERNAGEL_2007',
      short: 'Silbernagel et al. 2007 (Am J Sports Med)',
      title: 'Silbernagel KG, Thomeé R, Eriksson BI, Karlsson J. Continued sports activity, using a pain-monitoring model, during rehabilitation in patients with Achilles tendinopathy: a randomized controlled study. Am J Sports Med 2007;35(6):897-906. Aplica a la tendinopatía de Aquiles un modelo de monitoreo del dolor que se atribuye a Thomeé 1997 (dolor patelofemoral). Se leyó el texto completo (pp. 899 y 902): dolor de hasta 5/10 durante y después de la actividad, que debe ceder a la mañana siguiente y no subir de semana a semana. Solo estudió el tendón de Aquiles; aplicarlo a otras zonas es una extrapolación de la app.',
      url: 'https://pubmed.ncbi.nlm.nih.gov/17307888/',
      type: 'Artículo revisado por pares',
    },
    NHS_LOTHIAN_2024: {
      id: 'NHS_LOTHIAN_2024',
      short: 'Señales de alarma en la espalda baja (NHS Lothian 2024)',
      title: 'NHS Lothian. Serious lumbar spine conditions. Right Decisions, Escocia; revisado en octubre de 2024. Señales de sospecha de síndrome de cauda equina: debilidad importante o que avanza en las piernas, cambios al orinar o al sentir el recto lleno y adormecimiento de la entrepierna. La urgencia la respaldan Todd et al. 2025 (Br J Gen Pract, doi 10.3399/BJGP.2025.0122), leído solo en un extracto.',
      url: 'https://www.rightdecisions.scot.nhs.uk/msk-pathways/spine-pathways/lumbar-spine-pathways/supporting-information-on-relevant-conditions/serious-lumbar-spine-conditions',
      type: 'Guía de un servicio de salud',
    },
    ACSM_2026: {
      id: 'ACSM_2026',
      short: 'ACSM Position Stand: prescripción del entrenamiento de fuerza (Currier 2026)',
      title: 'Currier BS et al. American College of Sports Medicine Position Stand. Resistance Training Prescription for Muscle Function, Hypertrophy, and Physical Performance in Healthy Adults: An Overview of Reviews. Med Sci Sports Exerc 2026;58(4):851-872. Se leyó el texto completo, sin los apéndices en línea. Aconseja al menos dos series por ejercicio. Propone terminar a 2-3 repeticiones en reserva y dice que no hay datos para fijar una cifra exacta.',
      url: 'https://pubmed.ncbi.nlm.nih.gov/41843416/',
      type: 'Posicionamiento oficial de sociedad científica',
    },
    KEOGH_2017: {
      id: 'KEOGH_2017',
      short: 'Keogh y Winwood 2017 (Sports Med, lesiones)',
      title: 'Keogh JWL, Winwood PW. The Epidemiology of Injuries Across the Weight-Training Sports. Sports Med 2017;47(3):479-501. Se leyó el manuscrito aceptado. Describe dónde ocurren las lesiones en deportistas de competición; no prueba que un cambio las evite.',
      url: 'https://pubmed.ncbi.nlm.nih.gov/27328853/',
      type: 'Revisión sistemática',
    },
    NSCA_5: {
      id: 'NSCA_5',
      short: 'NSCA, Essentials of Strength Training and Conditioning (5.ª ed.)',
      title: 'NSCA. Essentials of Strength Training and Conditioning, 5.ª ed. (Haff y colaboradores, eds.). Se leyó por secciones. Es un manual para atletas, no un estudio.',
      type: 'Manual de referencia',
    },
    NSCA_TECNICA_3: {
      id: 'NSCA_TECNICA_3',
      short: 'NSCA, Exercise Technique Manual for Resistance Training (3.ª ed.)',
      title: 'NSCA. Exercise Technique Manual for Resistance Training, 3.ª ed. Human Kinetics. Se leyeron las fichas de los ejercicios citados en las guías. Es un manual, no un estudio.',
      type: 'Manual de referencia',
    },
    DELAVIER_3: {
      id: 'DELAVIER_3',
      short: 'Delavier, Strength Training Anatomy (3.ª ed.)',
      title: 'Delavier F. Strength Training Anatomy, 3.ª ed. Human Kinetics, 2010. Se leyeron las páginas de los ejercicios citados en las guías. Es un libro ilustrado de técnica, no un estudio.',
      type: 'Manual de referencia',
    },
    ACE_EJERCICIOS: {
      id: 'ACE_EJERCICIOS',
      short: 'ACE: biblioteca de ejercicios',
      title: 'American Council on Exercise. Exercise Library. Se leyeron las fichas de los ejercicios citados en las guías. Es material de un organismo certificador, no un estudio.',
      url: 'https://www.acefitness.org/resources/everyone/exercise-library/',
      type: 'Organismo certificador (NCCA)',
    },
    BELL_2023: {
      id: 'BELL_2023',
      short: 'Bell et al. 2023 (Sports Med Open, consenso sobre descarga)',
      title: 'Bell L, Strafford BW, Coleman M, Androulakis Korakakis P, Nolan D. Integrating Deloading into Strength and Physique Sports Training Programmes: An International Delphi Consensus Approach. Sports Med Open 2023;9(1):87. Se leyó el texto completo, sin material suplementario. Consenso de entrenadores: bajar el volumen; no fija porcentaje ni votó un intervalo.',
      url: 'https://pubmed.ncbi.nlm.nih.gov/37730925/',
      type: 'Consenso de expertos',
    },
    BELL_2025: {
      id: 'BELL_2025',
      short: 'Bell et al. 2025 (Strength Cond J, descarga)',
      title: 'Bell L et al. A Practical Approach to Deloading: Recommendations and Considerations for Strength and Physique Sports. Strength Cond J 2026;48(4):413-423 (publicado en línea en 2025). Se leyó el texto completo, sin material suplementario. Opinión experta para atletas: con necesidad de recuperación moderada, 40-60 % menos volumen durante 5-7 días; no explica de dónde sale el porcentaje.',
      url: 'https://doi.org/10.1519/SSC.0000000000000910',
      type: 'Opinión experta',
    },
    ROGERSON_2024: {
      id: 'ROGERSON_2024',
      short: 'Rogerson et al. 2024 (Sports Med Open, encuesta sobre descarga)',
      title: 'Rogerson D et al. Deloading Practices in Strength and Physique Sports: A Cross-sectional Survey. Sports Med Open 2024;10(1):26. Se leyó el texto completo, sin material suplementario. Encuesta a 246 atletas: describe la práctica, no prueba su efecto.',
      url: 'https://pubmed.ncbi.nlm.nih.gov/38499934/',
      type: 'Encuesta',
    },
    COLEMAN_2024: {
      id: 'COLEMAN_2024',
      short: 'Coleman et al. 2024 (PeerJ, una semana sin entrenar)',
      title: 'Coleman M et al. Gaining more from doing less? The effects of a one-week deload period during supervised resistance training on muscular adaptations. PeerJ 2024;12:e16777. Se leyó el texto completo, sin material suplementario. Una semana sin entrenar: mismo músculo y menos ganancia de fuerza de piernas; no probó bajar el volumen.',
      url: 'https://pubmed.ncbi.nlm.nih.gov/38274324/',
      type: 'Ensayo aleatorizado',
    },
    SCHUMANN_2022: {
      id: 'SCHUMANN_2022',
      short: 'Schumann et al. 2022 (Sports Med, cardio y pesas juntos)',
      title: 'Schumann M et al. Compatibility of Concurrent Aerobic and Strength Training for Skeletal Muscle Size and Function: An Updated Systematic Review and Meta-Analysis. Sports Med 2022;52(3):601-612. Se leyó el texto completo, sin material suplementario. 43 estudios en adultos sanos: el cardio no frenó la fuerza máxima ni el músculo; la fuerza explosiva sí bajó, más en la misma sesión.',
      url: 'https://pubmed.ncbi.nlm.nih.gov/34757594/',
      type: 'Revisión sistemática y metaanálisis',
    },
    PANCAR_2026: {
      id: 'PANCAR_2026',
      short: 'Pancar et al. 2026 (Sci Rep, descarga en principiantes)',
      title: 'Pancar Z et al. Effects of deload periods in resistance training on muscle hypertrophy and strength endurance in untrained young men using a randomized within subject design. Sci Rep 2026;16:10299. Se leyó el texto completo, sin material suplementario. Bajar las series y la frecuencia en las semanas 4 y 8 no redujo el progreso en grosor muscular ni en resistencia de fuerza; 19 hombres sin experiencia y dos ejercicios.',
      url: 'https://pubmed.ncbi.nlm.nih.gov/41730991/',
      type: 'Ensayo aleatorizado',
    },
    SCHOENFELD_MEAL: {
      id: 'SCHOENFELD_MEAL',
      short: 'Schoenfeld & Aragon 2018 (JISSN)',
      title: 'Schoenfeld BJ, Aragon AA. How much protein can the body use in a single meal for muscle-building? J Int Soc Sports Nutr 2018;15:10. Objetivo 0,4 g/kg por comida en ≥4 comidas para alcanzar 1,6 g/kg/día.',
      url: 'https://pubmed.ncbi.nlm.nih.gov/29497353/',
      type: 'Revisión revisada por pares',
    },
  };

  /* Factores de actividad (PAL) usados por FAO/OMS/UNU 2004 y adoptados por
   * la Academy of Nutrition and Dietetics para multiplicar el gasto en reposo. */
  const ACTIVITY = [
    { id: 'sedentary', label: 'Sedentario (trabajo de oficina, sin entrenar)', factor: 1.2 },
    { id: 'light', label: 'Ligero (entreno 1-3 días/semana)', factor: 1.375 },
    { id: 'moderate', label: 'Moderado (entreno 3-5 días/semana)', factor: 1.55 },
    { id: 'high', label: 'Alto (entreno 6-7 días/semana o trabajo físico)', factor: 1.725 },
    { id: 'veryhigh', label: 'Muy alto (doble sesión o trabajo muy físico)', factor: 1.9 },
  ];

  /* Divisiones IFBB Pro League. El rango de % graso en tarima procede de
   * estudios de caso con DXA (ROSSOW) y es una estimación, no un criterio oficial. */
  const DIVISIONS = {
    bodybuilding_m: {
      id: 'bodybuilding_m', sex: 'M', label: 'Men\'s Bodybuilding (Open / 212)',
      stageBf: [4, 6],
      judging: 'Masa muscular máxima con simetría, proporción, definición y separación. Se juzgan 8 poses obligatorias.',
      emphasis: ['Todo el cuerpo con volumen alto', 'Piernas y espalda como prioridad de masa'],
      weightLimit: null,
    },
    classic_m: {
      id: 'classic_m', sex: 'M', label: 'Classic Physique',
      stageBf: [5, 7],
      judging: 'Estética clásica: cintura estrecha, hombros anchos, línea en V, proporción y simetría por encima de la masa. Peso máximo según estatura.',
      emphasis: ['Deltoides y espalda alta (anchura)', 'Cuádriceps y pantorrillas (proporción)', 'Control de cintura y vacuum'],
      weightLimit: 'classic',
    },
    physique_m: {
      id: 'physique_m', sex: 'M', label: 'Men\'s Physique',
      stageBf: [6, 10],
      judging: 'Físico atlético en bermuda: hombros anchos, cintura estrecha, abdomen definido, presencia escénica. Las piernas no se juzgan y el exceso de masa se penaliza.',
      emphasis: ['Deltoides laterales y espalda (V-taper)', 'Abdomen y serrato', 'Pecho superior'],
      weightLimit: null,
    },
    physique_w: {
      id: 'physique_w', sex: 'F', label: 'Women\'s Physique',
      stageBf: [8, 12],
      judging: 'Musculatura visible y definida con feminidad, simetría y presentación. Poses obligatorias con manos abiertas.',
      emphasis: ['Deltoides y espalda', 'Cuádriceps e isquios', 'Glúteos'],
      weightLimit: null,
    },
    figure_w: {
      id: 'figure_w', sex: 'F', label: 'Figure',
      stageBf: [10, 14],
      judging: 'Línea en V, hombros redondeados, cintura pequeña, tono muscular general sin la separación de Physique.',
      emphasis: ['Deltoides laterales', 'Dorsal ancho', 'Glúteos y cuádriceps'],
      weightLimit: null,
    },
    bikini_w: {
      id: 'bikini_w', sex: 'F', label: 'Bikini',
      stageBf: [12, 16],
      judging: 'Equilibrio, forma y tono con menor definición que Figure; se valora la presentación y el desarrollo de glúteos y hombros sin exceso de musculatura.',
      emphasis: ['Glúteos e isquiotibiales', 'Deltoides', 'Espalda (línea en V suave)'],
      weightLimit: null,
    },
    wellness_w: {
      id: 'wellness_w', sex: 'F', label: 'Wellness',
      stageBf: [14, 18],
      judging: 'Mayor desarrollo de tren inferior (glúteos, cuádriceps, isquios) respecto al tren superior, con cintura estrecha.',
      emphasis: ['Glúteos', 'Cuádriceps e isquiotibiales', 'Tren superior moderado'],
      weightLimit: null,
    },
    general_m: {
      id: 'general_m', sex: 'M', label: 'Sin competir (físico general)',
      stageBf: [10, 14],
      judging: 'Objetivo de físico atlético saludable sin fecha de competición.',
      emphasis: ['Equilibrio general'],
      weightLimit: null,
    },
    general_w: {
      id: 'general_w', sex: 'F', label: 'Sin competir (físico general)',
      stageBf: [18, 22],
      judging: 'Objetivo de físico atlético saludable sin fecha de competición.',
      emphasis: ['Equilibrio general'],
      weightLimit: null,
    },
  };

  /* Tabla orientativa de peso máximo Classic Physique (IFBB Pro League / NPC,
   * versión de agosto 2023, en libras). No pudo verificarse contra el reglamento
   * vigente al construir esta app: la interfaz permite sobrescribirla. */
  const CLASSIC_WEIGHT_TABLE = [
    { maxHeightIn: 64, maxLb: 167 },
    { maxHeightIn: 65, maxLb: 172 },
    { maxHeightIn: 66, maxLb: 177 },
    { maxHeightIn: 67, maxLb: 182 },
    { maxHeightIn: 68, maxLb: 187 },
    { maxHeightIn: 69, maxLb: 192 },
    { maxHeightIn: 70, maxLb: 197 },
    { maxHeightIn: 71, maxLb: 202 },
    { maxHeightIn: 72, maxLb: 207 },
    { maxHeightIn: 73, maxLb: 212 },
    { maxHeightIn: 74, maxLb: 217 },
    { maxHeightIn: 75, maxLb: 222 },
    { maxHeightIn: 76, maxLb: 227 },
    { maxHeightIn: 77, maxLb: 232 },
    { maxHeightIn: 78, maxLb: 237 },
    { maxHeightIn: 79, maxLb: 242 },
  ];

  const MUSCLE_LABELS = {
    chest: 'Pecho', back: 'Espalda', shoulders: 'Hombros', quads: 'Cuádriceps',
    hamstrings: 'Isquiotibiales', glutes: 'Glúteos', calves: 'Pantorrillas',
    biceps: 'Bíceps', triceps: 'Tríceps', abs: 'Abdomen',
  };

  /* Suplementos con evidencia de posicionamiento oficial (ISSN). Cualquier otro
   * producto no se recomienda por falta de respaldo de este nivel. */
  const SUPPLEMENTS = [
    { name: 'Creatina monohidrato', dose: '3-5 g al día, todos los días, a cualquier hora', source: 'ISSN_CREATINE', note: 'Es el que más respaldo tiene para fuerza y masa magra. Puedes retener 1-2 kg de agua en el músculo.' },
    { name: 'Cafeína', dose: '3-6 mg por kg de peso, 60 min antes de entrenar (máximo 400 mg al día)', source: 'ISSN_CAFFEINE', note: 'Es opcional. No la tomes en las 6-8 h antes de dormir.' },
    { name: 'Beta-alanina', dose: '4-6 g al día, repartidos, por 4 semanas o más', source: 'ISSN_BA', note: 'Ayuda en series largas. Puede dar un hormigueo que no hace daño.' },
    { name: 'Proteína en polvo (suero/caseína)', dose: 'Solo para completar la proteína diaria', source: 'ISSN_PROT', note: 'Es un alimento, no mejora el rendimiento por sí sola. Primero, comida de verdad.' },
    { name: 'Multivitamínico / vitamina D', dose: 'Según tus análisis de sangre', source: 'HELMS_NUT', note: 'Se recomienda en dietas largas, porque pueden faltarte nutrientes. Confírmalo con análisis de sangre.' },
  ];

  /* Fase 5: discos olímpicos. El orden (de mayor a menor) define tanto el
   * reparto al cargar la barra como el color oficial de cada disco; ambas
   * listas están alineadas índice a índice con PLATE_COLORS. Los colores en
   * kg son el estándar IWF/competición. En libras no existe un estándar tan
   * universal: se usa el esquema más difundido en gimnasios (rojo/azul/
   * amarillo/verde/blanco/gris en el mismo orden), que es una convención
   * frecuente pero no una norma única. */
  const PLATES_KG = [25, 20, 15, 10, 5, 2.5, 1.25];
  const PLATES_LB = [55, 45, 35, 25, 10, 5, 2.5];
  const PLATE_COLORS = ['var(--disco-1)', 'var(--disco-2)', 'var(--disco-3)', 'var(--disco-4)', 'var(--disco-5)', 'var(--disco-6)', 'var(--disco-6)'];

  /* DEC-009 · Capa 3: mapa cerrado de exclusión de ejercicios por zona de
   * lesión declarada, por id de patrón del catálogo y grupo muscular.
   * Documentado (con el razonamiento de cada exclusión) en DECISIONS.md. */
  const INJURY_ZONES = ['shoulder', 'elbow', 'wrist', 'lower_back', 'hip', 'knee', 'ankle'];
  const INJURY_LABELS = {
    shoulder: 'Hombro', elbow: 'Codo', wrist: 'Muñeca', lower_back: 'Espalda baja',
    hip: 'Cadera', knee: 'Rodilla', ankle: 'Tobillo',
  };
  return { SOURCES, ACTIVITY, DIVISIONS, CLASSIC_WEIGHT_TABLE, MUSCLE_LABELS, SUPPLEMENTS, PLATES_KG, PLATES_LB, PLATE_COLORS, INJURY_ZONES, INJURY_LABELS };
});
