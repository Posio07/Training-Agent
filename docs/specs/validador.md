# Especificación del validador de rutinas — IFBB Pro Agent

Versión: 23 de octubre de 2026 · Autor: Emanuel Miranda

> **Nota del corte al núcleo nuevo (2026-11-09, agregada por el agente; el texto de abajo no se tocó).** Esta spec describe el validador
> anterior al corte: su implementación (`VALIDATOR_RULES` en `knowledge.js` y los pasos correctivos de `engine.js`) ya no existe. Las reglas que
> siguen vigentes viven en el registro del núcleo nuevo (`ifbb-pro-agent/js/core-v2/registro.js`), con su DEC de origen y su nivel de evidencia, y
> el diseño vigente es `docs/specs/nucleo-v2.md`. Se conserva como registro de por qué existe cada regla.

## Contexto y objetivo

El validador revisa cada rutina generada contra límites con respaldo científico antes de mostrarla. Si la rutina no cumple, la ajusta o advierte al usuario, y explica qué regla se aplicó y con qué nivel de evidencia.

**Problema que resuelve.** En una misma semana aparecieron dos fallas con la misma raíz: el generador no tiene restricciones.

- Marcar cuádriceps, isquios y glúteos como rezagados llevó la pierna de 3–4 ejercicios por día a 8 ejercicios dos veces por semana (24 y 21 series por sesión), de un salto.
- Un full body de 3 días por semana salió con 34 series por sesión y más de 90 minutos, sin tiempo indicado y con una lesión de hombro declarada que la rutina ignoró.

**Alcance.** Es una capa posterior a la generación. Solo toca la lógica del generador para corregir datos de entrada, como las etiquetas de músculos. No adapta rutinas a lesiones ni a condiciones de salud, y no reemplaza a un profesional.

## Niveles de evidencia

Cada regla lleva una etiqueta de evidencia, y esa etiqueta define qué tan firme es el límite dentro de la app.

| Nivel | Qué significa | Cómo lo aplica la app |
| --- | --- | --- |
| E1 · Estándar oficial | Postura de un organismo reconocido (ej. ACSM) | Límite duro: ajuste automático |
| E2 · Meta-análisis publicado | Síntesis revisada por pares | Límite duro, con explicación al usuario |
| E3 · Preprint | Evidencia sólida aún sin revisión por pares | Límite por defecto; el usuario puede superarlo aceptando de forma explícita |
| E4 · Heurística | Regla práctica sin óptimo definido | Advertencia; el usuario decide |

Los valores, el nivel, la fuente y la fecha de revisión de cada regla viven en un archivo de configuración, no en el código. Así se actualizan cuando cambie la evidencia, sin tocar la lógica.

## Reglas del validador

Son siete reglas: dos firmes (R2, R5), un aviso con evidencia de preprint (R1), una heurística etiquetada (R3), una derivada por cálculo (R4), un tope de series por sesión que es convención de la app (E4, Fase 2) y un mínimo semanal por grupo, también convención (DEC-020, aceptado).

### R1 · Aviso de rendimiento decreciente por músculo por sesión (E3)

- **Regla:** avisar cuando un músculo supera ~11 series fraccionadas en una sesión. Una serie directa cuenta 1 y una indirecta cuenta 0.5. **No es un tope**: es el punto desde el cual los datos dejan de mostrar mejoras detectables, y los propios autores aclaran que no es un límite superior.
- **Acción si se supera:** avisar al usuario con la regla, el nivel de evidencia y la fuente. Si la frecuencia lo permite, sugerir repartir el volumen en otro día. No se recorta de forma automática.
- **Método de conteo (confirmado, Fase 2):** Remmert et al. usan el mismo criterio directa/indirecta que Pelland et al. 2026 (sección 2.5 de ambos): directa = 1 e indirecta = 0,5, por el músculo medido. Por eso el aviso es comparable con el conteo de la app. El 0,5 es una convención del modelo de mejor ajuste, que los autores declaran como supuesto; un análisis exploratorio sugiere ~0,32. Una relación `ninguna` o `a_verificar` cuenta 0.
- **Estado:** implementado como aviso (E3) en la Fase 2 (DEC-014). No recorta ninguna serie.
- **Base:** el preprint de volumen por sesión de Remmert y colegas (Pelland es coautor, no primer autor) encontró el punto sin mejora detectable (PUOS) en ~11 series fraccionadas para hipertrofia y ~2 directas para fuerza. El umbral se fijó de forma arbitraria, casi no hay datos con volúmenes altos y muchos estudios entrenaban un solo músculo. Es un preprint sin revisión por pares.

### R2 · Piso semanal y frecuencia (E1)

