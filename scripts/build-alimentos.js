#!/usr/bin/env node
/* Genera ifbb-pro-agent/js/alimentos.js desde dos CSV:
 *   data/alimentos.csv       lo que se escribe a mano: nombre en español, grupo, gluten, alérgenos y porción casera.
 *   data/alimentos-usda.csv  las cifras por 100 g, copiadas de USDA FoodData Central (SR Legacy, abril de 2018). No se edita a mano.
 *
 *   node scripts/build-alimentos.js                   regenera el módulo
 *   node scripts/build-alimentos.js --check           falla si el módulo no coincide con los CSV
 *   node scripts/build-alimentos.js --usda <carpeta>  vuelve a copiar las cifras desde los CSV de USDA ya descomprimidos y regenera el módulo
 *
 * Descarga: https://fdc.nal.usda.gov/download-datasets (SR Legacy, CSV). */
'use strict';
const fs = require('fs');
const path = require('path');

const COLUMNAS = ['id', 'fdcId', 'nombre', 'otrosNombres', 'grupo', 'estado', 'sugerir', 'gluten', 'alergenos', 'posibles', 'revisarEtiqueta', 'porcion', 'porcionG'];
const COLUMNAS_USDA = ['fdcId', 'descripcion', 'kcal', 'proteina', 'carbohidrato', 'grasa', 'fibra', 'porcionesUsda'];
const GRUPOS = ['carnes', 'pescados', 'huevos', 'lacteos', 'granos', 'tuberculos', 'legumbres', 'frutas', 'verduras', 'grasas', 'extras', 'platos'];
const ESTADOS = ['crudo', 'cocido', 'listo'];
const SUGERIR = ['primero', 'si', 'no']; // DEC-063: qué propone la app antes, después o nunca
const GLUTEN = ['si', 'no', 'revisar'];
const ALERGENOS = ['leche', 'huevo', 'pescado', 'crustaceos', 'moluscos', 'nueces', 'mani', 'trigo', 'soya', 'sesamo'];
const NUTRIENTES = { 1008: 'kcal', 1003: 'proteina', 1005: 'carbohidrato', 1004: 'grasa', 1079: 'fibra' }; // ids de nutrient.csv
const FRACCIONES = [0.25, 0.5, 1, 2, 3]; // de una porción de USDA

const RAIZ = path.join(__dirname, '..');
const CSV = path.join(RAIZ, 'data', 'alimentos.csv'), CSV_USDA = path.join(RAIZ, 'data', 'alimentos-usda.csv');
const MODULO = path.join(RAIZ, 'ifbb-pro-agent', 'js', 'alimentos.js');

// CSV mínimo (RFC 4180, separado por comas) a objetos.
function leerCsv(texto) {
  const filas = []; let fila = [], celda = '', dentro = false;
  const t = texto.replace(/^\uFEFF/, '');
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (dentro) { if (c !== '"') celda += c; else if (t[i + 1] === '"') { celda += '"'; i++; } else dentro = false; }
    else if (c === '"') dentro = true;
    else if (c === ',') { fila.push(celda); celda = ''; }
    else if (c === '\n') { fila.push(celda); filas.push(fila); fila = []; celda = ''; }
    else if (c !== '\r') celda += c;
  }
  if (celda || fila.length) { fila.push(celda); filas.push(fila); }
  const cab = filas.shift();
  return filas.filter(f => f.length > 1).map(f => Object.fromEntries(cab.map((k, i) => [k, f[i] === undefined ? '' : f[i]])));
}
const escribirCsv = (columnas, filas) => [columnas].concat(filas.map(f => columnas.map(c => String(f[c] === undefined ? '' : f[c])))).map(f => f.map(v => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v)).join(',')).join('\n') + '\n';

function extraerUsda(carpeta, alimentos) {
  const leer = n => leerCsv(fs.readFileSync(path.join(carpeta, n), 'utf8'));
  const ids = new Set(alimentos.map(a => a.fdcId)), por = {};
  leer('food.csv').forEach(r => { if (ids.has(r.fdc_id)) por[r.fdc_id] = { fdcId: r.fdc_id, descripcion: r.description, porciones: [] }; });
  leer('food_nutrient.csv').forEach(r => { if (por[r.fdc_id] && NUTRIENTES[r.nutrient_id]) por[r.fdc_id][NUTRIENTES[r.nutrient_id]] = Number(r.amount); });
  leer('food_portion.csv').forEach(r => { if (por[r.fdc_id]) por[r.fdc_id].porciones.push(`${Number(r.amount)} ${r.modifier}=${Number(r.gram_weight)}`); });
  return alimentos.map(a => { if (!por[a.fdcId]) throw new Error(`${a.id}: USDA no tiene el alimento ${a.fdcId}`); return Object.assign(por[a.fdcId], { porcionesUsda: por[a.fdcId].porciones.join(' ; ') }); });
}

