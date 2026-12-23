/* El cuerpo 3D y las medallas (DEC-060) en Chromium: tocar un músculo o una zona elige lo mismo que su botón, el dolor cuesta los mismos toques, la medalla sale en el cierre
 * que la trajo, y sin 3D (o si se pierde) queda la lista. */
const assert = require('node:assert/strict');
const C = require('./e2e-comun.js');
const dia = n => { const d = new Date(Date.now() - n * 86400000); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
const p = C.perfil('p1', { name: 'Ana', daysPerWeek: 4 });
p.workouts = [{ setKey: 'a:0:0', sessionId: 'a', date: dia(8), dayIndex: 0, dayName: 'x', exercise: 'Press banca con barra', exerciseId: 'chest.bench_press_barbell', setType: 'normal', setNumber: 1, weight: 40, reps: 8, pain: null, short: false, savedAt: 1 }];
p.sessions = [{ sessionId: 'a', status: 'completada', date: dia(8), dayIndex: 0, dayName: 'x', short: false, startedAt: 1, finishedAt: 2, setsDone: 1, setsTotal: 1 }];
const seed = { profiles: [p] };

(async () => {
  let a = await C.abrir({ seed, tresD: true }), { page } = a;
  // Dónde del lienzo hay un grupo: se barre con toques hasta que se elige.
  const tocarHasta = async (caja, listo) => { const b = await page.locator(caja).boundingBox(); for (let y = 0.1; y < 0.95; y += 0.05) for (const x of [0.5, 0.45, 0.41, 0.55, 0.38]) { await page.mouse.click(b.x + b.width * x, b.y + b.height * y); if (await listo()) return true; } return false; };
  await page.click('[data-tab=progress]'); await page.locator('#cuerpo .cuerpo-caja').scrollIntoViewIfNeeded(); await page.waitForTimeout(700);
  assert.equal(await page.locator('#cuerpo canvas.c3').count(), 1);
  const elegido = () => page.getAttribute('[data-musculo][aria-pressed=true]', 'data-musculo');
  assert.equal(await elegido(), '0'); assert.ok(await tocarHasta('#cuerpo canvas', async () => (await elegido()) !== '0'), 'tocar el cuerpo elige un músculo');
  await page.click('#cuerpo summary'); await page.click('[data-musculo="5"]'); await page.waitForTimeout(900);
  assert.ok(await page.evaluate(() => Math.cos(CUMBRE_CUERPO.giro) < -0.25), 'los glúteos están atrás: el cuerpo se da vuelta'); assert.match(await page.textContent('#musculo-elegido'), /Glúteos/);
  const antes = await page.evaluate(() => CUMBRE_CUERPO.giro); await page.focus('canvas.c3'); await page.keyboard.press('ArrowRight'); await page.waitForTimeout(900); assert.ok(Math.abs((await page.evaluate(() => CUMBRE_CUERPO.giro)) - antes) > 0.5, 'gira con el teclado');
  await page.click('[data-medalla=nieve]'); assert.match(await page.textContent('#medalla-raiz'), /Llevas 0 de 8 semanas/); await page.keyboard.press('Escape'); assert.equal(await page.locator('#medalla-raiz').count(), 0);

  // El dolor: el cuerpo y los botones hacen lo mismo, y con los botones son los mismos tres toques de antes.
  await page.click('[data-tab=plan]'); await page.locator('[data-start-session]:visible').click();
  await page.click('#sm-duele'); assert.equal(await page.locator('.hoja canvas.c3').count(), 1);
  assert.ok(await tocarHasta('.hoja canvas.c3', async () => (await page.locator('[data-sm-zona][aria-pressed=true]').count()) > 0), 'tocar una zona del cuerpo la elige');
  await page.click('[data-sm-zona=lumbar]'); assert.equal(await page.getAttribute('[data-sm-zona=lumbar]', 'aria-pressed'), 'true'); assert.equal(await page.locator('.hoja canvas.c3').count(), 1);
  await page.click('[data-sm-dolor="0"]');
  // Perder el 3D con la hoja abierta: quedan los botones.
  await page.click('#sm-duele'); await page.evaluate(() => document.querySelector('canvas.c3').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
  await page.waitForFunction(() => !document.querySelector('.cuerpo-caja')); assert.equal(await page.locator('[data-sm-zona]').count(), 3); await page.click('[data-sm-cerrar-hoja]');

  // Subir de peso en press banca: la medalla sale en el cierre de esa sesión.
  await page.waitForSelector('.hoja', { state: 'detached' });
  assert.match(await page.textContent('.sm-exname'), /Press banca con barra/);
  await page.fill('[data-sm-weight]', '45'); await page.click('[data-sm-done]'); await page.waitForTimeout(700); await page.click('#sm-close'); await page.click('#sm-finish');
  const premios = await page.locator('.premio h3').allTextContents(); assert.deepEqual(premios, ['Primer peso nuevo']);
  await page.waitForFunction(() => /medallas\/escalon/.test(document.querySelector('.premio .med-grande').style.backgroundImage));
  assert.equal((await C.leer(page)).profiles[0].sessions[1].diasPlan, 4);
  await page.click('#sm-back-to-plan'); await page.click('[data-tab=progress]'); assert.ok(!(await page.locator('[data-medalla=escalon]').getAttribute('class')), 'ya está ganada en Progreso');
  assert.deepEqual(a.errores, []); await a.cerrar();

  // Sin 3D: la lista, abierta, y la hoja de dolor de siempre
  a = await C.abrir({ seed }); page = a.page;
  await page.click('[data-tab=progress]'); await page.waitForSelector('#cuerpo details[open]'); assert.equal(await page.locator('canvas.c3').count(), 0); await page.click('[data-musculo="3"]'); assert.match(await page.textContent('#musculo-elegido'), /Cuádriceps/);
  assert.deepEqual(a.errores, []); await a.cerrar();
  console.log('e2e cuerpo y medallas: OK');
})().catch(e => { console.error(e); process.exit(1); });