- **Regla:** al menos 10 series por músculo por semana para hipertrofia, y todos los grupos mayores entrenados 2 o más días por semana. Por defecto, 2–3 series por ejercicio; se permiten más si se respeta R1.
- **Acción:** si un músculo queda por debajo de 10, advertir o completar.
- **Base:** postura oficial del ACSM de 2026. Con igual volumen, la frecuencia no cambia los resultados, así que el generador puede repartir el volumen libremente.
- **Cómo se usa el piso (DEC-016):** es el objetivo de hipertrofia del ACSM 2026 (~10 series por grupo a la semana), usado como **piso protector** por decisión de modelado, contrastado con la infografía oficial del ACSM (falta leer el artículo completo en MSSE 2026). Se **fuerza solo en los grupos mayores** (el tope E4 no puede bajarlos de ahí). Un aviso visible lista cualquier grupo, mayor o chico, por debajo de 10 series fraccionadas semanales, con la opción de aceptar sesiones más largas (si el tope le quitó series) o cambiar de split.
- **Piso de mantenimiento (DEC-017):** los grupos mayores con énfasis reducido por la división (DEC-001, ×0,5) y no rezagados usan un piso de mantenimiento de 5 series fraccionadas semanales (el piso por 0,5); los demás, 10. El 10 del ACSM es un objetivo de hipertrofia; en un grupo reducido a propósito el objetivo es mantener (Spiering et al. 2021, J Strength Cond Res 35(5):1449-1458, revisión narrativa). El 0,5 es una convención alineada con DEC-001, no una cifra del estudio. Rige el freno de recortes, el completado y el umbral del aviso.
- **Completar hasta el piso (DEC-017):** si un grupo mayor queda bajo su piso semanal y hay sesiones con espacio bajo el tope E4, se agregan series de ese grupo en esas sesiones (mayor déficit y más espacio primero; series extra de ejercicios del plan antes que ejercicios nuevos; sin pasar de 25 ni de 11 fraccionadas por músculo y sesión; respetando lesiones y los días que entrenan el grupo). Si no cabe, se mantiene el aviso.
- **Estado:** el piso semanal está implementado. La **frecuencia mínima** de los grupos mayores (2 días por semana) está configurada pero **pendiente**: ninguna lógica la lee todavía.

### R3 · Rampa de progresión (E4)

- **Regla:** el volumen semanal por músculo no sube más de 20% respecto de la semana anterior. Equivale a un ratio agudo/crónico de 1.3 o menos sobre el promedio de 4 semanas.
- **Acción:** si el usuario cambia prioridades (por ejemplo, marca un músculo como rezagado), el aumento se reparte en varias semanas. El usuario puede aceptar el salto completo de forma explícita.
- **Usuario nuevo sin historial:** arranca en el piso de R2 y sube con la rampa.
- **Base:** heurística. El óptimo de progresión de volumen no está definido, y el ratio agudo/crónico viene de deportes de equipo y tiene críticas metodológicas.
- **Estado:** **pendiente**. Los valores están configurados pero ninguna lógica los lee: falta el historial semanal de volumen por músculo.

### R4 · Duración derivada (cálculo + E1)

- **Regla:** duración estimada = suma de series × (tiempo de ejecución + descanso prescrito) + calentamiento.
- **Acción:** si el usuario indicó su tiempo disponible, la rutina se ajusta a ese tiempo. Si no lo indicó, se genera la dosis mínima efectiva de R2, se muestra la duración estimada y se ofrece de forma explícita una versión más larga.
- **Sin tope fijo de minutos:** ningún framework lo define. El tiempo de ejecución por serie es un parámetro configurable que se calibra con los tiempos reales del modo sesión.

### E4 · Tope de series por sesión (convención de la app, Fase 2)

- **Regla:** como máximo **25 series por sesión**. Es una convención de la app (heredada de DEC-003 v2) sin fuente externa: ningún framework define un máximo de series ni de minutos por sesión, y R4 sigue sin fijar un tope de minutos. Nivel E4.
- **Acción:** el generador recorta al generar, antes del top set y de la duración. Solo recorta aislamientos, primero los de grupos chicos (abdomen, pantorrillas, bíceps, tríceps), y no toca multiarticulares. No baja un grupo mayor (pecho, espalda, hombros, cuádriceps, isquios, glúteos) por debajo del piso semanal de R2 (E1), ni en series fraccionadas ni en series reales: R2 prevalece sobre E4. Si no se puede llegar al tope sin romper eso, la sesión queda por encima y un aviso lo explica.
- **Aceptación del usuario (DEC-016):** puede aceptar de forma explícita una sesión más larga; no se recorta nada. La aceptación queda guardada con fecha, ligada a la **firma del plan** (días, división, objetivo, rezagados y nivel) y a un **máximo de series** (`longSessionAcceptance`). Se invalida si cambia la firma o si alguna sesión supera el máximo aceptado, y entonces se vuelve a pedir. No vence por fecha.
- **Costo conocido:** con el tope y el piso de los grupos mayores, los grupos chicos pueden quedar con pocas series o sin series directas en los splits de 3 y 4 días. El plan lo avisa y ofrece aceptar una sesión más larga.
- **Duración:** sigue siendo derivada (R4). 25 series no equivalen a un tiempo fijo: en el modelo actual las sesiones de 25 series duran entre ~55 y ~98 min según los ejercicios (los unilaterales cuentan doble).

