/* Las guías y el mundo 3D (DEC-059) en Chromium: la cámara vuela sin bloquear los botones, si el teléfono suelta el 3D queda el dibujo plano, una guía se mueve y se
 * cierra, con wifi los dibujos se guardan solos, con datos no se baja nada sin permiso, y sin red siguen ahí. */
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { chromium } = require('playwright');
const C = require('./e2e-comun.js');
const TOTAL = require('../js/guias.js').archivos().length + require('../js/logros.js').MEDALLAS.length, // las medallas grandes van con las guías (DEC-060)
  GUARDADO = require('../js/core-v2/pantallas/guia.js').GUARDADO;
const seed = { profiles: [C.perfil('p1', { name: 'Ana', daysPerWeek: 4 })] };

(async () => {
  // El mundo 3D
  let a = await C.abrir({ seed, tresD: true }), { page } = a;
  const lugar = () => page.evaluate(() => { const c = document.querySelector('canvas.m3'); return c && c.parentNode.classList.contains('cielo') ? 'en el cielo' : 'no'; });
  const colores = () => page.evaluate(() => { const c = document.querySelector('canvas.m3'), k = document.createElement('canvas'); k.width = 60; k.height = 40; const x = k.getContext('2d'); CUMBRE_ESCENAS.animar(); CUMBRE_MUNDO.mueve(CUMBRE_MUNDO.L.C.cam); x.drawImage(c, 0, 0, 60, 40); const d = x.getImageData(0, 0, 60, 40).data, s = new Set(); for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) s.add((d[i] >> 4) + ',' + (d[i + 1] >> 4) + ',' + (d[i + 2] >> 4)); return s.size; });
  for (const t of ['plan', 'progress', 'diet', 'profiles', 'plan']) {
    await page.click(`[data-tab=${t}]`);
    assert.equal(await lugar(), 'en el cielo', t);
    assert.ok(await page.evaluate(() => document.querySelectorAll('.cielo > .mundo .comp').length === 1), `${t}: el compañero está`);
    await page.waitForTimeout(900);
    assert.ok(await colores() > 12, `${t}: el lienzo tiene un paisaje`);
    assert.equal(await page.locator('.volando').count(), 0, 'el vuelo termina y el compañero aparece');
  }
  await page.click('[data-tab=diet]'); await page.click('[data-tab=plan]'); // tocar en pleno vuelo
  assert.ok(await page.locator('[data-start-session]:visible').count());
  // El teléfono suelta el 3D y lo recupera
  await page.evaluate(() => { window.__g = document.querySelector('canvas.m3').getContext('webgl2').getExtension('WEBGL_lose_context'); window.__g.loseContext(); });
  await page.waitForFunction(() => !document.querySelector('canvas.m3') && document.querySelectorAll('.cielo > svg.mundo .comp').length === 1);
  await page.click('[data-tab=diet]'); await page.waitForSelector('.lomo-dieta'); // sin 3D, la dieta vuelve a su dibujo plano
  await page.click('[data-tab=plan]'); await page.waitForSelector('#cielo-dia'); await page.evaluate(() => window.__g.restoreContext());
  await page.waitForFunction(() => { const c = document.querySelector('canvas.m3'); return c && c.parentNode.classList.contains('cielo'); });
  // La sesión en 3D: registrar sube un tramo
  await page.locator('[data-start-session]:visible').click();
  assert.ok(await page.locator('.escena > canvas.m3').count());
  await page.fill('[data-sm-weight]', '20'); await page.click('[data-sm-done]');
  await page.waitForFunction(() => document.querySelector('.escena .subidor .comp') && document.querySelector('.escena canvas.m3'));
  // Si el dibujo falla en plena sesión, queda plano y se sigue registrando con el reloj andando
  await page.evaluate(() => { WebGL2RenderingContext.prototype.drawElements = () => { throw new Error('falla a propósito'); }; });
  await page.waitForTimeout(900); await page.fill('[data-sm-weight]', '10'); await page.click('[data-sm-done]'); await page.waitForFunction(() => document.querySelectorAll('.sm-set.done').length === 2 && !document.querySelector('canvas.m3') && document.querySelector('.escena .subidor .comp'));
  const reloj = await page.textContent('#sm-timer-num'); await page.waitForFunction(r => document.querySelector('#sm-timer-num').textContent !== r, reloj);
  await page.click('#sm-close'); await page.click('#sm-finish'); await page.click('#sm-back-to-plan'); await page.waitForSelector('#cielo-dia .comp');
  assert.deepEqual(a.errores, []); await a.cerrar();

  // La guía, desde el plan y en plena sesión
  a = await C.abrir({ seed }); page = a.page;
  assert.equal(await page.locator('canvas.m3').count(), 0, 'sin chip gráfico no hay lienzo');
  await page.locator('[data-guia]:visible').first().click();
  const cuadro = () => page.evaluate(() => document.querySelector('.g-cuadro').dataset.k);
  await page.waitForFunction(() => Number(document.querySelector('.g-cuadro').dataset.k) > 10);
  await page.click('[data-guia-paso="1"]'); assert.equal(await page.getAttribute('[data-guia-paso="1"]', 'aria-pressed'), 'true');
  await page.click('[data-guia-vista="1"]'); await page.waitForFunction(() => /_1\.webp/.test(document.querySelector('.g-cuadro').style.backgroundImage));
  await page.keyboard.press('Escape'); assert.equal(await page.locator('#guia-raiz').count(), 0);
  await page.locator('[data-start-session]:visible').click(); await page.locator('.cab [data-guia]').click();
  assert.ok(await page.locator('#guia-raiz .hoja').isVisible()); await page.click('[data-guia-cerrar]'); assert.ok(await page.locator('[data-sm-done]').isVisible());
  await page.emulateMedia({ reducedMotion: 'reduce' }); await page.locator('.cab [data-guia]').click(); await page.waitForTimeout(300);
  const k = await cuadro(); await page.waitForTimeout(1500); assert.equal(await cuadro(), k, 'con menos movimiento, la guía queda quieta');
  assert.deepEqual(a.errores, []); await a.cerrar();

  // Guardar los dibujos: con datos no baja nada; con wifi, todo y solo; sin red siguen ahí
  const { base, cerrar } = await C.servir(), carpeta = fs.mkdtempSync(path.join(os.tmpdir(), 'guias-'));
  const abrir = async (tipo, ahorro) => {
    const ctx = await chromium.launchPersistentContext(carpeta, { viewport: { width: 412, height: 900 } });
    await ctx.addInitScript(([t, clave, s, ah]) => { Object.defineProperty(navigator, 'connection', { value: Object.assign(new EventTarget(), { type: t, saveData: ah }) }); if (!localStorage.getItem(clave)) localStorage.setItem(clave, s); }, [tipo, C.CLAVE, JSON.stringify(C.estado(seed)), !!ahorro]);
    const p = await ctx.newPage(); await p.goto(base); await p.waitForSelector('.tab.active'); return { ctx, p };
  };
  const guardados = p => p.evaluate(async n => (await (await caches.open(n)).keys()).length, GUARDADO);
  let b = await abrir('cellular'); await b.p.waitForTimeout(7500); assert.equal(await guardados(b.p), 0, 'con datos no se baja nada sin permiso');
  await b.p.locator('[data-guia]:visible').first().click(); await b.p.waitForFunction(() => /webp/.test(document.querySelector('.g-cuadro').style.backgroundImage)); await b.p.waitForTimeout(500);
  assert.equal(await guardados(b.p), 2, 'abrir una guía guarda sus dos ángulos'); await b.ctx.close();
  b = await abrir('wifi', true); await b.p.waitForTimeout(7500); assert.equal(await guardados(b.p), 2, 'con el ahorro de datos puesto tampoco'); await b.ctx.close();
  b = await abrir('wifi'); let n = 0; for (let i = 0; i < 80 && n < TOTAL; i++) { await b.p.waitForTimeout(500); n = await guardados(b.p); } assert.equal(n, TOTAL, 'con wifi se guardan todos'); await b.ctx.close();
  cerrar(); // sin red
  b = await abrir('none'); await b.p.locator('[data-guia]:visible').first().click();
  await b.p.waitForFunction(() => /webp/.test(document.querySelector('.g-cuadro').style.backgroundImage)); assert.ok(await b.p.locator('.g-sin').isHidden());
  await b.p.click('[data-guia-cerrar]'); await b.p.click('[data-tab=profiles]'); await b.p.click('#d-guias summary'); await b.p.waitForFunction(() => /sin conexión/.test(document.querySelector('#guias-estado').textContent));
  await b.ctx.close(); fs.rmSync(carpeta, { recursive: true, force: true });
  console.log('e2e guías y mundo 3D: OK');
})().catch(e => { console.error(e); process.exit(1); });
