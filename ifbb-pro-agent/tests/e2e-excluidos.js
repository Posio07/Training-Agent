/* DEC-046 (B-072), sobre la app real: un plan guardado anterior a la exclusión por lesión pregunta si regenerar; con "Ahora no", la sesión
 * cambia solo ese ejercicio; y al declarar una lesión desde el perfil, la app avisa qué cambió. */
const assert = require('node:assert/strict');
const C = require('./e2e-comun.js');
const PLAN = require('../js/core-v2/plan.js');

(async () => {
  const salud = { screening: {}, diabetes: { type: 'none' }, injuries: [{ zone: 'shoulder', clearanceDate: '2026-10-01' }] };
  const viejo = C.perfil('viejo', { tiempoDisponibleMin: 75, health: salud });
  viejo.planGuardado = Object.assign(PLAN.crearPlan(viejo.data, { id: 'v' }), { plan: PLAN.crearPlan(Object.assign({}, viejo.data, { health: undefined }), { id: 'x' }).plan, versionMotor: 'core-v2.7' });
  const app = await C.abrir({ seed: { profiles: [viejo] } });
  const { page } = app;
  const irEntreno = async () => { await page.click('[data-tab=plan]'); await page.click('[data-pt=training]'); };
  const guardado = async () => (await C.leer(page)).profiles[0].planGuardado;
  const dia = viejo.planGuardado.plan.sesiones.findIndex(s => s.ejercicios.some(e => e.varianteId === 'chest.bench_press_barbell'));
  const empezar = async () => {
    await page.locator(`[data-toggle-day="${dia}"][aria-expanded="false"]`).click().catch(() => {});
    await page.locator(`[data-start-session="${dia}"]`).click();
  };

  await irEntreno();
  await page.getByText('¿Quieres regenerar tu plan?').waitFor();
  const antes = JSON.stringify((await guardado()).plan);
  await page.getByRole('button', { name: 'Ahora no' }).click();
  assert.equal(await page.locator('[data-ahora-no]').count(), 0);
  await empezar();
  assert.equal(await page.locator('.sm-exname').innerText(), 'Press inclinado con mancuernas');
  assert.match(await page.locator('#session-mode-root').innerText(), /Cambiamos "Press banca con barra"/);
  assert.equal(await page.locator('#session-mode-root .sm-set').count(), 4);
  assert.equal(JSON.stringify((await guardado()).plan), antes, 'el plan guardado no se toca');
  console.log('ok: Ahora no → la sesión cambia solo el ejercicio excluido');

  // Declarar una lesión nueva desde el perfil: se regenera y avisa qué cambió.
  await page.locator('#sm-close').click();
  await page.getByRole('button', { name: 'Salir', exact: true }).click();
  await page.reload({ waitUntil: 'networkidle' });
  await page.locator('#resume-no').click();
  await page.locator('#modal-confirm').click();
  await page.click('[data-tab=profiles]');
  await page.click('#btn-edit');
  await page.waitForSelector('#form');
  const zona = page.locator('.injury-zone', { has: page.locator('.injury-toggle[value="lower_back"]') });
  await zona.locator('.injury-toggle').evaluate(el => { el.closest('details') && (el.closest('details').open = true); });
  await zona.locator('.injury-toggle').check();
  await page.locator('form button[type="submit"]').click();
  assert.ok((await guardado()).cambioPorLesion, 'quedó el aviso');
  // La lesión nueva pide autorización antes de mostrar el plan (DEC-009).
  await page.click('[data-tab=plan]');
  await page.locator('[data-injury-clearance="lower_back"]').click();
  await irEntreno();
  await page.getByText(/Tu plan cambió por tu lesión de/).waitFor();
  await page.getByRole('button', { name: 'Entendido' }).click();
  assert.equal((await guardado()).cambioPorLesion, undefined);
  console.log('ok: al declarar una lesión la app avisa qué cambió');

  assert.deepEqual(app.errores, []);
  await app.cerrar();
})().catch(e => { console.error(e); process.exit(1); });
