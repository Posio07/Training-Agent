/* Recorrido en Chromium móvil de la sugerencia de carga (DEC-054) sobre la app real: sin datos → repite → sube a X, registrando sesiones de verdad,
 * y con dolor marcado deja de sugerir subir.
 * Uso: NODE_PATH=/opt/node22/lib/node_modules node ifbb-pro-agent/tests/e2e-progresion.js */
const assert = require('node:assert/strict');
const { abrir, perfil, leer } = require('./e2e-comun.js');

(async () => {
  const { page, errores, cerrar } = await abrir({ seed: { profiles: [perfil('p1', { name: 'Prueba', tiempoDisponibleMin: 60 })], activeId: 'p1' } });
  const entreno = async () => { await page.click('[data-tab=plan]'); await page.click('[data-pt=training]'); await page.waitForSelector('#entreno'); };
  const sugerencia = () => page.textContent('.session-mode [data-sugerencia]');
  await entreno();
  const total = await page.locator('#entreno .ex-group').count();
  assert.equal(await page.locator('#entreno [data-sugerencia="sin_datos"]').count(), total, 'sin historial, todos los ejercicios dicen "sin datos todavía"');

  // El primer día con un ejercicio de barra al frente; se hace dos veces, llegando al tope del rango en todas las series.
  const dia = await page.evaluate(() => { const p = JSON.parse(localStorage.getItem(window.__CLAVE)).profiles[0]; return p.planGuardado.plan.sesiones.findIndex(s => window.CORE_V2_CATALOGO.variantePorId(s.ejercicios[0].varianteId).barra); });
  assert.ok(dia >= 0);
  const hacer = async dolor => {
    await page.evaluate(i => document.querySelector(`[data-start-session="${i}"]`).click(), dia);
    await page.waitForSelector('.session-mode');
    const texto = await sugerencia();
    const n = await page.locator('.sm-set').count();
    for (let i = 0; i < n; i++) {
      const esTop = await page.locator(`.sm-set[data-set="${i}"] .icon`).count();
      await page.fill(`[data-sm-weight="${i}"]`, esTop ? '100' : '80'); await page.fill(`[data-sm-reps="${i}"]`, esTop ? '6' : '12');
      if (dolor && i === 0) { await page.selectOption('[data-sm-zona]', dolor); await page.fill(`[data-sm-pain="${i}"]`, '8'); }
      await page.click(`[data-sm-done="${i}"]`); await page.click('#sm-timer-skip');
    }
    const fin = await sugerencia(); // con la sesión en curso, sus propias series no cambian la sugerencia; un dolor sí
    await page.click('#sm-finish'); await page.click('#modal-confirm'); await page.click('#sm-back-to-plan'); await entreno();
    return [texto, fin];
  };
  let [antes, despues] = await hacer();
  assert.match(antes, /Sin datos todavía/); assert.equal(antes, despues);
  [antes] = await hacer();
  assert.match(antes, /Repite 80 kg.*Llevas 1 de 2/s);
  assert.match(await page.textContent(`#day-body-${dia} [data-sugerencia]`), /Sube a 82,5 kg/, 'la lista del plan también lo dice');
  const primero = await page.evaluate(i => JSON.parse(localStorage.getItem(window.__CLAVE)).profiles[0].planGuardado.plan.sesiones[i].ejercicios[0].varianteId, dia);
  const zona = await page.evaluate(id => { const p = window.CORE_V2_CATALOGO.perfilArticularDe(id); return ['lumbar', 'hombro', 'rodilla'].find(z => p[z].nivel === 'alta'); }, primero);
  [antes, despues] = await hacer(zona);
  assert.match(antes, /Sube a 82,5 kg/);
  assert.match(despues, /dolor marcado/); assert.doesNotMatch(despues, /Sube a/, 'el dolor quita la sugerencia en el momento');
  assert.doesNotMatch(await page.textContent(`#day-body-${dia} [data-sugerencia]`), /Sube a/);

  // Privacidad (DEC-009): la sugerencia no guarda nada nuevo en el perfil.
  assert.deepEqual(Object.keys((await leer(page)).profiles[0]).sort(), ['activeId', 'createdAt', 'data', 'id', 'log', 'painFlags', 'planGuardado', 'sessions', 'updatedAt', 'workouts'].filter(k => k !== 'activeId'));
  assert.deepEqual(errores, [], errores.join('\n'));
  await cerrar();
  console.log('e2e progresión sobre la app real: OK');
})().catch(e => { console.error(e); process.exit(1); });
