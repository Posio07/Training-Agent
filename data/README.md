# Datos de la app

## `exercise-muscles.csv` · relación de cada ejercicio con cada músculo (formato largo, v2)

Una fila por cada par ejercicio-músculo. Es la **fuente de verdad** de qué músculos trabaja cada ejercicio del catálogo y con qué relación. Por ahora la app solo carga estos datos: ningún cálculo usa todavía la relación ni la evidencia, y el plan muestra lo mismo que antes (DEC-013). El conteo fraccionado es la Fase 2 del validador (`docs/specs/validador.md`).

### Columnas

| Columna | Qué lleva |
| --- | --- |
| `exerciseId` | Id único del ejercicio en el catálogo (`ifbb-pro-agent/js/knowledge.js`), por ejemplo `quads.leg_press`. No se inventan ni se cambian. |
| `muscle` | Uno de los 10 grupos: `chest` (pecho), `back` (espalda), `shoulders` (hombros), `quads` (cuádriceps), `hamstrings` (isquiotibiales), `glutes` (glúteos), `calves` (pantorrillas), `biceps`, `triceps`, `abs` (abdomen). |
| `relacion` | `directa` (el músculo es el generador primario de fuerza del ejercicio), `indirecta` (sinergista: se entrena de forma significativa, pero no es el generador primario) o `ninguna` (se evaluó y no hay relación). Un par sin fila no se evaluó y cuenta como ninguna. Un ejercicio puede tener varias directas. **No hay columna de peso**: el peso de cada categoría es una convención global del modelo, no un dato del ejercicio. |
| `evidencia` | `verificado`, `verificado (1 estudio)`, `probable` o `a_verificar` (ver abajo). |
| `fuente` | Autor, año, título y revista de lo que se leyó. Obligatoria si la evidencia es `verificado`, `verificado (1 estudio)` o `probable`. En `a_verificar` puede ir una fuente de contexto o en contra, y la nota lo aclara. |
| `notes` | Qué dice la fuente, con sus límites. Las filas pendientes de una decisión empiezan con `PENDIENTE:`. |
| `review_date` | Fecha de revisión de la fila, `AAAA-MM-DD`. |

### Reglas de datos
- **La evidencia solo mueve una relación entre categorías.** Está prohibido usar pesos a medida por ejercicio.
- **Una medición directa de hipertrofia (resonancia o ultrasonido) prevalece sobre EMG o biomecánica.**
- **Un solo estudio puede mover la relación un paso** (ninguna ↔ indirecta ↔ directa), y la fila se marca `verificado (1 estudio)`.

### Niveles de evidencia
- **`verificado`:** estudios que **midieron hipertrofia** de ese músculo con ese ejercicio o uno equivalente (la nota dice cuando es "equivalente").
- **`verificado (1 estudio)`:** igual que `verificado`, pero con **un solo** estudio de medición directa. Si la fila movió la relación, movió un solo paso.
- **`probable`:** solo EMG o una clasificación publicada (por ejemplo, la Tabla 1 de Pelland et al. 2026). No mide hipertrofia de esa combinación.
- **`a_verificar`:** sin fuente leída. Es preferible dejar `a_verificar` antes que anotar una fuente de la que no se está seguro: **nunca se inventan citas**.

El detalle de cómo se asignó cada nivel y de las fuentes leídas está en `docs/research/fuentes-musculos-ejercicio.md`.

### `exercise-buckets.csv` · dónde se programa cada ejercicio
Dos columnas, `exerciseId` y `bucket`: un bucket **único** por ejercicio (uno de los 10 grupos), el grupo del catálogo donde vive (día, rotación, mapa de lesiones). Es independiente de las relaciones: la sentadilla búlgara de glúteo se programa en `glutes` y es directa de `quads` y de `glutes`. Un test exige que coincida con el catálogo.

### Reglas que valida el parser
- Cada ejercicio del catálogo tiene **al menos una** fila `directa` (los tests lo comprueban). La única excepción es el paseo del granjero (`functional.farmer_carry`), que no suma volumen de hipertrofia a ningún grupo y por eso no tiene filas.
- No se repite el mismo par `exerciseId` + `muscle`, ni un ejercicio en el CSV de buckets.
- Valores de `relacion`, `evidencia`, `muscle` y `bucket` solo los de las tablas de arriba, y `review_date` con formato `AAAA-MM-DD`.

### Cómo abrirlo y guardarlo con Excel (en español)
El archivo usa UTF-8 y coma como separador. Excel en español guarda con **punto y coma**; el parser acepta ambos, no hace falta convertirlos.

**Abrir**
1. No hacer doble clic (Excel puede leer mal las tildes). En Excel: *Datos → Obtener datos → Desde un archivo → Desde texto o CSV*.
2. *Origen del archivo:* `65001: Unicode (UTF-8)`. *Delimitador:* coma.
3. Elegir *Transformar datos* y poner la columna `review_date` como tipo **Texto** (si no, Excel la convierte en una fecha y la guarda como `24/10/2026`, que el parser rechaza). Luego *Cerrar y cargar*.

**Guardar**
1. *Archivo → Guardar como*, y en *Tipo* elegir **CSV UTF-8 (delimitado por comas) (*.csv)**.
2. **No** usar "CSV (delimitado por comas)" a secas: guarda en otra codificación y rompe las tildes.
3. Si Excel pregunta si mantener el formato, responder que sí.
4. Al editar, no cambiar ni borrar los nombres de la fila de encabezado. Las columnas pueden ir en otro orden.