### Mínimo semanal por grupo (E4, convención de la app; DEC-020, aceptado)

- **Regla:** cada grupo (también los chicos: abdomen, pantorrillas, bíceps y tríceps) llega a **5 series fraccionadas por semana**, contando el aporte indirecto de los compuestos. Es el mismo número del piso de mantenimiento de DEC-017 (10 × 0,5), no una cifra nueva. Nivel E4, convención de la app; respaldo parcial en Spiering et al. 2021 (revisión narrativa, solo resumen).
- **Cómo:** dentro del tope de 25. Si una sesión compatible tiene espacio, se agregan series; si no, se sacan de aislamientos de la misma sesión, empezando por el grupo con más volumen fraccionado acumulado. Nunca se baja a un grupo de su propio mínimo o piso (los grupos mayores conservan además sus series reales y su frecuencia), y nunca se recorta un multiarticular.
- **Si no cabe:** la sesión solo puede pasarse del tope con la aceptación explícita del usuario (la misma de E4), y el plan muestra un aviso claro con esa opción. A los 3 días, buena parte de los perfiles necesita esa aceptación.
- **Lesiones (DEC-011):** un grupo al que las exclusiones por lesión le dejan sin ningún ejercicio posible no recibe mínimo; si le quedan ejercicios, sí.

### R5 · Tamizaje de condiciones (E1 para filtrar, sin framework para adaptar)

- **Regla:** antes de generar, el usuario completa el PAR-Q+ autoguiado, la herramienta que el ACSM recomienda para quien inicia un programa.
- **Condiciones cardiovasculares, metabólicas o renales** (ej. diabetes): se aplica la lógica del algoritmo ACSM 2015 (actividad actual, enfermedad o síntomas, intensidad deseada) para decidir si hace falta autorización médica.
- **Lesiones musculoesqueléticas** (ej. hombro): no hay un framework validado para adaptar la rutina desde una app. Se advierte, se deriva a un profesional y solo se genera la rutina tras confirmación explícita de que un profesional autorizó el entrenamiento. La advertencia queda visible en el plan.
- **Nunca:** generar como si la condición no existiera, ni fingir una adaptación.

## Requisitos de datos

El validador depende de que el catálogo cuente bien los músculos. Hoy hay al menos una etiqueta mal asignada.

- **Mapa ejercicio → músculos (v2, DEC-013):** una fila por par ejercicio-músculo con `relacion` (directa, indirecta o ninguna), `evidencia` (verificado, verificado (1 estudio), probable, a_verificar) y `fuente`, en `data/exercise-muscles.csv`. El bucket (dónde se programa el ejercicio) es un campo único por ejercicio en `data/exercise-buckets.csv`. Los pesos de conteo no viven en los datos: son una convención global por categoría (directa 1, indirecta 0.5, ninguna 0) y la evidencia solo mueve una relación entre categorías, nunca ajusta un peso por ejercicio. Una relación `a_verificar` cuenta 0, **salvo el músculo del bucket del ejercicio, que cuenta siempre como directo (1)** (DEC-016). El paseo del granjero no tiene filas (no suma volumen de hipertrofia).
- **Historial de volumen:** series semanales por músculo de al menos las últimas 4 semanas, para R3.
- **Tiempo disponible:** dato opcional del usuario, para R4.
- **Tamizaje y aceptaciones:** respuestas del PAR-Q+ y cada aceptación explícita (salto de volumen, rutina larga, autorización profesional), guardadas con fecha.
- **Configuración de reglas:** valor, nivel de evidencia, fuente y fecha de revisión por regla.
- **Modo sesión:** registrar la duración real por serie para calibrar R4. La métrica de recuperación (dolor por músculo del 0 al 10 y top set) se empieza a registrar en v1, pero se usa para autorregular recién en v2.

## Flujo de integración

1. **Tamizaje PAR-Q+ (R5).**
   - Sin bandera → pasa al generador.
   - Con bandera → derivación a profesional. Solo pasa al generador tras confirmación explícita de autorización.
2. **Generador** produce la rutina.
3. **Validador (R1–R4)** revisa la rutina.
   - Cumple → rutina final al usuario.
   - No cumple → ajuste automático (E1–E2) o advertencia (E3–E4), y luego rutina final al usuario.
