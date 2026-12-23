/* Recorrido en Chromium móvil del ritmo de peso con promedios semanales (DEC-055), en la pestaña Progreso de la app real.
 * Uso: NODE_PATH=/opt/node22/lib/node_modules node ifbb-pro-agent/tests/e2e-peso.js */
const assert = require('node:assert/strict');
const { abrir, perfil } = require('./e2e-comun.js');

(async () => {
  const fecha = n => new Date(Date.UTC(2026, 10, 1 + n)).toISOString().slice(0, 10);
  const p = perfil('p1', { name: 'Prueba' });
  p.log = Array.from({ length: 13 }, (_, n) => ({ date: fecha(n), weightKg: Math.round((100 - 0.1 * n) * 10) / 10 })).filter((_, n) => n > 5 || n < 2);
  const { page, errores, cerrar } = await abrir({ seed: { profiles: [p], activeId: 'p1' } });
  await page.click('[data-tab=progress]');
  const ritmo = () => page.locator('.stat', { hasText: 'ritmo real' }).locator('.v').textContent();
  assert.equal(await ritmo(), '—', 'la primera semana tiene 2 pesajes');
  assert.match(await page.textContent('#promedios-semanales'), /hacen falta 3 pesajes por semana, 2 semanas/);
  // Con un pesaje más en la primera semana ya hay dos promedios.
  await page.click('#log-form summary'); await page.fill('#log-form [name=weightKg]', '99.6'); await page.fill('#log-form [name=date]', fecha(4)); await page.click('#log-form [type=submit]');
  await page.waitForFunction(() => /Promedios semanales/.test(document.querySelector('#promedios-semanales').textContent));
  assert.match(await ritmo(), /^-0,[67]\d kg\/sem$/);
  assert.match(await page.textContent('#promedios-semanales'), /99,\d → 9\d,\d kg/);
  assert.deepEqual(errores, [], errores.join('\n'));
  await cerrar();
  console.log('e2e ritmo de peso sobre la app real: OK');
})().catch(e => { console.error(e); process.exit(1); });
