/* Recorrido en Chromium móvil del seguimiento del dolor entre sesiones (DEC-073) sobre la app real: preguntar al día siguiente, marcar, «Ahora no» y quitar la marca.
 * Uso: NODE_PATH=/opt/node22/lib/node_modules node ifbb-pro-agent/tests/e2e-dolor-diario.js */
const assert = require('node:assert/strict');
const C = require('./e2e-comun.js');
const PLAN = require('../js/core-v2/plan.js');

(async () => {
  const foto = async n => { if (process.env.FOTOS) await page.screenshot({ path: `${process.env.FOTOS}/${n}.png` }); };
  const p = C.perfil('p1', { daysPerWeek: 4, tiempoDisponibleMin: 90 }); p.planGuardado = PLAN.crearPlan(p.data, { id: 'a', ahora: '2026-12-01' });
  const dia = p.planGuardado.plan.sesiones.findIndex(s => s.ejercicios[0].varianteId === 'quads.squat_back');
  const { page, errores, cerrar, base } = await C.abrir({ seed: { profiles: [p] }, abrir: false });
  const lumbar = async () => ((await C.leer(page)).profiles[0].painFlags || {}).lumbar, pregunta = page.locator('[data-dolor-pregunta="lumbar"]'), marcada = page.locator('[data-dolor-marcada="lumbar"]');
  const el = async f => { await page.clock.setFixedTime(new Date(f + 'T08:00:00')); await page.goto(base, { waitUntil: 'networkidle' }); await page.click('[data-tab=plan]'); await page.waitForSelector('#entreno'); };
  const entrenar = async dolor => {
    if (await page.locator(`#day-body-${dia}`).isHidden()) await page.click(`[data-toggle-day="${dia}"]`);
    await page.click(`[data-start-session="${dia}"]`); await page.fill('[data-sm-weight="0"]', '60'); await page.fill('[data-sm-reps="0"]', '8'); await page.click('[data-sm-done="0"]');
    if (dolor != null) await C.anotarDolor(page, 'lumbar', dolor);
    await C.salir(page, 'sm-finish'); await page.click('#sm-back-to-plan'); await page.waitForSelector('#entreno');
  };
  await page.clock.install({ time: new Date('2026-12-07T08:00:00') });

  // Dolor de 4: el mismo día no se pregunta; al siguiente sí. «Ahora no» calla por hoy y no cambia nada.
  await el('2026-12-07'); await entrenar(4); assert.equal(await pregunta.count(), 0); assert.equal((await lumbar()).marcada, false);
  await el('2026-12-08'); assert.match(await pregunta.textContent(), /Ayer anotaste dolor de 4 en la espalda baja/); await foto('pregunta');
  await pregunta.locator('[data-cedio=""]').click(); assert.equal(await pregunta.count(), 0); assert.equal((await lumbar()).lecturas[0].cedio, null);
  await el('2026-12-09'); assert.match(await pregunta.textContent(), /A la mañana siguiente estaba como antes/);

  // No cedió: la zona queda marcada, con el porqué, y la sentadilla abre sin top set.
  await pregunta.locator('[data-cedio=no]').click(); assert.equal((await lumbar()).motivo, 'manana'); assert.ok(await marcada.getByText(/urgencias/).isVisible(), 'lo urgente se ve sin abrir nada'); await marcada.locator('summary').click();
  assert.match(await marcada.textContent(), /A la mañana siguiente no había vuelto/); assert.match(await marcada.textContent(), /urgencias/); await foto('marcada');
  await page.reload({ waitUntil: 'networkidle' }); await page.click('[data-tab=plan]'); assert.equal(await marcada.count(), 1, 'sigue al recargar'); assert.equal(await pregunta.count(), 0);
  // Un día sin series, con 0 anotado: no quita la marca ni se pregunta (la zona no trabajó).
  await page.locator('[data-toggle-day="0"]').click(); await page.click('[data-start-session="0"]'); await C.anotarDolor(page, 'lumbar', 0); await C.salir(page, 'sm-descartar'); await page.waitForTimeout(100);
  await el('2026-12-10'); assert.equal(await pregunta.count(), 0); assert.equal((await lumbar()).marcada, true);
  // Otra sesión, sin anotar dolor: se pregunta igual, y si amaneció bien se quita la marca.
  await entrenar(null); assert.ok((await C.leer(page)).profiles[0].workouts.slice(-1)[0].setType !== 'top', 'sin top set'); assert.equal((await lumbar()).marcada, true);
  await el('2026-12-11'); assert.match(await pregunta.textContent(), /no anotaste dolor/); await pregunta.locator('[data-cedio=si]').click();
  assert.equal((await lumbar()).marcada, false); assert.equal(await marcada.count(), 0);

  // Una semana después duele más que la anterior, sin pasar de 5: se marca en el momento y dice por qué.
  await el('2026-12-14'); if (await page.locator(`#day-body-${dia}`).isHidden()) await page.click(`[data-toggle-day="${dia}"]`);
  await page.click(`[data-start-session="${dia}"]`); await page.click('#sm-duele'); await page.click('[data-sm-zona="lumbar"]'); await page.click('[data-sm-dolor="5"]');
  assert.match(await page.textContent('.hoja'), /más que la semana anterior/); assert.match(await page.textContent('.hoja'), /urgencias/); assert.equal((await lumbar()).motivo, 'semana'); await foto('semana');
  // «Me equivoqué» la deja como estaba.
  await page.click('[data-sm-quitar-dolor]'); assert.equal((await lumbar()).marcada, false);
  // Pausada con dolor de 3: al día siguiente no se pregunta por una sesión sin terminar; al terminarla, sí.
  await C.anotarDolor(page, 'lumbar', 3); await C.salir(page, 'sm-pausa'); await page.clock.setFixedTime(new Date('2026-12-15T08:00:00')); await page.goto(base, { waitUntil: 'networkidle' }); await page.waitForSelector('#resume-yes');
  assert.equal((await lumbar()).lecturas.slice(-1)[0].maximo, 3); assert.equal(await pregunta.count(), 0); await page.click('#resume-yes'); await page.fill('[data-sm-weight="0"]', '60'); await page.fill('[data-sm-reps="0"]', '8'); await page.click('[data-sm-done="0"]'); await C.salir(page, 'sm-finish'); await page.click('#sm-back-to-plan');
  await page.reload({ waitUntil: 'networkidle' }); await page.click('[data-tab=plan]'); assert.equal(await pregunta.count(), 1);
  assert.deepEqual(errores, []); await cerrar(); console.log('OK: seguimiento del dolor entre sesiones');
})().catch(e => { console.error(e); process.exit(1); });
