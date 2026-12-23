/* Recorrido en Chromium móvil de lo que pasa al anotar dolor y al corregir en plena sesión (DEC-058), sobre la app real.
 * Uso: NODE_PATH=$(npm root -g) node ifbb-pro-agent/tests/e2e-dolor.js */
const assert = require('node:assert/strict');
const C = require('./e2e-comun.js');
const PLAN = require('../js/core-v2/plan.js');
const SESION = require('../js/core-v2/pantallas/sesion.js');

(async () => {
  // Dos sesiones cumplidas del día de sentadilla: hoy toca subir.
  const p = C.perfil('p1', { daysPerWeek: 4, tiempoDisponibleMin: 90 });
  p.planGuardado = PLAN.crearPlan(p.data, { id: 'a', ahora: '2026-10-01' });
  const dia = p.planGuardado.plan.sesiones.findIndex(s => s.ejercicios[0].varianteId === 'quads.squat_back'), dn = p.planGuardado.plan.sesiones[dia].nombre, hace = d => new Date(Date.now() - d * 864e5).toISOString().slice(0, 10);
  const ejercicios = SESION.prepararSesion(p, dia, { hoy: hace(0) }).ejercicios;
  [14, 10].forEach((d, n) => ejercicios.forEach((e, i) => e.sets.forEach((s, k) => p.workouts.push({ setKey: `${n}:${i}:${k}`, sessionId: 's' + n, date: hace(d), dayIndex: dia, dayName: dn, exercise: e.name, exerciseId: e.exerciseId, muscle: e.muscle, setType: s.setType, setNumber: s.setNumber, weight: s.setType === 'top' ? 100 : 80, reps: Number(s.repsLabel.split('-')[1]), pain: null, short: false, savedAt: n * 1000 + k }))));
  const { page, errores, cerrar } = await C.abrir({ seed: { profiles: [p] }, reloj: true });
  const guardado = async () => (await C.leer(page)).profiles[0], sesion = () => C.leerSesion(page);
  const vencer = async () => { await page.evaluate(() => { window.__off += 6e5; }); await page.waitForFunction(() => !document.querySelector('#sm-timer')); };
  await page.click(`[data-toggle-day="${dia}"]`); await page.click(`[data-start-session="${dia}"]`);
  assert.equal(await page.inputValue('[data-sm-weight="0"]'), '102,5'); assert.match(await page.textContent('.franja'), /Sube a 102,5 kg/);

  // 1. Dolor de 4 antes de la serie: nada propone subir y el peso escrito por la app baja al de la última vez, aunque ya haya tocado las repeticiones.
  await page.click('[data-sm-paso="reps,-1"]'); const reps = await page.inputValue('[data-sm-reps="0"]');
  await C.anotarDolor(page, 'lumbar', 4);
  assert.equal(await page.inputValue('[data-sm-weight="0"]'), '100'); assert.equal(await page.inputValue('[data-sm-reps="0"]'), reps, 'lo que tocó no se pierde');
  await page.click('#sm-mas'); assert.doesNotMatch(await page.textContent('.hoja'), /Sube a/); await page.click('[data-sm-cerrar-hoja]');
  // 1b. Con un dolor bajo también se puede deshacer.
  await page.click('#sm-duele'); assert.match(await page.textContent('.hoja'), /Se anota en Sentadilla trasera, top set/); await page.click('[data-sm-quitar-dolor]');
  assert.equal(await page.inputValue('[data-sm-weight="0"]'), '102,5'); assert.equal((await sesion()).huboDolor, false);

  // 2. Anotado en el descanso, el dolor es de la serie recién hecha: llega a su fila y la zona vale desde ya (los demás ejercicios que la cargan quedan sin top set).
  await page.click('[data-sm-done="0"]'); await page.click('#sm-duele'); await page.click('[data-sm-zona="lumbar"]'); await page.click('[data-sm-dolor="8"]');
  let g = await guardado(), s = await sesion();
  assert.equal(g.workouts.find(w => w.sessionId === s.sessionId).pain, 8); assert.equal(g.painFlags.lumbar.marcada, true);
  assert.ok(s.exercises[0].restriccion, 'la zona marcada vale desde ese momento');
  // 2b. «Me equivoqué» con el descanso ya vencido: la hoja sigue abierta y se deshace en la misma serie.
  await vencer(); await page.click('[data-sm-quitar-dolor]');
  g = await guardado(); s = await sesion();
  assert.equal(g.workouts.find(w => w.sessionId === s.sessionId).pain, null); assert.ok(!(g.painFlags.lumbar || {}).marcada); assert.equal(s.exercises[0].restriccion, null); assert.equal(s.values[0][0].pain, '');

  // 3. Si el descanso vence mientras corrige una serie, lo que escribió sigue ahí.
  await page.click('[data-sm-done="1"]'); await page.click('.escena [data-sm-corregir]');
  await page.fill('.set-editor [name=weight]', '62.5'); await vencer(); await page.waitForTimeout(400);
  assert.equal(await page.inputValue('.set-editor [name=weight]'), '62.5'); await page.click('.set-editor [type=submit]');
  await page.waitForSelector('.hoja', { state: 'detached' }); assert.equal((await sesion()).values[0][1].weight, 62.5);

  // 3b. Después de corregir una serie ya no se ofrece deshacer el dolor: volvería atrás la corrección.
  await C.anotarDolor(page, 'lumbar', 3); await page.click('#sm-mas'); await page.click('[data-sm-cerrar-hoja]');
  await page.click('[data-sm-edit="1"]'); await page.fill('.set-editor [name=weight]', '61'); await page.click('.set-editor [type=submit]'); await page.waitForSelector('.hoja', { state: 'detached' });
  await page.click('#sm-duele'); assert.equal(await page.locator('[data-sm-quitar-dolor]').count(), 0); await page.click('[data-sm-cerrar-hoja]');
  // 3c. Con la hoja del dolor abierta, el descanso vence: se anota en la serie que la hoja dice.
  await page.click('[data-sm-done="2"]'); await page.click('#sm-duele'); assert.match(await page.textContent('.hoja'), /back-off 2/); await vencer();
  await page.click('[data-sm-zona="rodilla"]'); assert.match(await page.textContent('.hoja'), /back-off 2/); await page.click('[data-sm-dolor="2"]');
  s = await sesion(); assert.equal(s.values[0][2].pain, 2); assert.equal((await guardado()).workouts.find(w => w.setKey === s.sessionId + ':0:2').pain, 2);

  // 4. Una subida corregida a la baja no se cuenta al cerrar, y «Parar por hoy» avisa antes de terminar (DEC-042).
  await page.click('[data-sm-edit="0"]'); await page.fill('.set-editor [name=weight]', '90'); await page.click('.set-editor [type=submit]'); await page.waitForSelector('.hoja', { state: 'detached' });
  await C.salir(page, 'sm-finish');
  assert.equal(await page.getAttribute('.sm-fin', 'data-cierre'), 'dolor');
  await page.click('#sm-back-to-plan'); await page.click(`[data-toggle-day="${dia}"]`); await page.click(`[data-start-session="${dia}"]`);
  await page.fill('[data-sm-weight="0"]', '110'); await page.click('[data-sm-done="0"]'); assert.ok((await sesion()).subidas[0], 'subió de peso');
  await page.click('[data-sm-edit="0"]'); await page.fill('.set-editor [name=weight]', '80'); await page.click('.set-editor [type=submit]'); await page.waitForSelector('.hoja', { state: 'detached' });
  await C.salir(page, 'sm-finish');
  assert.equal(await page.getAttribute('.sm-fin', 'data-cierre'), 'campamento'); assert.doesNotMatch(await page.textContent('.sm-fin'), /Hoy subiste de peso/, 'la subida se corrigió');
  await page.click('#sm-back-to-plan'); await page.click(`[data-toggle-day="${dia}"]`); await page.click(`[data-start-session="${dia}"]`); await page.click('[data-sm-done="0"]');
  await page.click('#sm-duele'); await page.click('[data-sm-zona="rodilla"]'); await page.click('[data-sm-dolor="7"]'); await page.click('[data-sm-parar]');
  assert.equal(await page.locator('.sm-fin').count(), 0); assert.match(await page.textContent('.hoja'), /no se puede reabrir/); await page.click('#sm-finish');
  assert.equal(await page.getAttribute('.sm-fin', 'data-cierre'), 'dolor'); assert.doesNotMatch(await page.textContent('.sm-fin'), /Hoy subiste de peso|Quedó pendiente|¡Cima!/);
  assert.deepEqual(errores, [], errores.join('\n'));
  await cerrar(); console.log('e2e dolor y correcciones en la sesión: OK');
})().catch(e => { console.error(e); process.exit(1); });
