# Registro simplificado de los criterios E4

Aprobado por Emanuel en el chat del proyecto el 2026-12-22 (siete decisiones, todas "sí"). Según CLAUDE.md, cada DEC nace `Propuesto` y solo pasa a `Aceptado` con su comentario en el PR.

Base analizada: `main` en 388bde6, `ifbb-pro-agent/js/core-v2/registro.js` (83 reglas, 77 E4).

**Meta (Emanuel, 2026-12-22; reemplaza la de pasar de 77 criterios E4 a 5):** quedarán al menos 11 criterios E4. La meta es que cada E4 diga qué parte tiene fuente y qué parte es criterio de la app. No se amplía la escala para llegar a 5. Detalle en `docs/research/validacion-literatura.md`.

**Principio que guía todo:** una regla de entrenamiento se queda si tiene fuente. Si no la tiene, se quita, se fusiona, pasa a ajuste del usuario o a cálculo. Lo que siga siendo criterio propio lo dice abiertamente. No se agregan reglas nuevas sin fuente.

## Fuentes

| Clave | Referencia | Qué se leyó |
| --- | --- | --- |
| ACSM | Currier et al. 2026, Med Sci Sports Exerc 58(4):851-872, PMID 41843416 | Texto completo, sin los apéndices en línea |
| NSCA | Essentials of Strength Training and Conditioning, 5.ª ed. (Haff y colaboradores, eds.) | Capítulo 18 casi completo y secciones de 2, 3, 5, 6, 21, 22, 23 y 24. Resto por palabras clave |
| SPIERING | Spiering et al. 2021, J Strength Cond Res 35(5):1449-1458, PMID 33629972 | Texto completo |
| SILBERNAGEL | Silbernagel et al. 2007, Am J Sports Med 35(6):897-906, PMID 17307888 | Texto completo |
| KEOGH | Keogh y Winwood 2017, Sports Med 47(3):479-501, PMID 27328853 | Manuscrito aceptado; se citan páginas del PDF |
| BELL 2023 | Bell et al. 2023, Sports Med Open 9(1):87, PMID 37730925 | Texto completo, sin material suplementario |
| BELL 2025 | Bell et al. 2025, Strength Cond J, doi 10.1519/SSC.0000000000000910 | Texto completo, sin material suplementario |
| ROGERSON | Rogerson et al. 2024, Sports Med Open 10(1):26, PMID 38499934 | Texto completo, sin material suplementario |
| COLEMAN | Coleman et al. 2024, PeerJ 12:e16777, PMID 38274324 | Texto completo, sin material suplementario |
| PANCAR | Pancar et al. 2026, Sci Rep 16:10299, PMID 41730991 | Texto completo, sin material suplementario |

- Las páginas de NSCA son las del PDF completo (1 a 1876), no las impresas.
- NSCA es un manual para atletas, no un estudio. Lleva su propia etiqueta, por debajo de E1. El nombre y el lugar de esa etiqueta en la escala los propone el DEC de la fase 1.
- Si NSCA y ACSM chocan, manda ACSM.
- Helms 2015 no se leyó completo. No se sube de nivel ninguna regla por esa fuente.

## Reglas con alguna fuente (en varias, la fuente no fija el número)

