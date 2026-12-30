/* Service worker: precarga todos los recursos para que la app funcione sin conexión.
 * Sube CACHE_VERSION en cada despliegue para invalidar la caché antigua, y con él los `?v=` de index.html. */
const CACHE_VERSION = 'ifbb-agent-v62';
// Los dibujos de las guías (DEC-059) y las medallas grandes (DEC-060) se guardan aparte: pesan unos 14 MB y actualizar la app no obliga a bajarlos otra vez. El nombre es el de `pantallas/guia.js`.
const GUIAS = 'cumbre-guias-1';
const ASSETS = [
  './',
  './index.html',
  './css/fuentes.css',
  './css/tokens.css',
  './css/styles.css',
  './css/cumbre.css',
  './fonts/BigShouldersDisplay-wght.woff2',
  './fonts/SourceSans3VF-Upright.ttf.woff2',
  './js/exerciseMuscles.js',
  './js/perfilArticular.js',
  './js/knowledge.js',
  './js/engine.js',
  './js/peso.js',
  './js/ajusteDieta.js',
  './js/alimentos.js',
  './js/comidas.js',
  './js/diario.js',
  './js/medidas.js',
  './js/iconosAlimentos.js',
  './js/pantallaComidas.js',
  './js/sessionStore.js',
  './js/core-v2/registro.js',
  './js/core-v2/perfilArticularVariantes.js',
  './js/core-v2/catalogo.js',
  './js/guias.js',
  './js/core-v2/reparto.js',
  './js/core-v2/plan.js',
  './js/core-v2/exclusiones.js',
  './js/core-v2/almacen.js',
  './js/core-v2/aviso.js',
  './js/core-v2/cierre.js',
  './js/core-v2/sesion.js',
  './js/core-v2/dolor.js',
  './js/core-v2/descarga.js',
  './js/core-v2/progresion.js',
  './js/core-v2/textos.js',
  './js/core-v2/cardio.js',
  './js/logros.js',
  './js/cumbre/ropa.js',
  './js/cumbre/ropa3d.js',
  './js/cumbre/companero.js',
  './js/cumbre/montana.js',
  './js/cumbre/mundo.js',
  './js/cumbre/cuerpoDatos.js',
  './js/cumbre/cuerpo.js',
  './js/cumbre/lugares.js',
  './js/cumbre/escenas.js',
  './js/core-v2/pantallas/comun.js',
  './js/core-v2/pantallas/editor.js',
  './js/core-v2/pantallas/logros.js',
  './js/core-v2/pantallas/vestuario.js',
  './js/core-v2/pantallas/guia.js',
  './js/core-v2/pantallas/tutorial.js',
  './js/core-v2/pantallas/perfil.js',
  './js/core-v2/pantallas/entreno.js',
  './js/core-v2/pantallas/sesion.js',
  './js/core-v2/pantallas/progreso.js',
  './js/core-v2/pantallas/dolorDiario.js',
  './js/core-v2/pantallas/montaje.js',
  './js/app.js',
  './manifest.webmanifest',
  './iconos/alimentos.webp',
  './iconos/ropa.webp',
  './iconos/pesa.webp',
  './iconos/cima.webp',
  './iconos/olla.webp',
  './iconos/mochila.webp',
  './iconos/medallas.webp',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_VERSION).then(c => c.addAll(ASSETS.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE_VERSION && k !== GUIAS).map(k => caches.delete(k)))).then(() => self.clients.claim())
  );
});

// Red primero: si hay conexión, siempre se sirve y se guarda la versión más
// reciente (evita quedarse "una visita atrás" como pasaba con cache-first).
// Sin conexión, cae a lo último guardado.
// `no-cache`: el servidor deja que el navegador reuse cada archivo por 10 minutos sin preguntar. Al
// publicar, eso mezclaba el index nuevo con el código viejo y la app abría en blanco.
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  // Un dibujo de guía o de medalla no cambia: primero el guardado, y el que se baja queda guardado.
  if (url.origin === self.location.origin && /\/(guia|medallas)\//.test(url.pathname)) {
    event.respondWith(caches.open(GUIAS).then(async c => {
      const ya = await c.match(event.request);
      if (ya) return ya;
      const res = await fetch(event.request);
      if (res.ok) await c.put(event.request, res.clone()).catch(() => {}); // sin espacio para guardarlo, igual se ve
      return res;
    }));
    return;
  }
  event.respondWith(
    fetch(event.request, { cache: 'no-cache' }).then(res => {
      if (res && res.ok && url.origin === self.location.origin) {
        const copy = res.clone();
        caches.open(CACHE_VERSION).then(c => c.put(event.request, copy));
      }
      return res;
    }).catch(async () => (await caches.match(event.request)) || caches.match(event.request, { ignoreSearch: true })) // primero la versión que pide la página; la precarga guarda sin `?v=`
  );
});