// Devuelve la lista de errores: vacía si los dos CSV están bien.
function validar(alimentos, usda) {
  const errores = [], por = Object.fromEntries(usda.map(u => [u.fdcId, u])), vistos = new Set(), nombres = new Set();
  alimentos.forEach(a => {
    const mal = m => errores.push(`${a.id || '(sin id)'}: ${m}`), u = por[a.fdcId];
    if (!/^[a-z0-9_]+$/.test(a.id)) mal('id no válido'); if (vistos.has(a.id)) mal('id repetido'); vistos.add(a.id);
    if (!a.nombre || nombres.has(a.nombre)) mal('nombre vacío o repetido'); nombres.add(a.nombre);
    if (!GRUPOS.includes(a.grupo)) mal(`grupo «${a.grupo}»`); if (!ESTADOS.includes(a.estado)) mal(`estado «${a.estado}»`); if (!GLUTEN.includes(a.gluten)) mal(`gluten «${a.gluten}»`);
    if (!SUGERIR.includes(a.sugerir)) mal(`sugerir «${a.sugerir}»`);
    if (!['0', '1'].includes(a.revisarEtiqueta)) mal('revisarEtiqueta debe ser 0 o 1');
    const al = a.alergenos ? a.alergenos.split(';') : []; al.filter(x => !ALERGENOS.includes(x)).forEach(x => mal(`alérgeno «${x}»`));
    if (al.includes('trigo') && a.gluten !== 'si') mal('tiene trigo y no dice gluten «si»');
    const pos = a.posibles ? a.posibles.split(';') : []; pos.filter(x => !ALERGENOS.includes(x) || al.includes(x)).forEach(x => mal(`alérgeno posible «${x}» desconocido o ya marcado como seguro`));
    if (pos.length && a.revisarEtiqueta !== '1') mal('tiene alérgenos posibles sin revisarEtiqueta');
    if (pos.includes('trigo') && a.gluten === 'no') mal('puede tener trigo y dice gluten «no»');
    if (a.gluten === 'revisar' && a.revisarEtiqueta !== '1') mal('gluten «revisar» sin revisarEtiqueta');
    if (!u) { mal(`falta ${a.fdcId} en alimentos-usda.csv`); return; }
    ['kcal', 'proteina', 'carbohidrato', 'grasa'].forEach(k => { if (u[k] === '' || !(Number(u[k]) >= 0)) mal(`sin ${k}`); });
    if (Number(u.proteina) + Number(u.carbohidrato) + Number(u.grasa) > 101) mal('los macros pasan de 100 g');
    const gramos = u.porcionesUsda.split(' ; ').map(x => Number(x.slice(x.lastIndexOf('=') + 1)));
    if (!gramos.some(g => FRACCIONES.some(f => Math.abs(g * f - Number(a.porcionG)) < 0.06))) mal(`la porción de ${a.porcionG} g no sale de las de USDA`);
  });
  return errores;
}

function construir(alimentos, usda) {
  const por = Object.fromEntries(usda.map(u => [u.fdcId, u]));
  const lista = alimentos.map(a => { const u = por[a.fdcId]; return {
    id: a.id, fdcId: Number(a.fdcId), nombre: a.nombre, otrosNombres: a.otrosNombres ? a.otrosNombres.split(';') : [], grupo: a.grupo, estado: a.estado, sugerir: a.sugerir,
    gluten: a.gluten, alergenos: a.alergenos ? a.alergenos.split(';') : [], posibles: a.posibles ? a.posibles.split(';') : [], revisarEtiqueta: a.revisarEtiqueta === '1', porcion: a.porcion, porcionG: Number(a.porcionG),
    kcal: Number(u.kcal), proteina: Number(u.proteina), carbohidrato: Number(u.carbohidrato), grasa: Number(u.grasa), fibra: u.fibra === '' ? null : Number(u.fibra) }; });
  return `/* GENERADO por scripts/build-alimentos.js desde data/alimentos.csv y data/alimentos-usda.csv. No editar a mano.
 * Cifras por 100 g de parte comestible: USDA FoodData Central, SR Legacy (abril de 2018). \`fibra\` es null si USDA no la midió.
 * \`alergenos\` son los del alimento en sí. \`posibles\` son los que suele traer según la marca o por contacto.
 * Con \`revisarEtiqueta\`, ninguna lista vacía significa libre de alérgenos: hay que leer el producto comprado. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ALIMENTOS = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  return [
${lista.map(a => '    ' + JSON.stringify(a) + ',').join('\n')}
  ];
});
`;
}

function main(args) {
  const alimentos = leerCsv(fs.readFileSync(CSV, 'utf8')), i = args.indexOf('--usda');
  if (i !== -1) fs.writeFileSync(CSV_USDA, escribirCsv(COLUMNAS_USDA, extraerUsda(args[i + 1], alimentos)));
  const usda = leerCsv(fs.readFileSync(CSV_USDA, 'utf8')), errores = validar(alimentos, usda);
  if (errores.length) { console.error(errores.join('\n')); return 1; }
  const js = construir(alimentos, usda);
  if (args.includes('--check')) {
    if (!fs.existsSync(MODULO) || fs.readFileSync(MODULO, 'utf8') !== js) { console.error('js/alimentos.js no coincide con los CSV: corre node scripts/build-alimentos.js'); return 1; }
    console.log(`alimentos.js al día (${alimentos.length} alimentos)`); return 0;
  }
  fs.writeFileSync(MODULO, js); console.log(`alimentos.js generado (${alimentos.length} alimentos)`); return 0;
}

if (require.main === module) process.exit(main(process.argv.slice(2)));
module.exports = { leerCsv, validar, construir, COLUMNAS, GRUPOS, ALERGENOS, CSV, CSV_USDA, MODULO };
