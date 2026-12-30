/* Uso en el teléfono (DEC-041), sobre la app real: la fecha es la del teléfono, registrar una serie no mueve la pantalla y borrar una medición pide confirmación.
 * DEC-042: terminar y guardar sin peso se confirman y se puede volver a la sesión en curso. */
const assert = require('assert');
const { chromium, devices } = require('playwright');
const C = require('./e2e-comun.js');

(async () => {
  const { base, cerrar } = await C.servir();
  const browser = await chromium.launch();
  const ctx = await browser.newContext(Object.assign({}, devices['Pixel 7'], { timezoneId: 'America/Bogota' }));
  const page = await ctx.newPage();
  await C.saltarTutoriales(page);
  const errores = [];
  page.on('pageerror', e => errores.push(e.message));
  // 9 de la noche del 22 en Bogotá: en UTC ya es el 23.
  await page.clock.setFixedTime(new Date('2026-12-23T02:00:00Z'));
  await page.addInitScript(([k, s]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, s); }, [C.CLAVE, JSON.stringify(C.estado({ profiles: [C.perfil('p1', {}), C.perfil('p2', {})] }))]);
  await page.goto(base, { waitUntil: 'networkidle' });

  await page.locator('[data-start-session]:visible').first().click();
  const registrar = async i => {
    await page.fill(`[data-sm-weight="${i}"]`, '60');
    await page.fill(`[data-sm-reps="${i}"]`, '8');
    await page.click(`[data-sm-done="${i}"]`);
    await page.click('#sm-timer-skip');
  };
  // DEC-042: en un ejercicio de barra, un peso vacío se pregunta antes de guardar.
  const series = async () => (await C.leer(page)).profiles[0].workouts.length;
  await page.fill('[data-sm-reps="0"]', '8');
  await page.click('[data-sm-done="0"]');
  await page.click('#modal-cancel');
  assert.strictEqual(await series(), 0, 'sin confirmar no se guarda la serie sin peso');
  await registrar(0);
  await registrar(1);
  // DEC-041 y DEC-058: la serie que toca, sus mandos y el botón están a la vista sin desplazar.
  assert.ok(await page.evaluate(() => { const b = document.querySelector('.session-mode-body'); return b.scrollHeight <= b.clientHeight + 1; }), 'la sesión entra en la pantalla');
  await page.click('[data-sm-edit="0"]');
  await page.fill('[data-set-editor] [name=reps]', '9');
  await page.click('[data-set-editor] [type=submit]');
  assert.strictEqual((await C.leer(page)).profiles[0].workouts[0].reps, 9);
  await page.click('[data-sm-edit="1"]');
  await page.click('[data-editor-delete]');
  await page.click('#modal-confirm');
  await page.waitForSelector('[data-sm-done="1"]'); // la serie borrada vuelve a ser la que toca
  assert.strictEqual((await C.leer(page)).profiles[0].workouts[0].date, '2026-12-22', 'la serie lleva la fecha del teléfono');

  // DEC-042: salir deja a la vista cómo volver; terminar con series pendientes se confirma.
  await C.salir(page, 'sm-pausa');
  await page.click('#btn-reanudar');
  assert.strictEqual(await page.locator('.session-mode').count(), 1, 'el botón reanuda la sesión');
  await page.click('#sm-close');
  assert.match(await page.textContent('.hoja'), /faltan \d+ series.*no se puede reabrir/s);
  await page.click('[data-sm-cerrar-hoja]');
  assert.strictEqual(await page.locator('#sm-back-to-plan').count(), 0, 'cerrar la hoja no termina la sesión');
  await C.salir(page, 'sm-finish');
  await page.click('#sm-back-to-plan');
  await page.waitForSelector('#entreno');
  await page.waitForSelector('#btn-reanudar', { state: 'detached', timeout: 5000 }); // sin sesión en curso no hay botón
  await page.click('[data-tab=progress]');
  assert.strictEqual(await page.inputValue('#log-form [name=date]'), '2026-12-22');
  await page.fill('#log-form [name=weightKg]', '84');
  await page.click('#log-form button[type=submit]');
  const mediciones = async () => (await C.leer(page)).profiles[0].log.length;
  const total = await mediciones();
  await page.click('#d-medidas > summary');
  await page.locator('[data-del]').first().click();
  await page.click('#modal-cancel');
  assert.strictEqual(await mediciones(), total, 'cancelar no borra');
  await page.locator('[data-del]').first().click();
  await page.click('#modal-confirm');
  assert.strictEqual(await mediciones(), total - 1, 'confirmar borra una');

  // DEC-042: el botón es solo del perfil dueño de la sesión; descartar lo quita.
  const empezar = async () => {
    await page.click('[data-tab=plan]');
    await page.locator('.session-body:not([inert]) [data-start-session]').click();
  };
  const salir = async () => { await C.salir(page, 'sm-pausa'); await page.waitForSelector('#btn-reanudar'); };
  const abrirPerfil = async id => { await page.click('[data-tab=profiles]'); await page.click(`.profile-item[data-id="${id}"] [data-act=open]`); await page.waitForSelector('#entreno'); };
  await empezar();
  await salir();
  await abrirPerfil('p2');
  assert.strictEqual(await page.locator('#btn-reanudar').count(), 0, 'la sesión de otro perfil no se ofrece acá');
  await abrirPerfil('p1');
  await page.waitForSelector('#btn-reanudar');
  await page.locator('.session-body:not([inert]) [data-start-session]').click(); // con una en curso, ofrece reanudar o descartar
  await page.click('#resume-no');
  await page.click('#modal-confirm');
  await page.waitForSelector('#btn-reanudar', { state: 'detached', timeout: 5000 });

  // DEC-042: sin barra no se pregunta por el peso, y con todas las series hechas se termina directo.
  await empezar();
  let sinBarra = 0;
  while (await page.locator('[data-sm-done]').count()) {
    const barra = await page.evaluate(() => {
      const s = JSON.parse(localStorage.getItem(window.SESSION_STORE.STORAGE_KEY));
      return window.CORE_V2_CATALOGO.variantePorId(s.exercises[s.exIndex].exerciseId).barra;
    });
    const i = await page.getAttribute('[data-sm-done]', 'data-sm-done');
    if (barra) await page.fill(`[data-sm-weight="${i}"]`, '40'); else sinBarra++;
    await page.fill(`[data-sm-reps="${i}"]`, '8');
    await page.click(`[data-sm-done="${i}"]`);
    assert.strictEqual(await page.locator('.modal-overlay').count(), 0, 'no debía preguntar por el peso');
    if (await page.locator('#sm-timer-skip').count()) await page.click('#sm-timer-skip');
  }
  assert.ok(sinBarra > 0, 'la prueba necesita ejercicios sin barra');
  assert.strictEqual(await page.getAttribute('.sm-fin', 'data-cierre'), 'cima', 'la última serie cierra la sesión y llega a la cima');
  await page.waitForSelector('#sm-back-to-plan', { timeout: 5000 }); // sin confirmación
  await page.click('#sm-back-to-plan');

  // B-067 y B-068: cintura/estatura legible y el ritmo con dos decimales.
  await page.evaluate(k => { const e = JSON.parse(localStorage.getItem(k)); Object.assign(e.profiles[0].data, { waistCm: 86, targetDate: '2027-06-01' }); localStorage.setItem(k, JSON.stringify(e)); }, C.CLAVE);
  await page.reload({ waitUntil: 'networkidle' });
  await page.click('[data-tab=profiles]');
  await page.waitForSelector('#medidas');
  const medidas = await page.textContent('#view');
  assert.match(medidas, /Cintura\/estatura actual: 0,48 /);
  assert.match(medidas, /Ritmo: \d+,\d\d % del peso por semana/);
  await page.click('[data-tab=diet]');
  await page.waitForSelector('#d-calculo');
  assert.match(await page.textContent('#d-calculo'), /Ritmo de pérdida: \d+,\d\d % del peso/);
  // Con discos en libras, el gráfico de fuerza que arma la pantalla dice libras.
  await page.evaluate(k => {
    const e = JSON.parse(localStorage.getItem(k)), p = e.profiles[0];
    p.data.plateUnit = 'lb';
    p.workouts = ['2026-12-01', '2026-12-08'].map((date, i) => ({ setKey: 'x' + i, sessionId: 'x' + i, date, exerciseId: 'quads.squat_back', setType: 'top', setNumber: 1, weight: 100 + i, reps: 5, savedAt: i + 1 }));
    localStorage.setItem(k, JSON.stringify(e));
  }, C.CLAVE);
  await page.reload({ waitUntil: 'networkidle' });
  await page.click('[data-tab=progress]');
  assert.match(await page.textContent('svg.chart[aria-label="Evolución del top set"]'), /101 lb × 5/);

  assert.deepStrictEqual(errores, []);
  await browser.close(); cerrar();
  console.log('e2e uso en el teléfono sobre la app real: OK');
})().catch(e => { console.error(e); process.exit(1); });
