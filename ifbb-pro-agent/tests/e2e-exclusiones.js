/* DEC-070, sobre la app real: excluir la prensa desde el perfil pregunta antes de regenerar; con "Ahora no" la sesión la omite; al regenerar no
 * vuelve; y una exclusión que deja un músculo bajo su mínimo no se guarda y dice por qué. */
const assert = require('node:assert/strict');
const C = require('./e2e-comun.js');
const PLAN = require('../js/core-v2/plan.js');

(async () => {
  const PRENSA = 'quads.leg_press';
  const per = C.perfil('yo', { daysPerWeek: 5, division: 'physique_m', laggingMuscles: ['quads', 'hamstrings', 'glutes'], tiempoDisponibleMin: 75 });
  per.planGuardado = PLAN.crearPlan(per.data, { id: 'v' });
  const dia = per.planGuardado.plan.sesiones.findIndex(s => s.ejercicios.some(e => e.varianteId === PRENSA));
  assert.ok(dia >= 0, 'el plan de partida trae la prensa');
  const app = await C.abrir({ seed: { profiles: [per] } });
  const { page } = app;
  const guardado = async () => (await C.leer(page)).profiles[0];
  const marcar = async (id, valor) => {
    await page.click('[data-tab=profiles]'); await page.click('#btn-edit'); await page.waitForSelector('#form');
    await page.locator('#excluidos').evaluate(el => { el.open = true; });
    for (const x of [].concat(id)) await page.locator(`input[name="excluidos"][value="${x}"]`).setChecked(valor);
    if (process.env.FOTOS) await page.locator('#excluidos').screenshot({ path: `${process.env.FOTOS}/excluidos.png` });
    await page.locator('form button[type="submit"]').click();
  };

  await marcar(PRENSA, true);
  assert.deepEqual((await guardado()).data.excluidos, [PRENSA]);
  assert.equal((await guardado()).planGuardado.id, 'v', 'no se regenera solo');
  await page.click('[data-tab=plan]');
  await page.getByText('Tu plan tiene ejercicios que excluiste: Prensa de piernas.').waitFor();
  if (process.env.FOTOS) await page.screenshot({ path: `${process.env.FOTOS}/pregunta.png`, fullPage: true });
  await page.getByRole('button', { name: 'Ahora no' }).click();
  await page.reload({ waitUntil: 'networkidle' }); await page.click('[data-tab=plan]');
  assert.equal(await page.locator('[data-ahora-no]').count(), 0, '"Ahora no" queda guardado');
  await page.locator(`[data-toggle-day="${dia}"][aria-expanded="false"]`).click().catch(() => {});
  await page.locator(`[data-start-session="${dia}"]`).click();
  assert.ok(!(await C.leerSesion(page)).exercises.some(e => e.exerciseId === PRENSA), 'la sesión la omite');
  console.log('ok: excluir pregunta; con "Ahora no" la sesión omite el ejercicio');
  await page.locator('#sm-close').click(); await page.locator('#sm-pausa').click();
  await page.reload({ waitUntil: 'networkidle' }); await page.locator('#resume-no').click(); await page.locator('#modal-confirm').click();

  await page.click('[data-tab=plan]');
  await page.locator('[data-regenerar]').evaluate(b => b.click());
  const p = await guardado();
  assert.notEqual(p.planGuardado.id, 'v');
  assert.ok(!p.planGuardado.plan.sesiones.some(s => s.ejercicios.some(e => e.varianteId === PRENSA)));
  console.log('ok: al regenerar no vuelve');

  await marcar(['quads.squat_back', 'quads.squat_hack', 'quads.leg_extension'], true);
  await page.locator('#form-errors').getByText(/Cuádriceps queda con .* su mínimo es 10/).waitFor();
  assert.deepEqual((await guardado()).data.excluidos, [PRENSA], 'no se guardó');
  if (process.env.FOTOS) await page.locator('#form-errors').screenshot({ path: `${process.env.FOTOS}/error.png` });
  console.log('ok: bajo el mínimo no se guarda y dice por qué');

  assert.deepEqual(app.errores, []);
  await app.cerrar();
})().catch(e => { console.error(e); process.exit(1); });
