# Seguimiento del dolor (fase 6, B-019): diseño

**Propuesta para que Emanuel la apruebe. No hay código ni cambia ninguna regla.** Al aprobarla nace su DEC y después se implementa, en su propio PR. Fuentes y qué se leyó de cada una: `docs/research/literatura-fases-3-a-8.md`.

## Qué falta hoy
La app pregunta el dolor durante la serie y nada más. El modelo del que sale el límite de 5 (Silbernagel 2007, p. 899) tiene tres condiciones: no pasar de 5, **haber cedido a la mañana siguiente** y **no subir de una semana a otra**. La app solo mira la primera.

## Cómo se usaría
1. **Durante la serie:** igual que hoy. Número de 0 a 10 y zona, opcional.
2. **Al abrir la app otro día**, solo si en la última sesión se registró dolor: *"Ayer registraste dolor en el hombro. ¿Ya volvió a como estaba antes de entrenar?"* Sí / No / Ahora no.
3. **La app responde con un solo mensaje:**

| Qué pasó | Qué dice y qué hace |
| --- | --- |
| Hasta 2 | Nada |
| De 3 a 5, y cedió | "Dentro de lo aceptable. Sigue igual." |
| Más de 5 en una serie | "Para este ejercicio por hoy." Marca la zona |
| No cedió a la mañana siguiente | Marca la zona |
| El máximo de esta semana supera al de la anterior y pasa de 2 | Marca la zona |

**Zona marcada** (igual que hoy): los ejercicios que más exigen esa zona van sin top set y sin subir carga, y la app propone una variante más suave que el usuario confirma. Se recomienda consultar a un profesional.

**Se desmarca** cuando una sesión con esa zona trabajada queda en 5 o menos y a la mañana siguiente responde que cedió. Sin respuesta, la marca sigue: la app no supone que está bien.

**Nunca dice "recuperado" ni "curado"** (NSCA p. 1652: que baje el dolor no prueba que el tejido sanó).

## Qué reglas quedan
- **Se quedan:** `UMBRAL_DOLOR_BANDERA` (5).
- **Nueva:** `DOLOR_LEVE` (2), el borde entre "nada" y "aceptable" (modelo de Thomeé, citado por Raulline Ullern 2025).
- **Salen:** `DOLOR_VENTANA_DIAS`, `DOLOR_SESIONES_MINIMAS`, `DOLOR_SESIONES_LIMPIAS_DESMARCAR` y `MAX_HOMBRO_ALTO_POR_SESION`.

## Datos
`painFlags[zona]` pasa a `{ marcada, motivo, lecturas: [{ sesionId, fecha, maximo, cedio }] }`, con las lecturas de esta semana y la anterior. `cedio` es sí, no o sin respuesta. Sigue solo en el dispositivo y fuera del export (DEC-009). Sin migración (DEC-023): una marca activa con el formato viejo se perdería, y el PR tendría que decirlo.

## Qué tan firme es
- El límite de 5 se eligió por experiencia clínica y **nunca se comparó con otro**. Hay ensayos con 3 y con 4, y un consenso de expertos con 4.
- Hacer ejercicio con dolor tolerable dio resultados algo mejores a corto plazo e iguales a mediano y largo plazo que hacerlo sin dolor (Smith 2017, 7 ensayos, 385 personas).
- Los ensayos son de tendón de Aquiles, talón, hombro y espalda baja. De rodilla hay uno que usó un sistema para vigilar el dolor (Thomeé 1997, 40 mujeres con dolor patelofemoral, doi 10.1093/ptj/77.12.1690; leído solo en resumen). No comparó límites de dolor.
- Son programas de rehabilitación supervisados, no rutinas de gimnasio. Todo queda como E4.

## Lo que decide Emanuel
1. **¿El mismo límite con una lesión declarada?** Recomendado: sí, 5 para todos. Un solo número es más fácil de recordar y ningún ensayo prueba que 4 sea mejor. La alternativa prudente es 4 con lesión declarada.
2. **¿Preguntar al abrir la app al día siguiente?** Recomendado: sí. Sin notificaciones, que pedirían permisos y otra pieza que mantener.
3. **¿Quitar el tope de dos ejercicios exigentes de hombro?** Recomendado: sí. No tiene fuente y la zona marcada ya baja la exigencia.

## Pruebas que tendría que pasar
Cada fila de la tabla marca o no marca según lo escrito; dos series de la misma sesión cuentan una vez; "Ahora no" no desmarca; la pregunta no se repite el mismo día; el export no lleva nada de esto; ningún texto contiene "recuperado" ni "curado".
