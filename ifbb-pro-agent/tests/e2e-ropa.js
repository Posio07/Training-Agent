/* El vestuario de Ketti (DEC-067) en Chromium: cada toque se ve y se guarda, sale en las demás pantallas y en la sesión, cada perfil tiene el suyo, y sin 3D funciona igual.
 * Uso: NODE_PATH=$(npm root -g) node ifbb-pro-agent/tests/e2e-ropa.js */
const assert = require('node:assert/strict');
const C = require('./e2e-comun.js');
(async () => {
  const foto = async (page, n) => { if (process.env.FOTOS) { await page.waitForTimeout(900); await page.screenshot({ path: `${process.env.FOTOS}/${n}.png` }); } };
  for (const tresD of [true, false]) {
    const { page, errores, cerrar } = await C.abrir({ seed: { profiles: [C.perfil('p1', { name: 'Ana' }), C.perfil('p2', { name: 'Luis' })], activeId: 'p1' }, tresD });
    const ketti = async i => (await C.leer(page)).profiles[i].ketti, puestos = () => page.$$eval('.vest-op [aria-pressed=true]', l => l.map(b => b.dataset.id)), ir = async t => { await page.click(`[data-tab=${t}]`); await page.waitForTimeout(250); };
    const lleva = async (caja, color) => { await page.waitForSelector(caja + ' .comp', { state: 'attached' }); return page.evaluate(([c, k]) => document.querySelector(c + ' .comp').outerHTML.includes(k), [caja, color]); };
    await ir('profiles'); await page.click('#btn-vestir'); await page.waitForSelector('#probador');
    assert.equal(await page.locator('#probador canvas').count(), tresD ? 1 : 0); assert.equal(await page.getAttribute('[data-look=clasico]', 'aria-pressed'), 'true'); assert.equal(await ketti(0), null, 'abrir no guarda nada');
    await page.click('[data-look=nina]'); assert.deepEqual(await ketti(0), { piel: 'crema', color: 'rosa', rasgo: 'pestanas', cabeza: 'lazo', lentes: 'nada', ropa: 'falda' }); assert.ok(await lleva('.vest-mini', '#f781ae'));
    await page.click('[data-parte=cabeza][data-id=pintao]'); await foto(page, `ropa-cerca-${tresD}`); await page.click('[data-parte=ropa][data-id=capa]'); await page.click('[data-parte=piel][data-id=menta]');
    assert.equal(await page.locator('[data-look][aria-pressed=true]').count(), 0, 'ya no es un look'); assert.deepEqual(await puestos(), ['pintao', 'capa', 'nada', 'pestanas', 'rosa', 'menta']); await foto(page, `ropa-capa-${tresD}`);
    if (tresD) { // el 3D cambia de verdad con cada prenda, y quieto no gasta batería
      const img = () => page.evaluate(() => { CUMBRE_CUERPO.gira(CUMBRE_CUERPO.giro, true); return document.querySelector('#probador canvas').toDataURL().length; });
      await page.waitForTimeout(1500); const a = await img(); await page.click('[data-parte=ropa][data-id=nada]'); await page.waitForTimeout(1500); assert.notEqual(await img(), a); await page.click('[data-parte=ropa][data-id=capa]'); await page.waitForTimeout(1500);
      assert.equal(await page.evaluate(async () => { const o = WebGL2RenderingContext.prototype.drawElements; let n = 0; WebGL2RenderingContext.prototype.drawElements = function (...x) { if (this.canvas.classList.contains('c3')) n++; return o.apply(this, x); }; await new Promise(r => setTimeout(r, 700)); WebGL2RenderingContext.prototype.drawElements = o; return n; }), 0);
    }
    const antes = await ketti(0); await page.click('#btn-sorpresa'); assert.notDeepEqual(await ketti(0), antes);
    for (const [k, v] of Object.entries(antes)) await page.click(`[data-parte=${k}][data-id=${v}]`); assert.deepEqual(await ketti(0), antes);
    // Sale igual en las demás pantallas, después de recargar y en la sesión.
    await page.click('#btn-ropa-lista'); await page.waitForSelector('#btn-vestir'); assert.ok(await lleva('.cielo', '#d8f3df'));
    await page.reload({ waitUntil: 'networkidle' }); for (const t of tresD ? ['plan', 'progress', 'profiles'] : ['plan', 'profiles']) { await ir(t); assert.ok(await lleva('.cielo', '#d8f3df'), t); }
    if (tresD) { await ir('progress'); assert.ok(await page.evaluate(() => Math.cos(CUMBRE_CUERPO.giro) > 0.9), 'en Progreso el cuerpo abre de frente'); await page.locator('#cuerpo').scrollIntoViewIfNeeded(); await foto(page, 'ropa-progreso'); }
    // Cada perfil con lo suyo; un duplicado hereda la ropa.
    await ir('profiles'); await page.click('.profile-item[data-id=p2] [data-act=open]'); await page.waitForTimeout(250); assert.ok(!(await lleva('.cielo', '#d8f3df')), 'el otro perfil sigue clásico'); assert.equal(await ketti(1), null);
    await ir('profiles'); await page.click('.profile-item[data-id=p1] [data-act=open]'); await page.waitForTimeout(250); await ir('profiles'); await page.click('#btn-dup'); await page.waitForTimeout(250); assert.deepEqual(await ketti(2), antes);
    await ir('plan'); await page.locator('[data-start-session]:visible').click(); await page.waitForSelector('.escena .comp'); assert.ok(await lleva('.escena', '#d8f3df'), 'en la sesión'); await foto(page, `ropa-sesion-${tresD}`);
    assert.deepEqual(errores, []); await cerrar();
  }
  // Perder el 3D en pleno probador: queda el dibujo y se puede seguir.
  const { page, cerrar } = await C.abrir({ seed: { profiles: [C.perfil('p1', { name: 'Ana' })] }, tresD: true });
  await page.click('[data-tab=profiles]'); await page.click('#btn-vestir'); await page.waitForSelector('#probador canvas'); await page.evaluate(() => document.querySelector('#probador canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
  await page.waitForSelector('.probador.plano .comp'); await page.click('[data-look=heroe]'); assert.equal((await C.leer(page)).profiles[0].ketti.ropa, 'capa'); await cerrar();
  console.log('OK: vestuario de Ketti');
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
