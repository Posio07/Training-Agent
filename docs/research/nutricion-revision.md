# Revisión de los números de nutrición

Revisión del 2026-12-23, hecha por el agente (bloque 4 de B-076). Compara cada número de nutrición de `ifbb-pro-agent/js/engine.js` con el manual NSCA 5.ª ed. (capítulos 10 y 11) y con PubMed. **No cambia nada de la app:** cada cambio propuesto es de nivel 2 y espera a Emanuel. **No fue una búsqueda sistemática.**

Las páginas del NSCA son las impresas en el manual.

## Lo importante
1. **La mayoría de los números tiene fuente.** Lo que es criterio propio son sobre todo los topes, los pisos y qué valor exacto se eligió dentro de un rango.
2. **El déficit máximo del 30 % es criterio propio y puede quedar alto.** El NSCA habla de un déficit moderado de unas 500 kcal (p. 645) y un metaanálisis aconseja no pasar de 500 kcal para conservar músculo. Con un gasto de 3000 kcal, el 30 % deja llegar a 900.
3. **La equivalencia del pollo está mal.** La app dice 23 g de proteína por 100 g cocido; la tabla del NSCA da 25 g en 85 g, o sea 29. Hoy manda comer más pollo del necesario.
4. **Dos frases citan una fuente que no lo dice:** el día de "refeed" (cita a Helms 2014, que no lo menciona) y la ecuación del gasto en reposo (cita a Cunningham 1980, pero la fórmula es la de 1991).
5. **La app no tiene ninguna fuente para bajar carbohidratos en días de descanso.**

## Qué se leyó
| Fuente | Qué se leyó |
| --- | --- |
| NSCA 5.ª ed., capítulos 10 (Forsythe) y 11 (Arent y Smith-Ryan) | Las secciones de macronutrientes, fibra, agua, energía, aumento y pérdida de peso, y RED-S |
| Helms et al. 2014, J Int Soc Sports Nutr 11:20, PMID 24864135, doi 10.1186/1550-2783-11-20 | Partes del texto completo: calorías, macronutrientes y frecuencia de comidas; búsqueda de palabras en el resto |
| Iraki et al. 2019, Sports 7(7):154, PMID 31247944, doi 10.3390/sports7070154 | Partes del texto completo: calorías, resumen y tabla 1 |
| Schoenfeld y Aragon 2018, J Int Soc Sports Nutr 15:10, PMID 29497353, doi 10.1186/s12970-018-0215-1 | Partes del texto completo |
| Jäger et al. 2017 (ISSN, proteína), PMID 28642676, doi 10.1186/s12970-017-0177-8 | Partes del texto completo: dosis por comida |
| Garthe et al. 2011, PMID 21558571, doi 10.1123/ijsnem.21.2.97 | Texto completo (leído después, para DEC-062) |
| Murphy y Koehler 2022, PMID 34623696, doi 10.1111/sms.14075 | Texto completo (leído después, para DEC-062) |
| Morton et al. 2018, PMID 28698222, doi 10.1136/bjsports-2017-097608 | Solo resumen |
| Cunningham 1980, PMID 7435418, doi 10.1093/ajcn/33.11.2372, y 1991, PMID 1957828, doi 10.1093/ajcn/54.6.963 | Solo resúmenes |
| O'Neill et al. 2023, PMID 37632665, doi 10.1007/s40279-023-01896-z | Solo resumen |
| Heymsfield et al. 2012, PMID 22257646, doi 10.1016/j.metabol.2011.11.012 | Solo resumen |
| Egan y Collins 2022, PMID 35103583, doi 10.1017/S0029665121003669 | Solo resumen |
| Helms et al. 2023, PMID 37914977, doi 10.1186/s40798-023-00651-y | Solo resumen |
| Campbell et al. 2020, PMID 33467235, doi 10.3390/jfmk5010019, y la crítica de Peos et al. 2020, PMID 33467300, doi 10.3390/jfmk5040085 | Solo resúmenes |
| Whittaker y Wu 2021, PMID 33741447, doi 10.1016/j.jsbmb.2021.105878 | Solo resumen. Tiene una corrección publicada (PMID 41139558) que no se leyó |

## Número por número
**F** = tiene fuente. **P** = criterio propio. **F/P** = el rango tiene fuente y el valor elegido es propio.

