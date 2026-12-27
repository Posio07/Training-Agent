/* Recorrido en Chromium móvil del registro diario de comidas (DEC-072) sobre la app real: cada día empieza vacío, se carga el día normal o el anterior con un
 * toque, se corrige un día pasado y, al cambiar la fecha con la app abierta, se vuelve a hoy.
 * Uso: NODE_PATH=/opt/node22/lib/node_modules node ifbb-pro-agent/tests/e2e-diario.js */
const assert = require('node:assert/strict');
const { abrir, perfil, leer } = require('./e2e-comun.js');

(async () => {
  const foto = async (page, n) => { if (process.env.FOTOS) await page.locator('#comidas').screenshot({ path: `${process.env.FOTOS}/${n}.png` }); };
  const normal = [[{ id: 'huevo', g: 150 }], [{ id: 'arroz_blanco', g: 200 }, { id: 'pollo_pechuga', g: 150 }]];
  const { page, errores, cerrar, base } = await abrir({ seed: { profiles: [perfil('p1', { name: 'Prueba' }), perfil('p2', { name: 'Otra' })].map(p => Object.assign(p, { platos: normal })), activeId: 'p1' }, abrir: false });
  await page.clock.install({ time: new Date('2026-12-27T20:00:00') }); await page.goto(base, { waitUntil: 'networkidle' });
  const mio = async () => (await leer(page)).profiles[0], dia = () => page.textContent('#comidas-dia'), HOY = '2026-12-27', AYER = '2026-12-26';
  await page.click('[data-tab=diet]');

  // Lo del día normal no cuenta como comido.
  assert.equal(await dia(), 'Hoy'); assert.equal(await page.locator('#comidas-kcal').count(), 0); assert.equal(await page.locator('#comidas [data-item]').count(), 0);
  assert.ok(await page.locator('[data-dia="2026-12-28"]').isDisabled(), 'no se anota el futuro'); await foto(page, 'vacio');

  // Ayer: se carga el día normal y se cambia una cosa. La plantilla no cambia.
  await page.click(`[data-dia="${AYER}"]`); assert.equal(await dia(), 'Ayer'); await page.click('[data-cargar=normal]');
  await page.click('[data-item="0,0"]'); await page.fill('#gramos', '100'); await page.click('.hoja button[type=submit]');
  let p = await mio(); assert.equal(p.diario[AYER][0][0].g, 100); assert.deepEqual(p.platos, normal);
  assert.doesNotMatch(await page.textContent('#comidas .macros'), /de \d+ kcal/, 'un día pasado no se compara con la dieta de hoy'); assert.equal(await page.locator('#comidas-falta').count(), 0); await foto(page, 'ayer');

  // Hoy: solo una comida, copiada de ayer; y la lista de los últimos días.
  await page.click(`[data-dia="${HOY}"]`); await page.click('[data-copiar="1"]'); assert.match(await page.textContent('.hoja'), /de ayer/); assert.match(await page.textContent('.hoja'), /de mi día normal/);
  await page.locator('.hoja [data-de]').first().click(); p = await mio(); assert.deepEqual(p.diario[HOY], [[], p.diario[AYER][1]]);
  assert.match(await page.textContent('#comidas .macros'), /de [\d.,\s]+kcal/);
  await page.click('#d-dias summary'); assert.match(await page.textContent(`[data-ver="${AYER}"]`), /kcal/); assert.match(await page.textContent('[data-ver="2026-12-25"]'), /Sin registro/); assert.doesNotMatch(await page.textContent('[data-ver="2026-12-25"]'), /0 kcal/); await foto(page, 'semana');
  await page.click(`[data-ver="${AYER}"]`); assert.equal(await dia(), 'Ayer'); assert.notEqual(await page.locator('#d-dias').getAttribute('open'), null, 'la lista sigue abierta');

  // Guardar un día como normal pregunta antes de reemplazar; editar la plantilla no anota nada.
  await page.click('[data-hacer-normal]'); await page.click('#modal-cancel'); assert.deepEqual((await mio()).platos, normal);
  await page.click('[data-hacer-normal]'); await page.click('#modal-confirm'); await page.waitForTimeout(100); assert.equal((await mio()).platos[0][0].g, 100);
  await page.click('[data-dia=normal]'); assert.match(await page.textContent('#comidas'), /nada de aquí cuenta como comido/); await foto(page, 'normal');
  const antes = JSON.stringify((await mio()).diario); await page.click('[data-item="0,0"]'); await page.click('#quitar-item'); p = await mio(); assert.equal(p.platos[0].length, 0); assert.equal(JSON.stringify(p.diario), antes);

  // Pasa la medianoche con la app abierta: al volver, hoy es otro día y está vacío; lo anterior queda.
  await page.click(`[data-dia="${HOY}"]`); await page.clock.setFixedTime(new Date('2026-12-28T07:00:00')); await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  assert.equal(await dia(), 'Hoy'); assert.equal(await page.locator('#comidas [data-item]').count(), 0); assert.ok((await mio()).diario[HOY]);
  await page.click('[data-cargar="2026-12-27"]'); p = await mio(); assert.deepEqual(p.diario['2026-12-28'], p.diario[HOY]);

  // Con la hoja abierta a medianoche: al cerrarla se ve el día nuevo; y si no hubo aviso del sistema, el primer toque solo trae el día nuevo.
  await page.click('[data-agregar="0"]'); await page.clock.setFixedTime(new Date('2026-12-29T07:00:00')); await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await page.click('[data-cerrar]');
  assert.equal(await page.locator('#comidas [data-item]').count(), 0); await page.click('[data-dia="2026-12-28"]'); assert.equal(await dia(), 'Ayer'); await page.click('[data-dia="2026-12-29"]');
  await page.clock.setFixedTime(new Date('2026-12-30T07:00:00')); const previo = JSON.stringify((await mio()).diario); await page.click('[data-cargar=normal]'); assert.equal(JSON.stringify((await mio()).diario), previo, 'no anota en el día equivocado');
  assert.equal(await page.locator('[data-dia="2026-12-29"]').count(), 1, 'ayer ya es el 29');
  // Lo que se agrega con una hoja abierta desde antes de la medianoche queda en el día en que se abrió, y se dice.
  await page.click('[data-agregar="0"]'); await page.fill('#buscar-alimento', 'huevo'); await page.click('#resultados [data-op=huevo]'); await page.clock.setFixedTime(new Date('2026-12-31T00:05:00')); await page.click('.hoja button[type=submit]');
  assert.ok((await mio()).diario['2026-12-30']); await page.getByText('Quedó anotado en el día anterior').waitFor(); assert.equal(await page.locator('#comidas [data-item]').count(), 0);
  await page.click('[data-dia="2026-12-30"]'); await page.click('[data-vaciar]'); await page.click('#modal-confirm'); await page.waitForTimeout(100);
  // Con otro perfil se abre en hoy, no en el día que se estaba viendo.
  const activar = async id => { await page.click('[data-tab=profiles]'); await page.click(`[data-id="${id}"] [data-act=open]`); await page.click('[data-tab=diet]'); };
  assert.equal(await dia(), 'Ayer'); await activar('p2'); assert.equal(await dia(), 'Hoy'); await activar('p1');
  await page.click('[data-dia="2026-12-30"]'); await page.click('[data-dia="2026-12-29"]'); await page.click('[data-dia="2026-12-28"]');

  // Borrar un día pide confirmar y lo deja sin registro.
  await page.click('[data-vaciar]'); await page.click('#modal-confirm'); await page.waitForTimeout(100); p = await mio(); assert.ok(!('2026-12-28' in p.diario)); assert.ok(p.diario[HOY]);
  await page.reload({ waitUntil: 'networkidle' }); await page.click('[data-tab=diet]'); assert.deepEqual(Object.keys((await mio()).diario).sort(), [AYER, HOY]);
  assert.deepEqual(errores, []); await cerrar(); console.log('OK: registro diario de comidas');
})().catch(e => { console.error(e); process.exit(1); });
