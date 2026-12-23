/* Recorrido en Chromium móvil del aviso de descarga (DEC-057) sobre la app real: avisa, se puede posponer o empezar, y no cambia el plan.
 * Uso: NODE_PATH=/opt/node22/lib/node_modules node ifbb-pro-agent/tests/e2e-descarga.js */
const assert = require('node:assert/strict');
const { abrir, perfil, leer } = require('./e2e-comun.js');

(async () => {
  const hoy = new Date(), fecha = atras => { const d = new Date(hoy.getTime() - atras * 86400000); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
  const p = perfil('p1', { name: 'Prueba' });
  for (let a = 42; a >= 0; a -= 3) p.workouts.push({ setKey: `s${a}:0:0`, sessionId: `s${a}`, date: fecha(a), dayName: 'Día 1', exercise: 'Remo en máquina', exerciseId: 'back.row_machine', setType: 'normal', setNumber: 1, weight: 50, reps: 10, pain: null, savedAt: 1000 - a });
  const { page, errores, cerrar } = await abrir({ seed: { profiles: [p], activeId: 'p1' } });
  const entreno = async () => { await page.click('[data-tab=plan]'); await page.click('[data-pt=training]'); await page.waitForSelector('#entreno'); };
  await entreno();
  const plan = async () => JSON.stringify((await leer(page)).profiles[0].planGuardado), antes = await plan();
  assert.match(await page.textContent('#aviso-descarga'), /Te toca una descarga.*6 semanas/s);
  await page.click('[data-descarga="empezar"]');
  assert.match(await page.textContent('#aviso-descarga'), /Semana de descarga hasta el/);
  await page.reload({ waitUntil: 'networkidle' }); await entreno();
  assert.match(await page.textContent('#aviso-descarga'), /Semana de descarga/, 'sobrevive a recargar');
  await page.click('[data-descarga="deshacer"]'); assert.match(await page.textContent('#aviso-descarga'), /Te toca/);
  await page.click('[data-descarga="ahora-no"]'); assert.equal(await page.locator('#aviso-descarga').count(), 0);
  assert.equal(await plan(), antes, 'el plan guardado no cambia');
  assert.deepEqual(errores, [], errores.join('\n'));
  await cerrar();
  console.log('e2e aviso de descarga sobre la app real: OK');
})().catch(e => { console.error(e); process.exit(1); });
