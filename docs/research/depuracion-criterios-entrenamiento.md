# Depuración de los criterios propios del entrenamiento

Revisión del 2026-12-27, para DEC-070, DEC-071 y B-093. Base: `main` en 1b9a7d2, `registro.js` con 53 reglas, 27 de ellas en E4. No cubre la dieta.

## Regla de depuración
1. Con un estudio que apoye la regla, se queda con su fuente y su límite.
2. Sin estudio, o con estudios en contra, sale.
3. Excepción: si quitarla puede exponer a alguien lesionado o con síntomas, se queda rotulada como precaución.
4. Nada se quita sin medir qué cambia en los planes.

## Qué se leyó de verdad

| Fuente | Lectura |
| --- | --- |
| Roth et al. 2023, Scand J Med Sci Sports 33(1):20-35, doi 10.1111/sms.14237 (PMID 36114738) | Solo resumen |
| Roth et al. 2022, Eur J Appl Physiol, doi 10.1007/s00421-022-04896-5 (PMC9012799) | Texto completo, por secciones |
| Scarpelli et al., J Strength Cond Res, doi 10.1519/JSC.0000000000003558 | Solo resumen |
| Barsuhn et al. 2025, J Appl Physiol, doi 10.1152/japplphysiol.00476.2024 | Resumen automático del texto completo |
| Camargo et al. 2026, preprint sin revisión por pares, doi 10.64898/2026.02.23.707462 | Resumen automático del texto completo |
| Pelland et al., Sports Med, doi 10.1007/s40279-025-02344-w | Tabla 3 |
| Attarieh et al. 2026, J Strength Cond Res, doi 10.1519/JSC.0000000000005701 | Solo resumen |
| Bourne et al., Br J Sports Med, doi 10.1136/bjsports-2016-096130 | Resumen automático del manuscrito. Hay una corrección de 2019 que no se pudo abrir |
| Maeo et al., Med Sci Sports Exerc, doi 10.1249/MSS.0000000000002523 | Texto completo, por secciones |

Los DOI se comprobaron en Crossref; ninguno figura como retractado.

## Bajar series en definición (×0,85)
- Roth 2023: 38 hombres entrenados, 6 semanas en déficit con proteína alta, 12 contra 20 series semanales de cuádriceps. La masa magra perdida fue parecida y el grosor del recto femoral no difirió.
- Roth 2022 (revisión, 15 estudios): reducir series durante el déficit podría perjudicar la masa magra, pero la evidencia no alcanza para afirmar que más volumen la protege.
- **Conclusión:** no está probado que recortar sea dañino; no hay motivo para el recorte.

## 25 % extra a rezagados y a grupos con énfasis (×1,25)
- A favor: Scarpelli, 16 entrenados. Subir 20 % sobre el volumen previo de cada persona superó a 22 series fijas.
- En contra: Barsuhn, entrenados, terminaron 29 de 55. Subir 30 % o 60 % no superó a mantener el volumen. Poca potencia.
- Camargo, 25 entrenados: +20 % contra +120 %, 2,7 % de diferencia, cerca del error de medida.
- Los tres parten de lo que la persona ya hacía; la app multiplicaba una meta general, que es otra cosa.
- Pelland, tabla 3: entre 11 y 18 series harían falta unas 8,5 más para un aumento detectable. El factor sumaba 3 o 4.
- **Conclusión:** la evidencia no es unánime, pero no sostiene un extra fijo de 25 %.

## Grupos chicos (×0,6)
El ACSM 2026 (PMID 41843416) apoya 10 o más series por grupo muscular y no separa los chicos. Se usa ese 10 en lugar del factor.

## Topes lumbares
Sin fuente para "un ejercicio" ni para "8 series". Medido: no cambian ninguno de los 450 planes sin lesión.

## Sub-patrones de glúteos e isquios
- Glúteos (Attarieh, 17 adultos, 10 semanas): la extensión de cadera hizo crecer más el glúteo mayor, sobre todo abajo; la abducción, la parte alta.
- Isquios (Bourne, 30 hombres, 10 por grupo): la extensión de cadera aumentó más la cabeza larga del bíceps femoral que el curl nórdico. No probó el peso muerto rumano. Maeo: el curl sentado solo también hace crecer los isquios.
- **Conclusión:** perder un sub-patrón merece aviso, no bloqueo.

## Lo que sigue pendiente
- `MAX_HOMBRO_ALTO_POR_SESION`, `DOLOR_SESIONES_MINIMAS`, `DOLOR_VENTANA_DIAS` y `DOLOR_SESIONES_LIMPIAS_DESMARCAR`: esperan las decisiones de `docs/specs/seguimiento-dolor.md`.
- `AVISO_DESCARGA_EJERCICIOS_MIN` y `REPETICIONES_PROPIAS`: no se encontró fuente.
- `EXCLUSIONES_POR_LESION` y `CARDIO_INTENSIDAD_PRUDENTE_PORCENTAJE_FCMAX`: se quedan como precaución.
- `NECESIDAD_SEMANAL_POR_NIVEL`: el ACSM apoya el rango, no los tres valores.