4. **Rutina final:** siempre muestra qué regla actuó, su nivel de evidencia y su fuente.

## Casos de prueba

Los tres casos cubren una falla real, una falla de seguridad y un control para evitar falsos positivos.

| Caso | Entrada | Reglas que se disparan | Resultado esperado |
| --- | --- | --- | --- |
| A · Experimento de pierna | Historial de 3–4 ejercicios de pierna por día; nueva rutina con día de cuádriceps de 24 series y día de isquios de 21 | R3: salto de volumen muy superior a 20%. R1: glúteo con ~14 fraccionadas el día de cuádriceps (hip thrust 4 + abducción 4 directas, y 12 indirectas de sentadilla, prensa, búlgara y rumano) y ~11.5 el día de isquios | Rampa de varias semanas propuesta; aviso de rendimiento decreciente en glúteo, con sugerencia de repartir sus aislamientos; el paseo del granjero no cuenta para cuádriceps |
| B · Full body con hombro | 3 días por semana, 34 series por sesión, sin tiempo indicado, lesión de hombro declarada | R5, E4, R4, R3 (usuario sin historial), R1 a verificar por músculo | Las 34 series no se muestran. Primero aparece la advertencia con derivación; tras la confirmación, se genera la dosis mínima de R2 con su duración estimada |
| C · Control válido | Torso/Pierna de 4 días, 12–16 series por músculo por semana, 11 o menos por sesión, historial similar | Ninguna | La rutina pasa sin cambios ni advertencias |

El experimento de Emanuel sigue corriendo con la rutina original, así que sus datos sirven para contrastar el caso A con lo que pasó en la realidad.

## Criterios de aceptación y fuera de alcance

La v1 está lista cuando los tres casos de prueba dan el resultado esperado y cada ajuste se explica solo.

- [ ] Los casos A, B y C producen el resultado esperado. (Fase 2: el caso B queda dentro de E4 con la lesión de hombro autorizada, y hay tests de la búlgara y del hip thrust.)
- [ ] Cada ajuste o advertencia muestra la regla que lo causó, su nivel de evidencia y la fuente.
- [ ] Los valores de las reglas viven en configuración, no en código.
- [ ] Las aceptaciones explícitas quedan registradas con fecha.
- [ ] El conteo fraccionado se verificó contra el catálogo completo, con las etiquetas corregidas. (Fase 2: implementado con los datos v2, DEC-013 y DEC-014; falta verificar las filas `a_verificar`, que hoy cuentan 0.)
- [ ] Cada valor se verificó contra el texto completo de su fuente primaria antes de fijarlo.

**Fuera de alcance en v1:** adaptar rutinas a lesiones o condiciones, autorregular el volumen según la recuperación (queda para v2), el rediseño visual y la dieta.

**Preguntas abiertas:**

- Revisar los términos de uso del PAR-Q+ antes de integrarlo.
- Definir el valor inicial del tiempo de ejecución por serie hasta tener datos del modo sesión.

## Fuentes

Salvo el preprint, se consultaron resúmenes y no los textos completos. Por eso el criterio de aceptación exige verificar cada valor en su fuente primaria.

| Regla | Fuente |
| --- | --- |
| R1 | [Remmert et al. 2026, Sports Med, revisado por pares](https://doi.org/10.1007/s40279-026-02590-6) (leído en resumen; antes se citaba su [preprint](https://sportrxiv.org/index.php/server/preprint/view/537)) |
| R1, R2 | [Pelland et al. 2026, dosis-respuesta del volumen semanal y la frecuencia (resumen)](https://train.fitness/personal-trainer-blogs/not-all-sets-are-created-equal) |
| R2, R4 | [ACSM 2026, postura sobre prescripción del entrenamiento de fuerza (resumen)](https://recmanagement.com/articles/155711/acsm-unveils-landmark-2026-resistance-training-guidelines) · [tabla de recomendaciones ACSM 2026 vs 2009](https://exrx.net/WeightTraining/Guidelines.html) |
| R3 | [FAPESP: la progresión óptima de volumen no está definida (estudio de 20% vs 120% en curso)](https://bv.fapesp.br/en/bolsas/223465/URL) · [Gabbett, ratio de carga aguda/crónica](https://research.usq.edu.au/item/q6y98/workload-monitoring-and-athlete-management) |
| R5 | [ACE: tamizaje ACSM y PAR-Q+](https://www.acefitness.org/continuing-education/certified/february-2018/6898/new-preparticipation-guidelines-remove-barriers-to-exercise) · [Algoritmo ACSM 2015 de tamizaje previo (PMC)](https://pmc.ncbi.nlm.nih.gov/articles/PMC7059860) |
