/* Recorrido en Chromium móvil de «Tus comidas» y las alergias (DEC-063) sobre la app real.
 * Uso: NODE_PATH=/opt/node22/lib/node_modules node ifbb-pro-agent/tests/e2e-comidas.js */
const assert = require('node:assert/strict');
const { abrir, perfil, leer } = require('./e2e-comun.js');

(async () => {
  const foto = async (page, n, full) => { if (process.env.FOTOS) await page.screenshot({ path: `${process.env.FOTOS}/${n}.png`, fullPage: !!full }); };
  const menor = perfil('p2', { name: 'Menor', age: 16 });
  const { page, errores, cerrar } = await abrir({ seed: { profiles: [perfil('p1', { name: 'Prueba' }), menor], activeId: 'p1' } });
  const ir = async t => { await page.click(`[data-tab=${t}]`); await page.waitForTimeout(150); };
  const mio = async () => (await leer(page)).profiles[0], hoyDe = async () => { const d = (await mio()).diario; assert.equal(Object.keys(d).length, 1); return { platos: Object.values(d)[0] }; }, // DEC-072: lo de hoy
     num = async s => Number((await page.textContent(s)).replace(/[^\d]/g, ''));
  const agregar = async (c, texto, id, g) => { await page.click(`[data-agregar="${c}"]`); await page.fill('#buscar-alimento', texto); await page.click(`#resultados [data-op=${id}]`); if (g) await page.fill('#gramos', String(g)); await page.click('.hoja button[type=submit]'); await page.waitForSelector('.hoja', { state: 'detached' }); };

  await ir('diet'); assert.equal(await page.locator('#comidas-kcal').count(), 0);
  await agregar(0, 'huevo', 'huevo', 150); await agregar(0, 'avena', 'avena_seca'); await agregar(1, 'arroz', 'arroz_blanco', 235); await agregar(1, 'pechuga de pollo', 'pollo_pechuga', 200);
  assert.deepEqual((await hoyDe()).platos[1], [{ id: 'arroz_blanco', g: 235 }, { id: 'pollo_pechuga', g: 200 }]);
  assert.ok(Math.abs(await num('#comidas-kcal') - (155 * 1.5 + 379 * 0.81 + 130 * 2.35 + 330)) < 15, await page.textContent('#comidas-kcal'));
  // Total del día (DEC-068): también carbohidratos y grasa, sumados de lo que hay en la lista.
  const dia = await page.evaluate(() => { const C = window.COMIDAS || COMIDAS; return C.sumar([{ id: 'huevo', g: 150 }, { id: 'avena_seca', g: 81 }, { id: 'arroz_blanco', g: 235 }, { id: 'pollo_pechuga', g: 200 }]); });
  assert.ok(Math.abs(await num('#comidas-carb') - dia.carbohidrato) <= 1 && Math.abs(await num('#comidas-grasa') - dia.grasa) <= 1); assert.match(await page.textContent('#comidas'), /de \d+ g de carbohidratos.*de \d+ g de grasa/s);
  assert.match(await page.textContent('#comidas'), /cambia una de estas proteínas por pescado/); await foto(page, 'comidas', true);

  // Medidas caseras (DEC-065): se ven en la lista, y el contador y los gramos se mueven juntos.
  assert.match(await page.textContent('[data-item="0,0"]'), /3 huevos · 150 g/); assert.match(await page.textContent('[data-item="1,0"]'), /cerca de 1½ tazas/);
  await page.click('[data-item="0,0"]'); assert.equal(await page.textContent('#medida'), '3 huevos'); await page.click('.hoja [data-mover="1"]'); assert.equal(await page.inputValue('#gramos'), '175'); assert.equal(await page.textContent('#medida'), '3½ huevos'); await page.waitForTimeout(400); await foto(page, 'medida');
  await page.fill('#gramos', '100'); assert.equal(await page.textContent('#medida'), '2 huevos'); await page.click('.hoja [data-mover="-1"]'); await page.click('.hoja button[type=submit]'); assert.equal((await hoyDe()).platos[0][0].g, 75); await page.click('[data-item="0,0"]'); await page.fill('#gramos', '150'); await page.click('.hoja button[type=submit]');
  assert.ok(await page.evaluate(async () => { const f = getComputedStyle(document.querySelector('.ali')).backgroundImage, i = new Image(); i.src = f.slice(5, -2); await i.decode(); return i.naturalWidth === 864 && i.naturalHeight === 2016; }), 'el dibujo carga');
  // Copiar una comida y repetir lo que ya usa.
  await page.click('[data-copiar="2"]'); await page.waitForTimeout(400); await foto(page, 'copiar'); await page.click('.hoja [data-de="0"]'); assert.deepEqual((await hoyDe()).platos[2], (await hoyDe()).platos[0]); assert.equal(await page.locator('[data-copiar="2"]').count(), 0);
  for (let i = 0; i < 2; i++) { await page.click('[data-item="2,0"]'); await page.click('#quitar-item'); }
  await page.click('[data-agregar="2"]'); assert.match(await page.textContent('#resultados'), /Los que ya usas/); await page.click('#resultados [data-op=arroz_blanco]'); assert.equal(await page.inputValue('#gramos'), '235'); await page.click('[data-cerrar]');

  // Cambiar la pechuga: misma proteína y otra cifra de calorías.
  const prot = await num('#comidas-prot'); await page.click('[data-item="1,1"]'); await page.waitForTimeout(400); await foto(page, 'cambiar');
  await page.click('.hoja [data-op=corvina]'); assert.ok(Math.abs(await num('#comidas-prot') - prot) <= 1); assert.doesNotMatch(await page.textContent('#comidas'), /por pescado que no/);
  // Sugerencias para completar la proteína.
  await page.click('[data-agregar="2"]'); assert.match(await page.textContent('#resultados'), /Para completar tu proteína/); await page.waitForTimeout(3000); await foto(page, 'agregar'); await page.keyboard.press('Escape'); assert.equal(await page.locator('.hoja').count(), 0);

  // Alergia al pescado y al huevo: avisa en lo que ya estaba, no los ofrece y pide la etiqueta de la avena.
  await page.click('#d-alergias summary'); await page.check('[data-alergeno=pescado]'); await page.check('[data-alergeno=huevo]');
  assert.match(await page.textContent('[data-item="1,1"]'), /Tiene pescado/); assert.match(await page.textContent('[data-item="0,0"]'), /Tiene huevo/); assert.match(await page.textContent('[data-item="0,1"]'), /Revisa la etiqueta/);
  assert.equal(await page.getByText('Qué alimentos elegir').count(), 0, 'la guía general no conoce las alergias'); await foto(page, 'alergias', true);
  await page.click('[data-agregar="2"]'); await page.fill('#buscar-alimento', 'atun'); assert.equal(await page.locator('#resultados [data-op]').count(), 0);
  await page.click('[data-cerrar]'); await page.click('[data-copiar="2"]'); assert.match(await page.textContent('.hoja [data-sin="0"]'), /porque tiene algo que marcaste o lo quitaste: Huevo duroNo se copia sin revisarlo. Agrégalo a mano: Avena/); (await page.locator('.hoja small').allTextContents()).filter(t => /a mano/.test(t)).forEach(t => assert.doesNotMatch(t, /Huevo|Corvina/, 'nunca invita a agregar lo que tiene su alérgeno')); await page.waitForTimeout(400); await foto(page, 'copiar-alergia'); await page.click('[data-cerrar]'); await page.click('[data-agregar="2"]'); await page.fill('#buscar-alimento', ''); assert.match(await page.textContent('#resultados [data-op=avena_seca]'), /revisa la etiqueta/, '«Los que ya usas» avisa antes'); assert.equal(await page.locator('#resultados [data-op=huevo]').count(), 0);
  // Un producto con etiqueta no entra sin confirmar.
  await page.fill('#buscar-alimento', 'chocolate'); await page.click('#resultados [data-op=chocolate_oscuro]'); await page.click('#modal-cancel'); assert.equal(await page.locator('#gramos').count(), 0);
  // Escape responde que no y deja la hoja abierta.
  await page.click('#resultados [data-op=chocolate_oscuro]'); assert.equal(await page.evaluate(() => document.activeElement.id), 'modal-cancel'); await page.keyboard.press('Escape'); assert.equal(await page.locator('.modal-overlay').count(), 0); assert.equal(await page.locator('.hoja').count(), 1); assert.equal((await mio()).data.health.alergias.etiquetas.length, 0);
  await page.click('#resultados [data-op=chocolate_oscuro]'); await page.click('#modal-confirm'); await page.click('.hoja button[type=submit]'); assert.equal(await page.evaluate(() => document.activeElement.dataset.agregar), '2', 'el foco vuelve al botón'); assert.doesNotMatch(await page.textContent('[data-item="2,0"]'), /etiqueta/);
  // Lo tolerado vuelve y se puede quitar otro alimento.
  await page.click('#d-tolerados summary'); await page.check('[data-tolerado=corvina]'); assert.doesNotMatch(await page.textContent('[data-item="1,1"]'), /Tiene/);
  await page.selectOption('#quitar-otro', 'arroz_blanco'); assert.match(await page.textContent('[data-item="1,0"]'), /Lo quitaste/); await page.click('[data-devolver=arroz_blanco]'); assert.doesNotMatch(await page.textContent('[data-item="1,0"]'), /quitaste/);
  await page.click('[data-item="2,0"]'); await page.click('#otra-marca'); assert.match(await page.textContent('[data-item="2,0"]'), /etiqueta/, 'con otra marca se revisa de nuevo');
  await page.click('[data-item="2,0"]'); await page.click('#quitar-item'); assert.equal((await hoyDe()).platos[2].length, 0);

  // El recordatorio de pescado no sale a quien es alérgico, y los suplementos avisan de la leche.
  await page.click('[data-item="1,1"]'); await page.click('#quitar-item'); assert.doesNotMatch(await page.textContent('#comidas'), /por pescado que no/);
  assert.doesNotMatch(await page.textContent('#suplementos'), /son leche/); await page.check('[data-alergeno=leche]'); assert.match(await page.textContent('#suplementos'), /El suero y la caseína son leche: no los tomes/); await page.uncheck('[data-alergeno=leche]');
  // Un marisco pariente pregunta antes de entrar.
  await page.check('[data-alergeno=crustaceos]'); await page.click('[data-agregar="1"]'); await page.fill('#buscar-alimento', 'pulpo'); await page.click('#resultados [data-op=pulpo]'); assert.match(await page.textContent('.modal-card'), /a veces también reacciona/); await foto(page, 'pariente');
  await page.click('#modal-cancel'); assert.equal(await page.locator('#gramos').count(), 0); await page.click('#resultados [data-op=pulpo]'); await page.click('#modal-confirm'); await page.click('.hoja button[type=submit]'); assert.equal((await hoyDe()).platos[1][1].id, 'pulpo'); await page.uncheck('[data-alergeno=crustaceos]');

  // Celiaquía: la sospecha no quita nada y avisa; el diagnóstico filtra, y la avena pide que diga «sin gluten».
  await page.selectOption('#celiaquia', 'sospecha'); assert.match(await page.textContent('#celiaquia-nota'), /No quites el gluten todavía/); assert.equal((await mio()).data.health.alergias.marcadas.includes('gluten'), false);
  await page.click('[data-agregar="1"]'); await page.fill('#buscar-alimento', 'pan blanco'); assert.equal(await page.locator('#resultados [data-op=pan_blanco]').count(), 1); await page.click('[data-cerrar]');
  // Con alergia al trigo, nunca le dice que siga comiendo gluten.
  await page.check('[data-alergeno=trigo]'); assert.match(await page.textContent('#celiaquia-nota'), /Sigue sin comer trigo: tienes alergia/); assert.doesNotMatch(await page.textContent('#alergias'), /No quites el gluten|no lo filtro/); await foto(page, 'trigo', true);
  await page.selectOption('#celiaquia', 'si'); if (await page.locator('#d-tolerados').getAttribute('open') === null) await page.click('#d-tolerados summary'); assert.equal(await page.locator('[data-tolerado=pan_blanco]').count(), 0, 'el gluten no se tolera'); assert.match(await page.textContent('#suplementos'), /No puedes comer gluten/);
  await page.uncheck('[data-alergeno=trigo]'); assert.match(await page.textContent('[data-item="0,1"]'), /Solo si el paquete dice «sin gluten»/);
  await page.selectOption('#celiaquia', 'si'); assert.match(await page.textContent('#celiaquia-nota'), /médico y un nutricionista/); assert.equal((await mio()).data.health.alergias.sospecha, false); await foto(page, 'celiaquia', true);
  await page.click('[data-agregar="1"]'); for (const x of ['pan blanco', 'cebada', 'cerveza']) { await page.fill('#buscar-alimento', x); assert.equal(await page.locator('#resultados [data-op]').count(), 0, x); }
  await page.fill('#buscar-alimento', 'avena en'); await page.click('#resultados [data-op=avena_seca]'); assert.match(await page.textContent('.modal-card'), /¿El paquete dice «sin gluten»/); await foto(page, 'avena'); await page.click('#modal-cancel'); assert.equal(await page.locator('#gramos').count(), 0); await page.click('[data-cerrar]');
  await page.click('[data-agregar="1"]'); await page.fill('#buscar-alimento', 'patacones'); await page.click('#resultados [data-op=patacones]'); assert.match(await page.textContent('.modal-card'), /si ahí se frió algo con harina/); await page.click('#modal-cancel'); await page.click('[data-cerrar]');
  await page.reload({ waitUntil: 'networkidle' }); await ir('diet'); assert.equal(await page.inputValue('#celiaquia'), 'si'); await page.selectOption('#celiaquia', '');

  // Sobrevive a recargar y a editar el perfil; «Borrar datos de salud» quita las alergias y deja las comidas.
  await page.reload({ waitUntil: 'networkidle' }); await ir('diet'); assert.ok(await page.isChecked('[data-alergeno=huevo]'));
  await ir('profiles'); await page.click('#btn-edit'); await page.click('#form button[type=submit]'); await page.waitForTimeout(300); assert.deepEqual((await mio()).data.health.alergias.marcadas, ['pescado', 'huevo']);
  await ir('profiles'); await page.click('#btn-edit'); await page.click('#btn-clear-health'); await page.click('#modal-confirm'); await page.waitForSelector('#btn-clear-health', { state: 'detached' });
  assert.equal((await mio()).data.health.alergias, undefined); assert.equal((await hoyDe()).platos[1].length, 2);
  // A un menor no se le pide contar lo que come.
  await page.evaluate(() => { const k = window.__CLAVE, s = JSON.parse(localStorage.getItem(k)); s.activeId = 'p2'; localStorage.setItem(k, JSON.stringify(s)); }); await page.reload({ waitUntil: 'networkidle' }); await ir('diet');
  assert.equal(await page.locator('#comidas').count(), 0); await page.click('#d-alergias summary'); await page.check('[data-alergeno=pescado]'); assert.equal(await page.getByText('Qué alimentos elegir').count(), 0); await page.selectOption('#celiaquia', 'si'); assert.match(await page.textContent('#celiaquia-nota'), /Aquí la app no revisa tus comidas/); assert.doesNotMatch(await page.textContent('#view'), /NaN|undefined/);
  assert.deepEqual(errores, []); await cerrar(); console.log('OK: comidas, cambios de proteína y alergias');
})().catch(e => { console.error(e); process.exit(1); });
