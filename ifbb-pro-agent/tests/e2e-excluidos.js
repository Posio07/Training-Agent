/* DEC-046 (B-072), sobre la app real: un plan guardado anterior a la exclusión por lesión pregunta si regenerar; con "Ahora no", la sesión
 * cambia solo ese ejercicio; y al declarar una lesión desde el perfil, la app avisa qué cambió. */
const assert = require('node:assert/strict');
const C = require('./e2e-comun.js');
const PLAN = require('../js/core-v2/plan.js');

// Una sesión empezada antes de la regla (espalda baja): al reanudarla se omite la sentadilla, y cambiar de variante después no corre los lugares.
async function reanudar() {
  const per = C.perfil('viejo', { tiempoDisponibleMin: 75 });
  per.planGuardado = PLAN.crearPlan(per.data, { id: 'v' });
  const app = await C.abrir({ seed: { profiles: [per] } });
  const { page } = app;
  const dia = per.planGuardado.plan.sesiones.findIndex(s => s.ejercicios.some(e => e.varianteId === 'quads.squat_back'));
  await page.click('[data-tab=plan]'); await page.locator(`[data-toggle-day="${dia}"][aria-expanded="false"]`).click().catch(() => {});
  await page.locator(`[data-start-session="${dia}"]`).click();
  const nombres = (await C.leerSesion(page)).exercises.map(e => e.name);
  // La app "se actualiza": el perfil ya tiene la lesión y el plan es el de antes.
  await page.evaluate(k => {
    const s = JSON.parse(localStorage.getItem(k)), p = s.profiles[0];
    p.data.health = { screening: {}, diabetes: { type: 'none' }, injuries: [{ zone: 'lower_back', clearanceDate: '2026-10-01' }] };
    p.planGuardado.firma.lesiones = ['lower_back'];
    localStorage.setItem(k, JSON.stringify(s));
  }, C.CLAVE);
  await page.reload({ waitUntil: 'networkidle' });
  await page.locator('#resume-yes').click();
  let s = await C.leerSesion(page);
  const omitido = s.exercises.findIndex(e => !e.sets.length);
  assert.ok(omitido >= 0, 'la sentadilla queda sin series');
  assert.equal(s.exercises.length, nombres.length);
  let cambiado = -1;
  for (let i = 0; i < s.exercises.length; i++) {
    if (s.exercises[i].sets.length) await page.click('#sm-mas');
    const botones = page.locator('.hoja [data-sm-variante][aria-pressed="false"]');
    if (i > omitido && cambiado < 0 && await botones.count()) {
      await botones.first().click();
      if (await page.locator('#modal-confirm').count()) await page.click('#modal-confirm');
      cambiado = i;
    }
    if (await page.locator('[data-sm-cerrar-hoja]').count()) await page.click('[data-sm-cerrar-hoja]');
    if (i < s.exercises.length - 1) await C.irAEjercicio(page, i + 1);
  }
  assert.ok(cambiado > omitido, 'hay un ejercicio posterior con variantes');
  const despues = await C.leerSesion(page);
  despues.exercises.forEach((e, i) => { if (i !== cambiado) assert.equal(e.name, s.exercises[i].name); });
  assert.equal(despues.exercises[cambiado].pattern, s.exercises[cambiado].pattern);
  assert.notEqual(despues.exercises[cambiado].name, s.exercises[cambiado].name);
  assert.deepEqual(app.errores, []);
  console.log('ok: al reanudar se omite el ejercicio y cambiar de variante no corre los lugares');
  await app.cerrar();
}

(async () => {
  const salud = { screening: {}, diabetes: { type: 'none' }, injuries: [{ zone: 'shoulder', clearanceDate: '2026-10-01' }] };
  const viejo = C.perfil('viejo', { tiempoDisponibleMin: 75, health: salud });
  viejo.planGuardado = Object.assign(PLAN.crearPlan(viejo.data, { id: 'v' }), { plan: PLAN.crearPlan(Object.assign({}, viejo.data, { health: undefined }), { id: 'x' }).plan, versionMotor: 'core-v2.7' });
  const app = await C.abrir({ seed: { profiles: [viejo] } });
  const { page } = app;
  const irEntreno = async () => { await page.click('[data-tab=plan]'); };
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
  await page.reload({ waitUntil: 'networkidle' });
  await irEntreno();
  assert.equal(await page.locator('[data-ahora-no]').count(), 0, '"Ahora no" queda guardado');
  await empezar();
  assert.equal(await page.locator('.sm-exname').innerText(), 'Press inclinado con mancuernas');
  assert.match(await page.locator('#session-mode-root').innerText(), /Cambiamos "Press banca con barra"/);
  const series = viejo.planGuardado.plan.sesiones[dia].ejercicios.find(e => e.varianteId === 'chest.bench_press_barbell').series;
  assert.equal(await page.locator('#session-mode-root .sm-set').count(), series, 'el sustituto conserva las series del plan');
  assert.equal(JSON.stringify((await guardado()).plan), antes, 'el plan guardado no se toca');
  assert.match(await page.locator('#session-mode-root .sm-tecnica').innerText(), /No bajes los codos por detrás del cuerpo/, 'el sustituto trae su indicación (DEC-047)');
  console.log('ok: Ahora no → la sesión cambia solo el ejercicio excluido');

  // Declarar una lesión nueva desde el perfil: se regenera y avisa qué cambió.
  await page.locator('#sm-close').click();
  await page.locator('#sm-pausa').click();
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
  await reanudar();
})().catch(e => { console.error(e); process.exit(1); });
