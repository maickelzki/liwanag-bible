// Keeps Light Bible on the device when it is opened as a website, so it opens and reads without internet.
// Files are served from the device first and refreshed in the background, so a new version shows on the next visit.
// Downloaded Bibles live in the app's own storage (IndexedDB), not here.
const CACHE = 'light-bible-app';
const FILES = [
  './',
  'css/app.css',
  'data/catalog.json',
  'data/kjv.json',
  'fonts/atkinson-hyperlegible-latin-400-normal.woff2',
  'fonts/atkinson-hyperlegible-latin-700-normal.woff2',
  'fonts/atkinson-hyperlegible-latin-ext-400-normal.woff2',
  'fonts/atkinson-hyperlegible-latin-ext-700-normal.woff2',
  'fonts/literata-latin-400-normal.woff2',
  'fonts/literata-latin-600-normal.woff2',
  'fonts/literata-latin-ext-400-normal.woff2',
  'fonts/literata-latin-ext-600-normal.woff2',
  'icon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'index.html',
  'js/app.js',
  'js/commentary.js',
  'js/convert.js',
  'js/i18n.js',
  'js/picture.js',
  'js/plan.js',
  'js/store.js',
  'js/tts.js',
  'manifest.webmanifest',
  'privacy.html'
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => { e.waitUntil(self.clients.claim()); });
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(req, { ignoreSearch: true });
    const fresh = fetch(req).then(r => { if (r && r.ok) c.put(req, r.clone()); return r; }).catch(() => null);
    if (hit) { e.waitUntil(fresh); return hit; }
    return (await fresh) || (req.mode === 'navigate' ? c.match('./') : Response.error());
  }));
});