| Regla | Valor hoy | Valor nuevo | Fuente |
| --- | --- | --- | --- |
| NECESIDAD_SEMANAL_POR_NIVEL | 18/14/10 | igual; el 14 es punto medio, sin fuente propia | ACSM 856, 865 |
| REZAGADOS_TOPE_SERIES | 20, solo rezagados | 20 para todos los músculos | ACSM 865 |
| FACTOR_PISO_MANTENIMIENTO | 0,5 | igual | SPIERING 1456 (33-66 % menos volumen) |
| SERIES_MIN_POR_EJERCICIO | 2 | igual; E1 como mínimo por ejercicio | ACSM 865 |
| SERIES_MIN_PATRON_PRINCIPAL | 4 | 3 | NSCA 1249 |
| MAX_SERIES_POR_EJERCICIO | 5 | igual, sin excepciones (DEC-053) | NSCA 1250 (3-6); Amirthalingam 2017 (4-6) |
| PESO_SERIE_INDIRECTA | 0,5 | igual | Pelland 2026, ya citado en el registro |
| SUB_PATRONES_POR_MUSCULO | mapa | igual, E4; se presenta como equilibrio, no como exigencia de la evidencia | ACSM 866 (horizontal y vertical en el tren superior; en el mapa solo toca la espalda) |
| ORDEN_POR_DEMANDA | sí | igual | NSCA 1218; KEOGH PDF 28; ACSM 855 |
| DIAS_POR_SEMANA | 3-6 | novato 2-3, intermedio 3-4, avanzado 4-6 como recomendación; la app acepta 2-6 | NSCA 1213; ACSM 862 |
| INTENSIDAD_REPETICIONES_PRINCIPAL | 6-12 | igual | NSCA 1249 |
| INTENSIDAD_REPETICIONES_MAX_AISLAMIENTO | 15 | rango 8-15; el 8 tiene fuente, el 15 es libre | NSCA 1229; ACSM 856 |
| INTENSIDAD_PORCENTAJE_1RM | 70-80 | 67-80 | NSCA 1238 |
| INTENSIDAD_RIR | 1-3 | 2-3 | NSCA 1232; ACSM 865 |
| TOP_SET_REPETICIONES | 4-6 | igual, con 85 % del 1RM o más | NSCA 1237 |
| TOP_SET_RIR | 1-2 | igual | NSCA 1241 |
| DESCANSO_MULTIARTICULAR_S | 150 | igual | NSCA 1254 (2-3 min) |
| DESCANSO_AISLAMIENTO_S | 75 | igual | NSCA 1254 (60-90 s) |
| DESCANSO_TOP_SET_S | 180 | igual | NSCA 1253 (2-5 min) |
| PROGRESION_DOBLE | rango alto en todas las series | subir al hacer 2 repeticiones o más sobre el objetivo en la última serie, en 2 sesiones seguidas y con buena técnica | NSCA 1241-1242 |
| PROGRESION_CARGA_TREN_SUPERIOR | 2-5 % | regla única, 2,5-10 %, menor en tren superior; renombrar | NSCA 1242-1243 |
| DESCARGA_INTERVALO_SEMANAS | 4-6 | igual, E4 | BELL 2023 p. 2 (4-6); ROGERSON (media 5,6); BELL 2025 tabla 3 (4-8). Práctica habitual, no efecto demostrado |
| DESCARGA_REDUCCION_VOLUMEN_PORCENTAJE | 50 | igual, E4 | BELL 2025 tabla 3 (40-60 % con necesidad de recuperación moderada; opinión experta) |
| DESCARGA_DURACION_SEMANAS | 1 | igual | NSCA 1599 |
| UMBRAL_DOLOR_BANDERA | 5 | igual, como techo | SILBERNAGEL 899, 902 (solo tendón de Aquiles; extrapolado a otras zonas) |
| DOLOR_SESIONES_MINIMAS | 2 | pasa a seguimiento: ceder a la mañana siguiente y no subir de semana a semana; renombrar | SILBERNAGEL 899; NSCA 1652 |
| CARDIO_SALUD_SESIONES | 3, solo con bandera salud | 3 para todos, como meta | NSCA 1521 |
| CARDIO_INTENSIDAD_PORCENTAJE_FCMAX | 60-70 | 72-82, ritmo de conversación, con la condición médica de la fase 5 | NSCA 1524, 1537-1538 |

CARDIO_MINIMO_SALUD (150 min, OMS, E1) pasa a ser la meta para todos los perfiles.

## Criterios propios, sin fuente para el valor (E4)

EXCLUSIONES_POR_LESION (lista). Los otros cuatro (MAX_LUMBAR_ALTA_POR_SESION, MAX_SERIES_LUMBAR_MEDIA_POR_SESION, FACTOR_NECESIDAD_ENFASIS y FACTOR_NECESIDAD_GRUPO_CHICO) salieron con DEC-071 (Propuesto).

## Dejan de ser reglas de entrenamiento (8)

- Ajustes del usuario: TIEMPO_DISPONIBLE_POR_DEFECTO_MIN, MAX_EJERCICIOS_PRIORITARIOS, REDUCIDOS_POR_DIVISION (antes ENFASIS_POR_DIVISION; DEC-071).
- Cálculos: SEGUNDOS_EJECUCION_SERIE, FACTOR_UNILATERAL, PESO_SIN_RELACION, ORDEN_EVIDENCIA, DIVISOR_1RM_EPLEY (estimar solo con menos de 10 repeticiones; según NSCA 1225 es más preciso así y con más del 75 % del 1RM).

## Fases: un PR por fase, siempre desde `main` ya actualizado

### Orden de trabajo (Emanuel, 2026-12-22, después de la fase 2)

Un PR por etapa. Al terminar cada una: revisor, resumen y parar hasta que Emanuel mergee.

