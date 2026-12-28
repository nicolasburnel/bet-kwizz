/* Batracanto — tout est mis en cache au premier chargement pour marcher hors connexion. */
const VERSION = 'batracanto-v3';
const CORE = ['./', 'index.html', 'css/style.css?v=3', 'js/app.js?v=3', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png',
  'data/especes.json', 'model/clf.json', 'model/embed.tflite', 'vendor/litert/index.js',
  'vendor/litert/wasm/litert_wasm_internal.js', 'vendor/litert/wasm/litert_wasm_internal.wasm',
  'vendor/litert/wasm/litert_wasm_compat_internal.js', 'vendor/litert/wasm/litert_wasm_compat_internal.wasm'];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(CORE)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('batracanto-') && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET') return;
  const big = /\.(tflite|wasm)$/.test(u.pathname);
  e.respondWith(caches.open(VERSION).then(async c => {
    const hit = (await c.match(e.request, { ignoreSearch: big })) || (await caches.open('batramedia').then(m => m.match(e.request)));
    if (hit && (big || /inaturalist-open-data|\/sons\//.test(u.href))) return hit;   // modèle, moteur, photos et chants : depuis le cache                         // modèle et moteur : toujours depuis le cache
    try {
      const r = await fetch(e.request, { cache: 'no-cache' });
      if (r.ok && r.type !== 'opaque' && (u.origin === location.origin || u.hostname.endsWith('inaturalist-open-data.s3.amazonaws.com'))) c.put(e.request, r.clone());
      return r;
    } catch (err) { if (hit) return hit; throw err; }
  }));
});
