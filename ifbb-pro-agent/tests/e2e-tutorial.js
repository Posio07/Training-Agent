/* Pesos claros y guías de uso (DEC-074), sobre la app real: la guía sale una vez por función y por perfil, se salta, se vuelve a ver y no sale en plena serie;
 * cada ejercicio dice qué peso anotar y un peso raro se pregunta. Con FOTOS=carpeta guarda capturas.
 * Uso: NODE_PATH=/opt/node22/lib/node_modules node ifbb-pro-agent/tests/e2e-tutorial.js */
const assert = require('node:assert/strict');
const { abrir, perfil, leer, leerSesion, irAEjercicio } = require('./e2e-comun.js');

(async () => {
  const nuevo = id => Object.assign(perfil(id, { tiempoDisponibleMin: 90 }), { guiasVistas: {} });
  const { page, errores, cerrar } = await abrir({ seed: { profiles: [nuevo('p1'), nuevo('p2')] }, tutoriales: true });
  const foto = n => (process.env.FOTOS ? page.screenshot({ path: `${process.env.FOTOS}/${n}.png` }) : null);
  const titulo = () => page.textContent('#tuto-tit'), sigue = () => page.click('[data-tuto-sigue]'), sinGuia = () => page.waitForSelector('#tuto', { state: 'detached' });
  const vistas = async (i = 0) => Object.keys((await leer(page)).profiles[i].guiasVistas);
  // Lo señalado queda a la vista y la caja no lo tapa.
  const bienPuesta = async () => {
    const [f, c, alto] = await page.evaluate(() => ['.tuto-foco', '.tuto-caja'].map(s => { const r = document.querySelector(s).getBoundingClientRect(); return [r.top, r.bottom]; }).concat(innerHeight));
    assert.ok(f[1] - f[0] > 30 && f[0] >= 0 && f[1] <= alto + 1, `foco ${f}`); assert.ok(c[0] >= f[1] - 1 || c[1] <= f[0] + 1, `la caja tapa: foco ${f}, caja ${c}`);
  };

  // Entreno: sale sola, tres pasos, y no vuelve a salir al recargar.
  await page.waitForSelector('#tuto');
  for (const t of ['Elige el día', 'Mira cómo se hace', 'Empieza aquí']) { assert.equal(await titulo(), t); await bienPuesta(); await foto('entreno-' + t.slice(0, 4)); await sigue(); }
  await sinGuia(); assert.deepEqual(await vistas(), ['entreno']);
  await page.reload({ waitUntil: 'networkidle' }); await page.waitForTimeout(900); assert.equal(await page.locator('#tuto').count(), 0);

  assert.deepEqual(await vistas(1), [], 'cada perfil lleva las suyas');

  // Sesión: sale al empezar y se puede saltar. Al reanudar no vuelve.
  await page.locator('[data-start-session]:visible').click(); await page.waitForSelector('#tuto');
  assert.equal(await titulo(), 'Pon lo que levantaste'); await bienPuesta(); await foto('sesion-1'); await sigue(); await bienPuesta(); await foto('sesion-2'); await sigue(); await bienPuesta(); await foto('sesion-3');
  await page.keyboard.press('Escape'); await sinGuia(); assert.ok(await page.locator('.session-mode').count(), 'Escape cierra la guía, no la sesión');
  assert.deepEqual((await vistas()).sort(), ['entreno', 'sesion']);

  // Qué peso anotar: cambia con el ejercicio.
  const sm = await leerSesion(page), tipos = await page.evaluate(ids => ids.map(id => window.CORE_V2_CATALOGO.variantePorId(id).anota), sm.exercises.map(e => e.exerciseId));
  const enBarra = tipos.indexOf('barra'), enMancuerna = tipos.indexOf('mancuerna');
  assert.ok(enBarra >= 0 && enMancuerna >= 0, tipos.join());
  await irAEjercicio(page, enMancuerna); assert.match(await page.textContent('.anota'), /una sola mancuerna/); await foto('mancuerna');
  await irAEjercicio(page, enBarra); assert.match(await page.textContent('.anota'), /barra incluida/);

  // Menos que la barra: pregunta; «Corregir el peso» no registra y «Sí» registra lo escrito.
  const poner = async (k, kg) => { await page.fill(`[data-sm-weight="${k}"]`, String(kg)); await page.fill(`[data-sm-reps="${k}"]`, '6'); await page.click(`[data-sm-done="${k}"]`); };
  const hechas = async () => (await leerSesion(page)).values[enBarra].filter(v => v.done).map(v => Number(v.weight));
  await poner(0, 10); assert.match(await page.textContent('.modal-card'), /tu barra sola pesa 20 kg/); await foto('pregunta');
  await page.mouse.click(5, 5); assert.ok(await page.locator('.modal-card').count(), 'un segundo toque pegado al primero no la cierra');
  await page.keyboard.press('Escape'); await page.waitForSelector('.modal-card', { state: 'detached' });
  await page.click(`[data-sm-done="0"]`); await page.click('#modal-cancel'); assert.deepEqual(await hechas(), []);
  await poner(0, 60); await page.waitForSelector('#sm-timer'); assert.equal(await page.locator('.modal-card').count(), 0); assert.deepEqual(await hechas(), [60]);
  // Con el descanso corriendo no se ofrece el tutorial.
  await page.click('#sm-mas'); assert.equal(await page.locator('[data-sm-tutorial]').count(), 0); await page.click('[data-sm-cerrar-hoja]');
  await page.click('#sm-timer-skip');
  await page.click('#sm-mas'); await page.click('[data-sm-tutorial]'); await page.waitForSelector('#tuto'); await page.click('[data-tuto-saltar]'); await sinGuia();
  const k = (await leerSesion(page)).values[enBarra].findIndex(v => !v.done);
  if (sm.exercises[enBarra].sets[k].setType === sm.exercises[enBarra].sets[0].setType) { await poner(k, 130); await page.click('#modal-confirm'); await page.waitForSelector('#sm-timer'); assert.deepEqual(await hechas(), [60, 130]); await page.click('#sm-timer-skip'); }
  // Corregir una serie también dice qué se anota.
  await page.locator('[data-sm-edit]').first().click(); assert.match(await page.textContent('.hoja'), /barra incluida/); await page.click('[data-editor-cancel]');
  await page.click('#sm-close'); await page.click('#sm-finish'); await page.click('#sm-back-to-plan');

  // Progreso, y «Ver tutorial» las veces que haga falta.
  await page.click('[data-tab=progress]'); await page.waitForSelector('#tuto'); await bienPuesta(); await foto('progreso-1'); await sigue(); await bienPuesta(); await foto('progreso-2'); await sigue(); await sinGuia();
  await page.click('.lienzo [data-tutorial=progreso]'); await page.waitForSelector('#tuto'); await page.click('[data-tuto-saltar]'); await sinGuia();
  // Desde Perfil: la de una pestaña lleva a ella; la de la sesión se cuenta ahí mismo, sin señalar.
  await page.click('[data-tab=profiles]'); await page.click('#d-tutoriales summary'); await page.click('#d-tutoriales [data-tutorial=sesion]'); assert.ok(await page.locator('.tuto-foco.sin').count()); await foto('perfil'); await page.click('[data-tuto-saltar]'); await sinGuia();
  await page.click('#d-tutoriales [data-tutorial=entreno]'); await page.waitForSelector('#tuto'); assert.equal(await titulo(), 'Elige el día'); await page.click('[data-tuto-saltar]'); await sinGuia();

  // Si se cambia de pestaña antes de que salga, no aparece sobre otra pantalla.
  await page.click('[data-tab=profiles]'); await page.click('#d-tutoriales summary'); await page.click('#d-tutoriales [data-tutorial=entreno]'); await page.click('[data-tab=diet]'); await page.waitForTimeout(900); assert.equal(await page.locator('#tuto').count(), 0);
  // Si la página se mueve, el hueco la sigue.
  await page.click('[data-tab=plan]'); await page.locator('[data-tutorial=entreno]').click(); await page.waitForSelector('#tuto'); await page.evaluate(() => scrollBy(0, 40)); await page.waitForTimeout(200);
  assert.ok(await page.evaluate(() => Math.abs(document.querySelector('.tuto-foco').getBoundingClientRect().top + 6 - document.querySelector('.dias').getBoundingClientRect().top) < 3)); await page.click('[data-tuto-saltar]'); await sinGuia();
  // Pedirla cuenta como vista: en el otro perfil, sin haber entrado, no sale sola después.
  await page.click('[data-tab=profiles]'); await page.locator('.profile-item[data-id=p2] [data-act=open]').click(); await page.waitForSelector('#tuto'); await page.click('[data-tuto-saltar]'); await page.click('[data-tab=profiles]');
  await page.click('#d-tutoriales summary'); await page.click('#d-tutoriales [data-tutorial=progreso]'); await page.waitForSelector('#tuto'); await page.click('[data-tuto-sigue]').catch(() => {}); if (await page.locator('[data-tuto-saltar]').count()) await page.click('[data-tuto-saltar]'); else if (await page.locator('#tuto').count()) await page.click('[data-tuto-sigue]');
  await sinGuia(); assert.ok((await vistas(1)).includes('progreso')); await page.click('[data-tab=plan]'); await page.click('[data-tab=progress]'); await page.waitForTimeout(900); assert.equal(await page.locator('#tuto').count(), 0);
  await page.click('[data-tab=profiles]'); await page.locator('.profile-item[data-id=p1] [data-act=open]').click();

  // La del dolor sale con la primera pregunta de la mañana.
  await page.evaluate(clave => { const s = JSON.parse(localStorage.getItem(clave)), d = new Date(Date.now() - 864e5), f = new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); s.profiles[0].painFlags = window.CORE_V2_DOLOR.registrarDolor({}, { zona: 'lumbar', dolor: 3 }, 'ayer', f); localStorage.setItem(clave, JSON.stringify(s)); }, await page.evaluate(() => window.__CLAVE));
  await page.clock.install(); const d = new Date(); d.setHours(10); await page.clock.setFixedTime(d);
  await page.reload({ waitUntil: 'networkidle' }); await page.clock.runFor(1000);
  if (await page.locator('[data-dolor-pregunta]').count()) { await page.waitForSelector('#tuto'); assert.equal(await titulo(), 'Compara con antes de entrenar'); await bienPuesta(); await foto('dolor'); await sigue(); await sinGuia(); } else assert.fail('no salió la pregunta del dolor');

  assert.deepEqual(errores, []);
  await cerrar(); console.log('e2e-tutorial: ok');
})().catch(e => { console.error(e); process.exit(1); });
