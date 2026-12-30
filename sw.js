// Bèt Kwizz — hors connexion. Augmenter VERSION à chaque modification du code.
const VERSION = 'bet-app-v11';
const MEDIA = 'bet-media-v1';
const SHELL = ['./', 'index.html', 'css/style.css', 'js/app.js', 'data/especes.csv', 'data/carte.json', 'data/ambiances.csv', 'data/g/avec-photo.json', 'data/photo_pres.json', 'manifest.webmanifest',
  'assets/icon-192.png', 'assets/logo-blanc.svg',
  'assets/fonts/nunito-latin-400-normal.woff2', 'assets/fonts/nunito-latin-600-normal.woff2', 'assets/fonts/nunito-latin-700-normal.woff2',
  'assets/fonts/nunito-latin-800-normal.woff2', 'assets/fonts/nunito-latin-800-italic.woff2', 'assets/fonts/barlow-condensed-latin-700-normal.woff2'];
const MEDIA_HOST = /inaturalist-open-data\.s3\.amazonaws\.com|static\.inaturalist\.org|xeno-canto\.org|nicolasburnel\.github\.io\/(krapo|skwamat)/;
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION && k !== MEDIA).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || e.request.headers.has('range')) return;
  const url = new URL(e.request.url);
  if (MEDIA_HOST.test(url.host + url.pathname) && !/\.mp3$/.test(url.pathname)) {
    e.respondWith(caches.open(MEDIA).then(c => c.match(e.request).then(hit => hit || fetch(e.request).then(r => { if (r.ok || r.type === 'opaque') c.put(e.request, r.clone()); return r; }))));
    return;
  }
  if (url.origin !== location.origin) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(hit => hit || caches.match('index.html'))));
});
