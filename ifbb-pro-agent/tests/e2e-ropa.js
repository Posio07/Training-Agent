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
    if (tresD) { await page.click('[data-parte=ropa][data-id=capa]'); await page.waitForFunction(() => Math.cos(CUMBRE_CUERPO.giro) < -0.5); /* la capa se ve por detrás */ await page.click('[data-look=playa]'); await page.waitForFunction(() => Math.cos(CUMBRE_CUERPO.giro) > 0.9, null, { timeout: 8000 }); /* y un look, de frente */ for (const [k, v] of [['cabeza', 'pintao'], ['lentes', 'nada'], ['rasgo', 'pestanas'], ['color', 'rosa'], ['piel', 'menta'], ['ropa', 'capa']]) await page.click(`[data-parte=${k}][data-id=${v}]`); }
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
  // La ropa del cuerpo no sale donde hay músculos o zonas: el lienzo es idéntico con falda, capa, short o nada. Y armarlo de nuevo no deja búferes sueltos.
  {
    const { page, cerrar } = await C.abrir({ seed: { profiles: [C.perfil('p1', { name: 'Ana' })] }, tresD: true });
    const vistas = caja => page.evaluate(async c => {
      const nada = CUMBRE_ROPA.CLASICO, con = {}, cv = () => document.querySelector(c + ' canvas'), P = WebGL2RenderingContext.prototype, crea = P.createBuffer, borra = P.deleteBuffer; let vivos = 0;
      P.createBuffer = function () { vivos++; return crea.call(this); }; P.deleteBuffer = function (b) { vivos--; return borra.call(this, b); };
      for (const [nombre, x] of [['nada', {}], ['short', { ropa: 'short' }], ['falda', { ropa: 'falda' }], ['capa', { ropa: 'capa' }], ['gorra', { cabeza: 'gorra' }]]) {
        CUMBRE_ROPA.usar(Object.assign({}, nada, x)); const caja = document.querySelector(c); CUMBRE_CUERPO.pon(caja, { v: Array(12).fill([1, 0.5, 0.2, 0]), t: 'x' }); con[nombre] = [0.35, 3.4].map(g => { CUMBRE_CUERPO.gira(g, true); return cv().toDataURL(); }).join();
      }
      P.createBuffer = crea; P.deleteBuffer = borra; return { iguales: ['short', 'falda', 'capa'].filter(n => con[n] === con.nada), gorra: con.gorra === con.nada, vivos };
    }, caja);
    const bien = { iguales: ['short', 'falda', 'capa'], gorra: false, vivos: 0 };
    await page.click('[data-tab=progress]'); await page.waitForTimeout(900); assert.deepEqual(await vistas('#cuerpo .cuerpo-caja'), bien, 'en Progreso');
    await page.click('[data-tab=plan]'); await page.locator('[data-start-session]:visible').click(); await page.click('#sm-duele'); await page.waitForSelector('.hoja canvas.c3'); assert.deepEqual(await vistas('.hoja .cuerpo-caja'), bien, 'al marcar dónde duele');
    await cerrar();
  }
  // Lo mismo con lo que pintan las propias pantallas: la capa guardada no aparece en Progreso.
  {
    const lienzo = async ropa => { const p = C.perfil('p1', { name: 'Ana' }); p.ketti = { ropa }; const { page, cerrar } = await C.abrir({ seed: { profiles: [p] }, tresD: true }); await page.click('[data-tab=progress]'); await page.waitForSelector('#cuerpo canvas'); await page.waitForTimeout(900); const r = await page.evaluate(() => { CUMBRE_CUERPO.gira(0.35, true); return document.querySelector('#cuerpo canvas').toDataURL(); }); await cerrar(); return r; };
    assert.equal(await lienzo('capa') === await lienzo('nada'), true, 'Progreso no pinta la capa');
  }
  // Lo que se gana (DEC-069): cerrado dice con qué medalla llega y no se pone; con la medalla, sí, y Sorpréndeme no lo toca antes.
  {
    const p = C.perfil('p1', { name: 'Ana' }), q = C.perfil('p2', { name: 'Luis' }); q.sessions = Array.from({ length: 10 }, (_, i) => ({ sessionId: 'z' + i, status: 'completada', date: `2026-11-${10 + i}`, dayIndex: 0, dayName: 'x', short: false, startedAt: 1, finishedAt: 2, setsDone: 3, setsTotal: 3 }));
    const { page, errores, cerrar } = await C.abrir({ seed: { profiles: [p, q], activeId: 'p1' }, tresD: true });
    await page.click('[data-tab=profiles]'); await page.click('#btn-vestir'); assert.equal(await page.locator('.cerrada').count(), 8); assert.match(await page.textContent('.vest-tit'), /Faltan 8 prendas/); assert.match(await page.textContent('[data-id=gato]'), /Con «10 entrenos»/);
    await page.click('[data-id=gato]'); await page.waitForFunction(() => /Llega con la medalla «10 entrenos»/.test(document.body.textContent)); assert.equal((await C.leer(page)).profiles[0].ketti, null); await foto(page, 'ropa-cerrada');
    await page.click('[data-tab=profiles]'); await page.click('.profile-item[data-id=p2] [data-act=open]'); await page.waitForTimeout(250); await page.click('[data-tab=profiles]'); await page.click('#btn-vestir'); assert.equal(await page.locator('.cerrada').count(), 7); await page.click('[data-id=gato]'); assert.equal((await C.leer(page)).profiles[1].ketti.cabeza, 'gato');
    assert.deepEqual(errores, []); await cerrar();
  }
  // Exportar e importar: la ropa vuelve, y un valor que no existe queda en el clásico.
  {
    const p = C.perfil('p1', { name: 'Ana' }); p.ketti = { piel: 'lila', color: 'verde', rasgo: 'pecas', cabeza: 'corona', lentes: 'sol', ropa: 'capa' };
    const { page, cerrar } = await C.abrir({ seed: { profiles: [p] } }), fs = require('fs'), archivo = require('path').join(require('os').tmpdir(), `ropa-${process.pid}.json`);
    await page.click('[data-tab=profiles]'); await page.click('#d-copia > summary'); const [d] = await Promise.all([page.waitForEvent('download'), page.click('#btn-export')]); await d.saveAs(archivo);
    const entra = async n => { await page.setInputFiles('#file-import', archivo); await page.waitForFunction(([k, x]) => JSON.parse(localStorage.getItem(k)).profiles.length === x, [C.CLAVE, n]); return (await C.leer(page)).profiles[n - 1].ketti; };
    assert.deepEqual(await entra(2), p.ketti); const j = JSON.parse(fs.readFileSync(archivo, 'utf8')); j.ketti = Object.assign({}, j.ketti, { cabeza: '"><img src=x onerror=alert(1)>' }); fs.writeFileSync(archivo, JSON.stringify(j));
    if (await page.locator('#d-copia').getAttribute('open') === null) await page.click('#d-copia > summary'); assert.deepEqual(await entra(3), Object.assign({}, p.ketti, { cabeza: 'nada' })); fs.unlinkSync(archivo); await cerrar();
  }
  // En un teléfono chico, el foco del teclado no queda debajo del probador.
  {
    const { page, cerrar } = await C.abrir({ seed: { profiles: [C.perfil('p1', { name: 'Ana' })] }, tresD: true }); await page.setViewportSize({ width: 320, height: 640 });
    await page.click('[data-tab=profiles]'); await page.click('#btn-vestir'); await page.waitForSelector('#probador canvas'); await page.focus('#btn-ropa-lista'); let tapados = 0;
    for (let i = 0; i < 39; i++) { await page.keyboard.press('Shift+Tab'); tapados += await page.evaluate(() => { const f = document.activeElement.getBoundingClientRect(), p = document.querySelector('#probador').getBoundingClientRect(); return document.activeElement.matches('.vest-op button, .vest-looks button') && f.top < p.bottom - 1 ? 1 : 0; }); }
    assert.equal(tapados, 0); await cerrar();
  }
  // Perder el 3D en pleno probador: queda el dibujo y se puede seguir.
  const { page, cerrar } = await C.abrir({ seed: { profiles: [C.perfil('p1', { name: 'Ana' })] }, tresD: true });
  await page.click('[data-tab=profiles]'); await page.click('#btn-vestir'); await page.waitForSelector('#probador canvas'); await page.evaluate(() => document.querySelector('#probador canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
  await page.waitForSelector('.probador.plano .comp'); await page.click('[data-look=heroe]'); assert.equal((await C.leer(page)).profiles[0].ketti.ropa, 'capa'); await cerrar();
  console.log('OK: vestuario de Ketti');
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
