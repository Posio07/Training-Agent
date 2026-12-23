/* Publicar una versión nueva no mezcla archivos de dos versiones. Sirve la app como GitHub Pages (cada archivo reusable por 10 minutos), publica un cambio
 * en index.html y en app.js, y comprueba que al abrir llegan los dos, y que al reabrir sin red no se mezclan, aunque la conexión se haya cortado a mitad.
 * Uso: NODE_PATH=$(npm root -g) node ifbb-pro-agent/tests/e2e-actualizacion.js */
const assert = require('node:assert/strict');
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { chromium } = require('playwright');
const { RAIZ } = require('./e2e-comun.js');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2' };

(async () => {
  let version = 1, swListo = true; // `swListo`: si el service worker de la versión nueva ya se puede bajar
  const server = http.createServer((req, res) => {
    const p = decodeURIComponent(req.url.split('?')[0]), f = path.join(RAIZ, p === '/' ? 'index.html' : p);
    if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
    if (p === '/sw.js' && !swListo) { res.writeHead(503); return res.end(); }
    let cuerpo = fs.readFileSync(f);
    if (p === '/' || p === '/index.html') cuerpo = String(cuerpo).replace('<html ', `<html data-pagina="${version}" `).replace(/\?v=\d+/g, `?v=${version}`);
    if (p === '/js/app.js') cuerpo = `window.__codigo = ${version};\n${cuerpo}`;
    if (p === '/sw.js') cuerpo = String(cuerpo).replace(/ifbb-agent-v\d+/, `ifbb-agent-prueba-${version}`);
    const etag = `"${version}-${p}"`, cab = { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'max-age=600', ETag: etag };
    if (req.headers['if-none-match'] === etag) { res.writeHead(304, cab); return res.end(); }
    res.writeHead(200, cab); res.end(cuerpo);
  });
  await new Promise(r => server.listen(0, r));
  const puerto = server.address().port, base = `http://localhost:${puerto}/`, carpeta = fs.mkdtempSync(path.join(os.tmpdir(), 'actualizacion-'));
  let ctx, page;
  const abrirNavegador = async () => { ctx = await chromium.launchPersistentContext(carpeta); page = await ctx.newPage(); };
  const apagar = () => new Promise(r => { server.closeAllConnections(); server.close(r); }), prender = () => new Promise(r => server.listen(puerto, r));
  const ver = () => page.evaluate(() => [Number(document.documentElement.dataset.pagina), window.__codigo, document.querySelectorAll('.tab').length]);
  // Cierra el navegador, apaga el servidor y vuelve a abrir la app: solo queda lo que guardó el service worker.
  const reabrirSinRed = async () => { await ctx.close(); await apagar(); await abrirNavegador(); await page.goto(base); await page.waitForSelector('.tab.active'); const v = await ver(); await ctx.close(); await prender(); await abrirNavegador(); return v; };

  await abrirNavegador();
  await page.goto(base, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => navigator.serviceWorker.controller);
  assert.deepEqual(await reabrirSinRed(), [1, 1, 4], 'después de una sola visita abre sin red');
  await page.goto(base, { waitUntil: 'networkidle' });

  // Se publica la 2, pero la red se corta antes de que se instale su service worker.
  version = 2; swListo = false;
  await page.goto('about:blank'); await page.goto(base, { waitUntil: 'networkidle' });
  assert.deepEqual(await ver(), [2, 2, 4], 'la página y el código son de la misma versión');
  assert.deepEqual(await reabrirSinRed(), [2, 2, 4], 'sin red y con el service worker anterior tampoco se mezclan');

  // Y ahora con el suyo: queda solo la caché de la 2, bajada del servidor y no de una copia vieja.
  swListo = true;
  await page.goto(base, { waitUntil: 'networkidle' });
  const precargado = () => page.evaluate(async () => { const r = (await caches.keys()).join() === 'ifbb-agent-prueba-2' && await caches.match('./js/app.js'); return r ? (await r.text()).slice(0, 40) : ''; });
  let codigo = ''; for (let n = 0; n < 50 && !codigo; n++) { await page.waitForTimeout(200); codigo = await precargado(); }
  assert.match(codigo, /__codigo = 2;/);
  assert.deepEqual(await reabrirSinRed(), [2, 2, 4]);
  await ctx.close(); await apagar(); fs.rmSync(carpeta, { recursive: true, force: true });
  console.log('e2e actualización sin mezclar versiones: OK');
})().catch(e => { console.error(e); process.exit(1); });
