/* Recorrido en Chromium móvil de los límites de seguridad de la dieta (DEC-061) sobre la app real: un menor, el piso de 1200 kcal y las condiciones sin dieta.
 * Uso: NODE_PATH=/opt/node22/lib/node_modules node ifbb-pro-agent/tests/e2e-dieta-segura.js */
const assert = require('node:assert/strict');
const { abrir, perfil, leer } = require('./e2e-comun.js');

(async () => {
  const foto = async (page, n) => { if (process.env.FOTOS) await page.screenshot({ path: `${process.env.FOTOS}/${n}.png`, fullPage: true }); };
  const log = [{ date: '2026-12-01', weightKg: 70 }, { date: '2026-12-08', weightKg: 70.4 }, { date: '2026-12-15', weightKg: 70.2, bodyFatPct: 21 }];
  const menor = perfil('p1', { name: 'Menor', age: 16, weightKg: 70, goal: 'cut', bodyFatPct: 20, targetBf: 8 }); menor.log = log;
  const chica = perfil('p2', { name: 'Chica', sex: 'F', division: 'general_w', age: 30, heightCm: 150, weightKg: 50, bodyFatPct: 30, activity: 'sedentary', goal: 'cut' });
  const adulta = perfil('p3', { name: 'Adulta', sex: 'F', division: 'general_w', age: 30, heightCm: 165, weightKg: 70, bodyFatPct: 30, goal: 'cut' }); adulta.log = log;
  const { page, errores, cerrar } = await abrir({ seed: { profiles: [menor, chica, adulta], activeId: 'p1' } });
  const ir = async tab => { await page.click(`[data-tab=${tab}]`); await page.waitForTimeout(150); };
  const texto = () => page.textContent('#view');
  const kcal = async () => Number((await page.locator('#kcal-dia').textContent()).replace(/\D/g, ''));
  const usar = async id => { await ir('profiles'); if (!(await page.locator('#d-perfiles').getAttribute('open') !== null)) await page.click('#d-perfiles summary'); await page.click(`.profile-item[data-id=${id}] [data-act=open]`); };

  // Menor: come lo que gasta, sin metas de peso ni de grasa en ninguna pestaña.
  await ir('diet');
  assert.match(await texto(), /lo mismo que gastas/); assert.match(await texto(), /Menor de 18 años/); assert.doesNotMatch(await texto(), /NaN|null|undefined|Katch:|Objetivo:/);
  await foto(page, 'menor-dieta');
  await ir('profiles'); assert.equal(await page.locator('#medidas').count(), 0); assert.equal(await page.locator('#btn-share').count(), 0);
  await ir('progress'); assert.doesNotMatch(await texto(), /objetivo|NaN|undefined/i); assert.equal(await page.locator('.chart .target').count(), 0); assert.equal(await page.locator('.chart .line').count(), 1); assert.equal(await page.locator('#log-grasa').count(), 0); assert.doesNotMatch(await texto(), /Grasa|grasa/);
  // El formulario esconde las casillas de grasa y las devuelve a los 18.
  await ir('profiles'); await page.click('#btn-edit'); await page.waitForSelector('#form');
  assert.equal(await page.isVisible('[name=bodyFatPct]'), false); assert.equal(await page.isVisible('[name=targetBf]'), false); assert.equal(await page.isVisible('#nota-menor'), true);
  assert.equal(await page.isVisible('[name=targetDate]'), false); assert.doesNotMatch(await page.textContent('#division-help'), /Grasa/); await page.selectOption('#division', 'classic_m'); assert.doesNotMatch(await page.textContent('#division-help'), /Grasa/);
  await page.fill('[name=age]', '18'); assert.match(await page.textContent('#division-help'), /Grasa en tarima/); assert.equal(await page.isVisible('[name=bodyFatPct]'), true); assert.equal(await page.isVisible('#nota-menor'), false);
  assert.equal(await page.isVisible('[name=healthPregnancy]'), false, 'perfil de hombre'); await page.selectOption('#sex', 'F'); assert.equal(await page.isVisible('[name=healthPregnancy]'), true);
  await page.click('#btn-cancel');

  // El piso de 1200 kcal, aunque gaste menos.
  await usar('p2'); await ir('diet'); assert.equal(await kcal(), 1200); assert.match(await texto(), /se elevan a 1200 kcal/); assert.doesNotMatch(await texto(), /NaN|déficit de -/);
  await foto(page, 'piso');

  // Embarazo: al marcarlo desaparece la dieta y quedan el entrenamiento y el registro.
  await usar('p3'); await ir('diet'); assert.ok(await kcal() > 1200);
  await ir('profiles'); await page.click('#btn-edit'); await page.check('[name=healthPregnancy]'); await foto(page, 'formulario'); await page.click('#form button[type=submit]'); await page.waitForTimeout(300);
  if (await page.locator('#modal-confirm').isVisible().catch(() => false)) await page.click('#modal-confirm');
  await ir('diet'); await page.waitForSelector('#sin-dieta');
  assert.match(await texto(), /embarazo o lactancia/); assert.equal(await page.locator('#kcal-dia, #suplementos, #ajuste-dieta').count(), 0);
  await foto(page, 'sin-dieta');
  await ir('progress'); assert.doesNotMatch(await texto(), /objetivo|NaN/i); await foto(page, 'progreso');
  await ir('profiles'); assert.equal(await page.locator('#medidas, #btn-share').count(), 0); assert.match(await texto(), /no está adaptado a esta etapa/);
  await ir('plan'); assert.ok(await page.locator('#entreno').count(), 'el entrenamiento sigue');
  assert.equal((await leer(page)).profiles.find(x => x.id === 'p3').data.health.diet.pregnancy, true);
  // Quitar la respuesta desde la misma pantalla devuelve la dieta.
  await ir('diet'); await page.click('#btn-edit-health'); await page.uncheck('[name=healthPregnancy]'); await page.click('#form button[type=submit]'); await page.waitForTimeout(300);
  await ir('diet'); assert.ok(await kcal() > 1200);
  // «Borrar datos de salud» también borra las respuestas nuevas.
  await ir('profiles'); await page.click('#btn-edit'); await page.check('[name=healthEatingDisorder]'); await page.click('#form button[type=submit]'); await page.waitForTimeout(300);
  await ir('diet'); await page.waitForSelector('#sin-dieta');
  await page.click('#btn-edit-health'); await page.click('#btn-clear-health'); await page.click('#modal-confirm'); await page.waitForSelector('#btn-clear-health', { state: 'detached' });
  assert.deepEqual((await leer(page)).profiles.find(x => x.id === 'p3').data.health.diet, { renal: false, pregnancy: false, eatingDisorder: false });
  await ir('diet'); assert.ok(await kcal() > 1200);
  assert.deepEqual(errores, [], errores.join('\n'));
  await cerrar();
  console.log('e2e límites de seguridad de la dieta sobre la app real: OK');
})().catch(e => { console.error(e); process.exit(1); });
