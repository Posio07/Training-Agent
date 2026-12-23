/* Publicar una versión nueva no mezcla archivos de dos versiones. Sirve la app como GitHub Pages (cada archivo reusable por 10 minutos), publica un cambio
 * en index.html y en app.js, y comprueba que al recargar llegan los dos, y que sin conexión también queda la versión nueva completa.
 * Uso: NODE_PATH=$(npm root -g) node ifbb-pro-agent/tests/e2e-actualizacion.js */
const assert = require('node:assert/strict');
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const { RAIZ } = require('./e2e-comun.js');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2' };

(async () => {
  let version = 1;
  const server = http.createServer((req, res) => {
    const p = decodeURIComponent(req.url.split('?')[0]), f = path.join(RAIZ, p === '/' ? 'index.html' : p);
    if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
    let cuerpo = fs.readFileSync(f);
    if (p === '/' || p === '/index.html') cuerpo = String(cuerpo).replace('<html ', `<html data-pagina="${version}" `).replace(/\?v=\d+/g, `?v=${version}`);
    if (p === '/js/app.js') cuerpo = `window.__codigo = ${version};\n${cuerpo}`;
    if (p === '/sw.js') cuerpo = String(cuerpo).replace(/ifbb-agent-v\d+/, `ifbb-agent-prueba-${version}`);
    const etag = `"${version}-${p}"`, cab = { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'max-age=600', ETag: etag };
    if (req.headers['if-none-match'] === etag) { res.writeHead(304, cab); return res.end(); }
    res.writeHead(200, cab); res.end(cuerpo);
  });
  await new Promise(r => server.listen(0, r));
  const browser = await chromium.launch(), ctx = await browser.newContext(), page = await ctx.newPage(), base = `http://localhost:${server.address().port}/`;
  const ver = () => page.evaluate(() => [Number(document.documentElement.dataset.pagina), window.__codigo]);
  await page.goto(base, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => navigator.serviceWorker.controller);
  await page.reload({ waitUntil: 'networkidle' });
  assert.deepEqual(await ver(), [1, 1]);
  version = 2; // se publica
  await page.goto('about:blank'); await page.goto(base, { waitUntil: 'networkidle' });
  assert.deepEqual(await ver(), [2, 2], 'la página y el código son de la misma versión');
  await page.waitForFunction(async () => (await caches.keys()).join() === 'ifbb-agent-prueba-2');
  await ctx.setOffline(true); await page.reload(); await page.waitForSelector('.tab');
  assert.deepEqual(await ver(), [2, 2], 'sin conexión queda la versión nueva completa');
  await browser.close(); server.close();
  console.log('e2e actualización sin mezclar versiones: OK');
})().catch(e => { console.error(e); process.exit(1); });