### Después de cambiar el CSV
La app no lee el CSV: GitHub Pages solo publica la carpeta `ifbb-pro-agent/`, y el modo sin conexión necesita todo precargado. Por eso hay un módulo **generado y subido al repositorio**, `ifbb-pro-agent/js/exerciseMuscles.js`. Cada vez que cambie alguno de los dos CSV hay que regenerarlo:

```
node scripts/build-exercise-muscles.js          # regenera el módulo (falla y explica si el CSV tiene errores)
node scripts/build-exercise-muscles.js --check  # solo comprueba que módulo y CSV coinciden
node --test ifbb-pro-agent/tests/engine.test.js
```

Un test de `engine.test.js` falla si el módulo no coincide con el CSV, y ese archivo es la puerta del despliegue a Pages. Si se edita el CSV directamente en GitHub sin regenerar el módulo, el despliegue se frena hasta regenerarlo.

## `perfil-articular.csv` · demanda de cada ejercicio en lumbar, hombro y rodilla (Fase 3, DEC-021)

Una fila por ejercicio y articulación; **todo el catálogo lleva perfil** (36 ejercicios × 3 articulaciones desde DEC-022, que agregó el remo con apoyo de pecho). Por ahora la app solo carga estos datos: ninguna regla articular los usa todavía (`docs/specs/validador-fase3.md`).

| Columna | Qué lleva |
| --- | --- |
| `exerciseId` | Id del ejercicio del catálogo (los mismos de `exercise-muscles.csv`). |
| `articulacion` | `lumbar`, `hombro` o `rodilla`. |
| `nivel` | `alta`, `media` o `baja`: demanda ordinal, **sin pesos**. El criterio que la define está en la spec (criterio de modelado E4). |
| `evidencia` | `a_verificar` (sin fuente leída; es lo que dice la spec) o `probable` (con `fuente`). `verificado` no existe aquí: exige medir hipertrofia. Hoy 5 celdas son `probable` (extensión decidida por Emanuel el 2026-11-07: fuente leída que respalda el nivel y nivel que no salió de un desempate) y el resto `a_verificar`. |
| `origen` | `spec_inicial` (la tabla de 18 ejercicios de la spec) o `criterio_e4` (el criterio de modelado aplicado al resto). |
| `ambiguo` | `si` cuando el criterio no resuelve el caso; la nota dice por qué y el nivel es provisional hasta que Emanuel decida. Hoy ninguna celda queda en `si`: las 27 que lo estaban se resolvieron con las reglas de desempate de la spec y la nota cita la regla. |
| `fuente` | Autor, año, revista y PMID de una fuente candidata, si la hay. |
| `notes` | Motivo del nivel y de la ambigüedad. |
| `review_date` | `AAAA-MM-DD`. |

Después de cambiar el CSV: `node scripts/build-perfil-articular.js` (regenera el módulo, que se sube al repositorio) y `--check` para comprobarlo. Un ejercicio del catálogo sin alguna de las tres articulaciones hace fallar el script y los tests.

## `perfil-articular-variantes.csv` · perfil articular de las variantes partidas (núcleo v2, B-031)
Mismo formato y mismas reglas que `perfil-articular.csv`, pero con una fila por articulación para cada una de las 31 variantes que salen de partir un ejercicio con "o" en el nombre (por ejemplo `quads.squat_back` y `quads.squat_hack`). Se clasifican con el criterio de modelado y las reglas de desempate de `docs/specs/validador-fase3.md`; todas entran `a_verificar`. El módulo `ifbb-pro-agent/js/core-v2/perfilArticularVariantes.js` se genera con `node scripts/build-perfil-articular-variantes.js` (`--check` lo comprueba). Los aportes por músculo de estas variantes se heredan del ejercicio original: conservan su estado de verificación y llevan la marca `heredadoDe` (no tienen CSV propio todavía).

## `alimentos.csv` y `alimentos-usda.csv` · base de alimentos (B-086)
205 alimentos comunes con nombre en español. Las cifras son de USDA FoodData Central, SR Legacy (abril de 2018), publicadas bajo CC0 1.0: no hace falta permiso y USDA pide citarla (https://fdc.nal.usda.gov/api-guide).

- **`alimentos.csv` se edita a mano.** `fdcId` es el alimento de USDA; `otrosNombres` van separados por `;`; `sugerir` dice si la app lo propone `primero`, después (`si`) o nunca (`no`) (DEC-063); `estado` es `crudo`, `cocido` o `listo` (las cifras son de ese estado); `gluten` es `si`, `no` o `revisar`; `alergenos` son los del alimento en sí; `posibles` son los que suele traer según la marca o por contacto (solo con `revisarEtiqueta`, y si incluyen trigo el gluten es `revisar`); `revisarEtiqueta` vale 1 en productos envasados, que pueden traer otros, y en frituras de casa, por el aceite. Aceites, azúcar y claras quedan en 0: el riesgo es bajo y casi nunca traen más ingredientes (criterio propio). `porcionG` tiene que salir de una porción de USDA.
- **`alimentos-usda.csv` no se edita.** Lo copia el script desde los CSV de USDA.
- `node scripts/build-alimentos.js` regenera `ifbb-pro-agent/js/alimentos.js`, `--check` lo comprueba y `--usda <carpeta>` vuelve a copiar las cifras.

Las marcas de gluten y alérgenos son criterio propio a partir del alimento, no un dato de USDA: tienen una primera revisión, producto por producto. Cómo se usan está en DEC-063 y, para la celiaquía, en DEC-064: un producto con `revisarEtiqueta` nunca se propone a quien tiene una alergia hasta que confirme que leyó la etiqueta.
