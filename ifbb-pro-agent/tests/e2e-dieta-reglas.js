/* Recorrido en Chromium móvil de las reglas de la dieta (DEC-062) sobre la app real: un toque al día, freno antes de bajar calorías, señales, reparto y comidas.
 * Uso: NODE_PATH=/opt/node22/lib/node_modules node ifbb-pro-agent/tests/e2e-dieta-reglas.js */
const assert = require('node:assert/strict');
const { abrir, perfil, leer } = require('./e2e-comun.js');

(async () => {
  const foto = async (page, n) => { if (process.env.FOTOS) await page.screenshot({ path: `${process.env.FOTOS}/${n}.png`, fullPage: true }); };
  const hoy = new Date(), fecha = atras => { const d = new Date(hoy.getTime() - atras * 86400000); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
  const p = perfil('p1', { name: 'Prueba', sex: 'F', division: 'general_w', heightCm: 165, weightKg: 75, bodyFatPct: 32, targetBf: 24, activity: 'high', goal: 'cut' });
  p.createdAt = fecha(60); p.log = Array.from({ length: 28 }, (_, i) => ({ date: fecha(i), weightKg: 75, waistCm: 85 }));
  p.cumplimiento = Object.fromEntries(Array.from({ length: 19 }, (_, i) => [fecha(i + 2), 'si']));
  const flaca = perfil('p2', { name: 'Flaca', sex: 'F', division: 'general_w', heightCm: 170, weightKg: 52, bodyFatPct: 20, goal: 'cut' });
  const { page, errores, cerrar } = await abrir({ seed: { profiles: [p, flaca], activeId: 'p1' } });
  const ir = async tab => { await page.click(`[data-tab=${tab}]`); await page.waitForTimeout(150); };
  const texto = () => page.textContent('#view');
  const kcal = async () => Number((await page.locator('#kcal-dia').textContent()).replace(/\D/g, ''));
  const guardado = async () => (await leer(page)).profiles[0];

  // Con 19 respuestas todavía no propone; con la de ayer llega a 20 y propone bajar.
  await ir('diet'); assert.match(await page.textContent('#ajuste-dieta'), /llevas 19 de 20 días/); await foto(page, 'cumplimiento');
  assert.equal(await page.locator('[data-cumplio]').count(), 6, 'hoy y ayer');
  await page.click(`[data-cumplio=si][data-fecha="${fecha(1)}"]`); assert.match(await page.textContent('#ajuste-dieta'), /Propuesta: bajar de/);
  assert.equal(await page.locator('[data-cumplio]').count(), 3, 'ayer ya está');
  await page.click('[data-cumplio=no]'); assert.equal(await page.getAttribute('[data-cumplio=no]', 'aria-pressed'), 'true'); assert.equal((await guardado()).cumplimiento[fecha(0)], 'no');

  // Una señal suave no cambia nada; la segunda detiene el déficit y quitarla lo devuelve.
  const antes = await kcal(); await page.click('#d-senales summary');
  await page.check('[data-senal=sueno]'); assert.equal(await kcal(), antes);
  await page.check('[data-senal=animo]'); await page.waitForFunction(() => /lo mismo que gastas/.test(document.querySelector('#view').textContent));
  assert.ok(await kcal() > antes); assert.match(await texto(), /La app detuvo el déficit/); assert.equal(await page.locator('#cumplimiento, #ajuste-dieta').count(), 0); assert.doesNotMatch(await texto(), /NaN|undefined/);
  await foto(page, 'senales');
  await page.reload({ waitUntil: 'networkidle' }); await ir('diet'); assert.match(await texto(), /La app detuvo el déficit/, 'sobrevive a recargar');
  await ir('profiles'); assert.doesNotMatch(await page.textContent('#medidas'), /NaN/); assert.match(await texto(), /Fase de mantenimiento/);

  // Editar los datos conserva las señales y cambia el reparto y las comidas.
  await page.click('#btn-edit'); await page.selectOption('[name=prefMacro]', 'grasa'); await page.selectOption('[name=comidas]', '3'); await page.click('#form button[type=submit]'); await page.waitForTimeout(300);
  await ir('diet'); assert.match(await texto(), /La app detuvo el déficit/); assert.match(await texto(), /En 3 comidas/);
  await page.uncheck('[data-senal=animo]'); await page.waitForSelector('#cumplimiento'); assert.equal(await kcal(), antes);
  for (const c of ['5', '6', '4']) {
    await ir('profiles'); await page.click('#btn-edit'); await page.selectOption('[name=comidas]', c); await page.click('#form button[type=submit]'); await page.waitForTimeout(300); await ir('diet');
    const filas = await page.$$eval('table tr', els => els.slice(1).map(tr => [...tr.querySelectorAll('td.num')].map(td => parseInt(td.textContent, 10))));
    const macros = await page.$$eval('.macros:not(.macros-2) b', els => els.map(b => parseInt(b.textContent, 10)));
    assert.equal(filas.length, Number(c)); macros.forEach((m, i) => assert.ok(Math.abs(filas.reduce((s, f) => s + f[i], 0) - m) <= 3, `${c} comidas, columna ${i}`));
  }
  // DEC-066: con el ritmo suave come más, y la pantalla aclara de qué son los gramos.
  assert.match(await page.textContent('#gramos-de-que'), /no lo que pesa la comida/); const conNormal = await kcal();
  await ir('profiles'); await page.click('#btn-edit'); assert.equal(await page.inputValue('#ritmo'), 'normal'); await page.selectOption('#ritmo', 'suave'); await foto(page, 'ritmo'); await page.click('#form button[type=submit]'); await page.waitForTimeout(300);
  await ir('diet'); assert.ok(await kcal() > conNormal + 50, `${await kcal()} contra ${conNormal}`); await foto(page, 'dieta-suave'); assert.equal((await guardado()).data.ritmo, 'suave');
  await ir('profiles'); await page.click('#btn-edit'); assert.equal(await page.inputValue('#ritmo'), 'suave'); await page.selectOption('#ritmo', 'normal'); await page.click('#form button[type=submit]'); await page.waitForTimeout(300); await ir('diet'); assert.equal(await kcal(), conNormal);
  // «Borrar datos de salud» también borra las señales.
  await ir('profiles'); await page.click('#btn-edit'); await page.click('#btn-clear-health'); await page.click('#modal-confirm'); await page.waitForSelector('#btn-clear-health', { state: 'detached' });
  assert.ok(!(((await guardado()).data.health.senales) || []).length);
  // Con el déficit en pausa, borrar la salud lo devuelve y la cuenta de pesajes empieza de nuevo: no propone bajar con pesajes de la pausa.
  await ir('diet'); if (await page.locator('#d-senales').getAttribute('open') === null) await page.click('#d-senales summary');
  await page.check('[data-senal=mareo]'); await page.waitForFunction(() => /detuvo el déficit/.test(document.querySelector('#view').textContent));
  await page.evaluate(d => { const k = window.__CLAVE, s = JSON.parse(localStorage.getItem(k)); s.profiles[0].ajusteDieta = { kcal: 0, desde: d }; localStorage.setItem(k, JSON.stringify(s)); }, fecha(50)); await page.reload({ waitUntil: 'networkidle' });
  await ir('profiles'); assert.match(await texto(), /Definición en pausa/); await page.click('#btn-edit'); await page.click('#btn-clear-health'); await page.click('#modal-confirm'); await page.waitForSelector('#btn-clear-health', { state: 'detached' });
  assert.equal((await guardado()).ajusteDieta.desde, fecha(0)); await ir('diet'); assert.doesNotMatch(await page.textContent('#ajuste-dieta'), /Propuesta/);

  // Bajo peso: come lo que gasta, sin una meta más baja.
  await ir('profiles'); if (await page.locator('#d-perfiles').getAttribute('open') === null) await page.click('#d-perfiles summary');
  await page.click('.profile-item[data-id=p2] [data-act=open]'); await ir('diet');
  assert.match(await texto(), /Tu peso es bajo para tu estatura/); assert.match(await texto(), /lo mismo que gastas/); assert.equal(await page.locator('#cumplimiento').count(), 0); await foto(page, 'bajo-peso');
  // Llegar al bajo peso con un pesaje, sin tocar el perfil, también detiene el déficit.
  await page.evaluate(() => { const k = window.__CLAVE, s = JSON.parse(localStorage.getItem(k)); s.profiles[1].data.weightKg = 55; s.profiles[1].log = []; s.profiles[1].ajusteDieta = { kcal: 0, desde: '2026-01-01' }; localStorage.setItem(k, JSON.stringify(s)); }); await page.reload({ waitUntil: 'networkidle' });
  await ir('diet'); assert.match(await texto(), /menos de lo que gastas/); assert.doesNotMatch(await texto(), /bajo para tu estatura/);
  await ir('progress'); await page.fill('#log-peso', '52'); await page.click('#log-form button[type=submit]');
  const flacaDesde = async v => { const k = await leer(page); if (!v) return k.profiles[1].ajusteDieta.desde; await page.evaluate(d => { const c = window.__CLAVE, s = JSON.parse(localStorage.getItem(c)); s.profiles[1].ajusteDieta.desde = d; localStorage.setItem(c, JSON.stringify(s)); }, v); await page.reload({ waitUntil: 'networkidle' }); };
  assert.equal(await flacaDesde(), fecha(0), 'anotarlo reinicia la cuenta'); await ir('diet'); assert.match(await texto(), /bajo para tu estatura/);
  await flacaDesde('2026-01-01'); await ir('progress'); if (await page.locator('#d-medidas').getAttribute('open') === null) await page.click('#d-medidas summary');
  await page.click('[data-del="0"]'); await page.click('#modal-confirm'); await page.waitForTimeout(200); assert.equal(await flacaDesde(), fecha(0), 'borrarlo también');
  await ir('diet'); assert.doesNotMatch(await texto(), /bajo para tu estatura/);
  // Con un ajuste que llega al gasto se sigue preguntando si cumplió: es lo que pide la app para proponer bajar.
  await page.evaluate(() => { const c = window.__CLAVE, s = JSON.parse(localStorage.getItem(c)); s.profiles[1].ajusteDieta.kcal = 2000; localStorage.setItem(c, JSON.stringify(s)); }); await page.reload({ waitUntil: 'networkidle' });
  await ir('diet'); assert.match(await texto(), /lo mismo que gastas/); assert.equal(await page.locator('#cumplimiento').count(), 1);
  assert.deepEqual(errores, [], errores.join('\n'));
  await cerrar();
  console.log('e2e reglas de la dieta sobre la app real: OK');
})().catch(e => { console.error(e); process.exit(1); });