1. Cerrar DEC-044 (solo documentación).
2. Validación de la literatura (`docs/research/validacion-literatura.md`), sin cambiar ningún plan.
3. B-072: reproducir en la app, proponer y esperar respuesta antes de escribir código.
4. Investigador: press inclinado y aperturas con lesión de hombro (B-073). Solo propuesta.
5. Fase 6 (seguimiento del dolor, B-019): solo el diseño; esperar aprobación.

**La fase 6 va antes que la fase 3.** La numeración de las fases no cambia.

**Cambio (encargo de Emanuel, 2026-12-22, después del PR #89):** el agente toma las fases aprobadas que quedan. Las fases 3, 4, 5 y 8 van juntas en un solo PR, con un DEC cada una, porque se tocan entre sí y para que Emanuel revise una sola vez. Es una excepción a "un PR por fase". La fase 6 queda como diseño (`docs/specs/seguimiento-dolor.md`) y la 7 en su propio PR, después.

### Fase 1. Limpieza sin cambio de salida
Quitar o fusionar:
- Sin lector: AUMENTO_SEMANAL_MAXIMO_PORCENTAJE, RATIO_AGUDO_CRONICO_MAXIMO, VENTANA_HISTORIAL_SEMANAS, HISTORIAL_MINIMO_SEMANAS_RAMPA.
- MINIMO_SEMANAL_GRUPO_CHICO.
- Mismo valor que otra regla: FACTOR_NECESIDAD_ENFASIS_REDUCIDO (usa el factor de mantenimiento); EJERCICIO_DIRECTO_SEMANAL_MIN_SERIES, SERIES_MIN_CUOTA_SUB_PATRON y SERIES_EXTRA_FUNCIONAL_SIN_VOLUMEN (usan SERIES_MIN_POR_EJERCICIO); DESCANSO_BACKOFF_S (usa DESCANSO_MULTIARTICULAR_S).
- Interruptores ya decididos: EVIDENCIA_ORDENA_RELLENO, MEDIDA_REDUNDANCIA.
- Mover las 8 que no son reglas de entrenamiento fuera de la lista de reglas.
- Actualizar fuentes, niveles y notas de las reglas cuyo valor no cambia.

Aceptación: los 10 planes de referencia y los 360 del barrido salen idénticos, y también los perfiles con bandera salud y con lesión declarada. Si alguno cambia, esa regla sale de la fase y se reporta.

### Fase 2. Lesión de hombro y lumbar
**Hombro.** Agregar `chest.bench_press_barbell` a EXCLUSIONES_POR_LESION.shoulder (NSCA 166-167, 1636; KEOGH PDF 16, 53). Hoy aparece en los 360 planes del barrido con lesión de hombro, y con top set en 120.
Aceptación: ningún plan con lesión de hombro lo incluye y el pecho conserva al menos un ejercicio directo.

**Lumbar.** Agregar `shoulders.press_overhead_barbell` y `shoulders.press_overhead_db` a EXCLUSIONES_POR_LESION.lower_back; queda `shoulders.press_overhead_db_seated`. Es criterio de prudencia (E4), sin fuente directa: el perfil articular del catálogo marca los de pie como lumbar media y el sentado con respaldo como lumbar baja. Hoy el press de pie sale en los 360 planes con lesión lumbar.
Aceptación: ningún plan con lesión lumbar incluye press de pie, y todos los que hoy llevan press vertical lo conservan en su versión sentada.

Referencia medida en memoria sobre el barrido de 360 planes:

| Lesión declarada | Medida | Hoy | Con la fase 2 |
| --- | --- | --- | --- |
| Hombro | Series totales | 34309 | 34360 |
| Hombro | Planes con aviso | 174 | 174 |
| Hombro | Planes con press banca con barra | 360 | 0 |
| Hombro | Top sets en total | 540 | 360 |
| Lumbar | Series totales | 34711 | 34711 |
| Lumbar | Planes con press de pie / sentado | 360 / 0 | 0 / 360 |

Al salir el press banca, el día de empuje con lesión de hombro queda sin top set. Es lo esperado: no buscar otro ejercicio de empuje para reemplazarlo.

Las aperturas (`chest.fly_cable`, `chest.fly_pecdeck`) con lesión de hombro **no están aprobadas**: medir y proponer, sin implementar.

### Fase 3. Textos y prescripción por ejercicio
Implementada, DEC-048 (Aceptado). A5 pasa a "menos peso que el top set".

INTENSIDAD_*, REPS_RANGO_* (quedan dos rangos: 6-12 y 8-15; vacuum y paseo del granjero llevan su etiqueta en el catálogo), PROGRESION_* y DESCARGA_*. Quitar PROGRESION_CARGA_TREN_INFERIOR.
De DESCARGA_CAIDAS_DE_RENDIMIENTO_SESIONES se quita el número 2, pero se conserva adelantar la descarga por fatiga o bajo rendimiento. El intervalo de descarga se queda en 4-6 semanas (no pasa a 3 de carga y la 4.ª de descarga).
Texto de descarga propuesto: «Cada 4-6 semanas, o antes si baja tu rendimiento o acumulas mucha fatiga, puedes hacer una semana con la mitad de las series y el mismo peso. Es una recomendación, no una obligación.»
Quitar BACKOFF_REDUCCION_PORCENTAJE: el back-off pasa a ser serie de hipertrofia al 67-80 %. Ojo: la validación A5 de `dolor.js` usa ese número; proponer qué la reemplaza antes de tocarla.
Corregir la frase de descarga de `textos.js`: con un valor distinto de 50 dice "reduce el volumen al X %", que significa otra cosa.

### Fase 4. Reparto
Implementada, DEC-049 (Aceptado). Suma un día pesado por patrón y semana (NSCA p. 1241), que esta fase no preveía.

Quitar SEPARACION_SENTADILLA_BISAGRA, MAX_DIAS_GRUPO_CHICO, UMBRAL_CUOTA_SUB_PATRON (sin umbral) y TOP_SET_SOLO_EN_DEFINICION (el top set existe en todas las fases). SERIES_MIN_PATRON_PRINCIPAL pasa a 3. El tope de 20 aplica a todos los músculos.
FACTOR_NECESIDAD_DEFINICION **no** se toca en esta fase.

Referencia medida en memoria, sin el tope de 20 para todos ni los cambios de otras fases:

| Medida (360 planes) | Hoy | Con estos cambios |
| --- | --- | --- |
| Series totales | 34106 | 34364 |
| Planes con aviso | 168 | 170 |
| Músculos sin cubrir | 405 | 413 |
| Sesiones con 2 ejercicios lumbares altos | 0 | 0 |

### Fase 5. Cardio
Implementada, DEC-050 (Aceptado). **El texto difiere de lo aprobado aquí abajo:** Schumann et al. 2022 no halló que el cardio reste fuerza máxima ni músculo, ni que importe el orden.

Meta única: 3 sesiones y 150 min por semana; el usuario reparte los minutos. Quitar CARDIO_SALUD_MINUTOS, CARDIO_DEFINICION_* y CARDIO_MANTENIMIENTO_*.
Seguridad: quien declare presión alta, problema del corazón o síntomas, o no haya respondido el tamizaje de salud, se queda en 60-70 % y ve el aviso de consultar a un médico antes de subir. Reusar el tamizaje de `engine.js` si alcanza; si no, proponer.
Borrar "para mantener la capacidad aeróbica" y "No interfiere con la hipertrofia a este volumen". Explicar que más cardio puede restar algo de fuerza y músculo, y sugerir hacerlo el mismo día después de las pesas, con días de descanso entre medio (NSCA 221, 330).

### Fase 6. Seguimiento del dolor (B-019)
Diseño en `docs/specs/seguimiento-dolor.md`, pendiente de aprobación. Sin código.

Preguntar por el dolor a la mañana siguiente y comparar semana con semana. Quitar DOLOR_VENTANA_DIAS, DOLOR_SESIONES_LIMPIAS_DESMARCAR y MAX_HOMBRO_ALTO_POR_SESION. Cambia el modelo de datos: primero el diseño, después el código. El dato no sale del dispositivo (DEC-009). Que el dolor baje no prueba que el tejido sanó (NSCA 1652): el texto no debe decir "recuperado". Se mantiene la recomendación de consultar a un profesional.

### Fase 7. Quitar ×0,85 en definición
Implementada con DEC-071 (Propuesto), junto con el ×1,25 y el ×0,6.

Quitar FACTOR_NECESIDAD_DEFINICION en un PR propio, fácil de revertir. Emanuel lo prueba dos semanas en su plan. Medido junto con la fase 4: 35511 series, 192 planes con aviso, 510 músculos sin cubrir.

### Fase 8. Días por nivel
Implementada, DEC-051 (Aceptado).

Aceptar 2 días por semana (exige una división nueva de cuerpo completo) y recomendar días según el nivel. Quitar DIAS_POR_SEMANA_POR_DEFECTO.