### Gasto
| Número en `engine.js` | | Qué dicen las fuentes | Qué cambiaría |
| --- | --- | --- | --- |
| Gasto en reposo: 370 + 21,6 × masa magra | F | Es la ecuación de Cunningham **1991**. El NSCA (p. 643) usa la de 1980: 500 + 22 × masa libre de grasa, que da unas 160 kcal más con 75 kg. En 29 estudios con deportistas ninguna de las dos difirió en promedio de lo medido, pero todas fallan bastante persona por persona (O'Neill) | No cambiar la fórmula: la de 1991 es la más prudente al estimar gasto. **Corregir la cita** |
| Mifflin-St Jeor si no hay % de grasa | F | En deportistas se desvía de lo medido (O'Neill). La app la usa solo sin datos de grasa | Nada; pedir las medidas, como ya hace |
| % de grasa supuesto sin datos: 18 hombres, 26 mujeres | P | — | Nada: la app avisa que es un supuesto |
| Factores de actividad de 1,2 a 1,9 | F/P | NSCA p. 643: de 1,2 (sedentario) a 1,9 (muy activo). Los intermedios (1,375, 1,55, 1,725) y las etiquetas por días de entreno no salen del manual | Dejar. Es la mayor fuente de error: el ajuste con pesajes (bloque 5) la corrige |
| 7700 kcal por kg | F | Regla clásica. Sobreestima lo que se baja: al principio cada kilo cuesta menos y después el gasto cae (Heymsfield, Egan) | Dejar como punto de partida y corregir con pesajes |

### Calorías
| Número | | Qué dicen las fuentes | Qué cambiaría |
| --- | --- | --- | --- |
| Ritmo de pérdida: 1,0 / 0,7 / 0,5 % por semana (novato / intermedio / avanzado o ya magro) | F/P | 0,5 a 1 % (Helms 2014). En 24 deportistas, apuntar a 0,7 % conservó mejor la masa magra que 1,4 % (Garthe). Repartirlo por nivel es propio | Bajar el 1,0 % del novato a 0,7 %. Costo: tarda más |
| "Ya magro": 10 % hombres, 18 % mujeres | P | Helms dice que cuanto más magro, más cuidado, sin cifra | Dejar, marcado como propio |
| Ritmo mínimo 0,3 % en definición y 0,2 % en volumen | P | — | Dejar |
| Ritmo máximo si hay fecha: 1,0 % definición, 0,5 % volumen | F | Topes de Helms 2014 e Iraki | Nada |
| Ritmo de subida: 0,5 / 0,35 / 0,25 % | F/P | 0,25-0,5 %; 0,25 % en avanzados (Iraki, tabla 1). El 0,35 es punto medio | Nada |
| **Déficit máximo: 30 % del gasto** | P | NSCA p. 645: moderado, unas 500 kcal. Murphy y Koehler: evitar más de 500 kcal si se quiere conservar músculo. En Garthe, el grupo rápido bajó 30 % y no ganó masa magra; el lento bajó 19 % y sí | **Avisar cuando el déficit pase de 500 kcal**, sin bloquear. Costo: más avisos a gente grande |
| **Piso: el gasto en reposo** | P | Ninguna fuente leída fija ese piso. El NSCA mide el riesgo con la energía disponible: alteraciones graves por debajo de 30 kcal por kg de masa magra **después de restar el ejercicio** (p. 650) | Dejar el piso. Ajustar el texto: hoy dice que por debajo "aumenta el riesgo de RED-S" como si el gasto en reposo fuera el umbral |
| Superávit: 20 / 15 / 10 % | F/P | 10-20 %, y 5-10 % en avanzados (Iraki). NSCA p. 643: unas 500 kcal. Con 17 personas, el superávit más grande sumó sobre todo grasa (Helms 2023) | Bajar un escalón: 15 / 10 / 5-10 %. Costo: subida más lenta |

### Macronutrientes
| Número | | Qué dicen las fuentes | Qué cambiaría |
| --- | --- | --- | --- |
| Proteína en definición: 2,7 g/kg de masa magra, con mínimo de 1,8 g/kg de peso | F/P | NSCA p. 645: 2,3-3,1 g/kg de masa libre de grasa, o 1,8-2,7 g/kg de peso. El 2,7 es el centro | Nada |
| Proteína en volumen y mantenimiento: 2,0 g/kg | F/P | NSCA: 1,4-2,0 (pp. 554 y 638) y 1,6-2,2 para ganar peso (p. 644). Más de 1,6 no sumó en promedio (Morton) | Se podría bajar a 1,8. No urge |
| Grasa: 25 % de las calorías | F/P | 15-30 % (Helms 2014). El NSCA no da un objetivo de grasa total en estos capítulos, solo menos de 10 % de saturada (p. 574) | Nada. Agregar el tope de saturada como texto |
| Grasa mínima si faltan carbohidratos: 20 % o 0,5 g/kg | F/P | 0,5 g/kg es el mínimo de Iraki, pensado para volumen. Las dietas bajas en grasa bajaron un poco la testosterona en hombres (Whittaker y Wu) | Nada |
| Carbohidrato mínimo en definición antes de recortar grasa: 1,0 g/kg | P | El NSCA pide 5-6 g/kg a deportistas de fuerza en etapas pico (p. 638). No hay mínimo para definición | Dejar, marcado como propio |
| Aviso de carbohidrato en volumen: 3 g/kg | F | 3-5 g/kg o más (Iraki) | Nada |
| Fibra: 14 g por 1000 kcal | F | NSCA pp. 563-564: 30-38 g en hombres y 21-25 en mujeres. Con 2200 kcal la app da 31 | Nada |
| Agua: 2,5 L hombres, 2,0 L mujeres | F | EFSA, ya decidido en DEC-019. El NSCA usa la referencia de Estados Unidos: 3,7 y 2,7 L de agua total (p. 591) | Dejar: DEC-019 está aceptado |

### Comidas y horarios
| Número | | Qué dicen las fuentes | Qué cambiaría |
| --- | --- | --- | --- |
| 4 comidas al día | F/P | 3 a 6 (Helms 2014, Iraki) | Nada |
| 0,40-0,55 g/kg de proteína por comida | F | Iraki; Schoenfeld y Aragon. NSCA p. 574: 0,25-0,40 g/kg cada 3-4 h | Nada |
| Comer 1-2 h antes y después de entrenar | F | Iraki. Helms aclara que el horario parece pesar poco | Nada |
| **Bajar carbohidratos 20-30 % en días de descanso** | P | Ninguna fuente leída lo respalda | Quitar la cifra o marcarla como propia |
| **"Refeed" cada 7-14 días, "evidencia moderada, HELMS_NUT"** | Cita equivocada | Helms 2014 no lo menciona. Hay un ensayo de 7 semanas con 27 personas (Campbell) cuyo resultado principal no se sostuvo en el reanálisis que publicaron otros autores (Peos) | Quitar "evidencia moderada" y la cita |
| Ajustar ±100-150 kcal | F/P | Helms 2014 pone un ejemplo de 25-50 g de carbohidrato (100-200 kcal) | Nada; es la base del bloque 5 |

### Alimentos
| Número | | Qué dicen las fuentes | Qué cambiaría |
| --- | --- | --- | --- |
| **Pollo cocido: 23 g de proteína por 100 g** | Error | NSCA p. 557: 25 g en 85 g, unos 29 por 100 g | **Corregir a 29** |
| Arroz cocido: 28 g de carbohidrato por 100 g | Sin verificar | No se encontró el valor en las páginas leídas | Verificar con una tabla de composición |
| 400 g de verduras; pescado azul 2 veces por semana; 1-2 g de EPA y DHA | Sin verificar | El NSCA describe el efecto del omega 3 (p. 567) sin dar esa dosis | Agregar la fuente o suavizar |

`mealTable`, en `app.js`, reparte carbohidrato y grasa por comida con porcentajes propios; la pantalla ya dice que es orientativo.

## Decisiones para Emanuel
En orden de importancia. Ninguna estaba aplicada al escribir esta revisión.
1. Corregir el pollo a 29 g por 100 g (error).
2. Corregir las citas del gasto en reposo y del "refeed", y quitar la baja de carbohidratos en descanso (textos).
3. Avisar cuando el déficit pase de 500 kcal.
4. Bajar el ritmo del novato de 1,0 a 0,7 %.
5. Bajar un escalón el superávit.

## Qué falta leer
O'Neill 2023 y Morton 2018 completos. DEC-062 (propuesto) aplica las decisiones 1 a 4; queda la 5.
