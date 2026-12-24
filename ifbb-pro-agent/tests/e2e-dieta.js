/* Recorrido en Chromium móvil de la dieta que se ajusta (DEC-056) sobre la app real: propone, no cambia nada sola, y cambia al confirmar.
 * Uso: NODE_PATH=/opt/node22/lib/node_modules node ifbb-pro-agent/tests/e2e-dieta.js */
const assert = require('node:assert/strict');
const { abrir, perfil, leer } = require('./e2e-comun.js');

(async () => {
  const hoy = new Date(), fecha = atras => { const d = new Date(hoy.getTime() - atras * 86400000); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
  const p = perfil('p1', { name: 'Prueba', bodyFatPct: 22, targetBf: 14, activity: 'high' });
  p.createdAt = fecha(60); p.log = Array.from({ length: 28 }, (_, i) => ({ date: fecha(i), weightKg: 85, waistCm: 90 }));
  p.cumplimiento = Object.fromEntries(p.log.map(x => [x.date, 'si'])); // DEC-062: para bajar hacen falta 4 semanas, la dieta cumplida y la cintura
  const { page, errores, cerrar } = await abrir({ seed: { profiles: [p], activeId: 'p1' } });
  const dieta = async () => { await page.click('[data-tab=diet]'); await page.waitForSelector('#ajuste-dieta'); };
  const kcal = async () => Number((await page.locator('#kcal-dia').textContent()).replace(/\D/g, ''));
  await dieta();
  const antes = await kcal();
  assert.match(await page.textContent('#ajuste-dieta'), /Propuesta: bajar de/);
  assert.equal((await leer(page)).profiles[0].ajusteDieta, null, 'mostrar la propuesta no guarda nada');

  // Cancelar la confirmación no cambia nada.
  await page.click('#ajuste-aplicar'); assert.match(await page.textContent('.modal-card'), new RegExp('desde hoy. ¿Aplicar')); await page.click('#modal-cancel');
  assert.equal(await kcal(), antes);
  // Confirmar baja 100 kcal, se ve en la dieta y en el resumen, y sobrevive a recargar.
  await page.click('#ajuste-aplicar'); await page.click('#modal-confirm'); await page.waitForSelector('#ajuste-quitar');
  assert.equal(await kcal(), antes - 100);
  assert.match(await page.textContent('#ajuste-dieta'), /necesito 2 semanas de pesajes con la dieta actual/);
  await page.reload({ waitUntil: 'networkidle' }); await dieta(); assert.equal(await kcal(), antes - 100);
  // Quitarlo vuelve a lo calculado.
  await page.click('#ajuste-quitar'); await page.click('#modal-confirm'); await page.waitForSelector('#ajuste-quitar', { state: 'detached' });
  assert.equal(await kcal(), antes);
  assert.deepEqual(errores, [], errores.join('\n'));
  await cerrar();
  console.log('e2e dieta que se ajusta sobre la app real: OK');
})().catch(e => { console.error(e); process.exit(1); });
