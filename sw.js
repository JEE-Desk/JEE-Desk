/* JEE DESK service worker: app-shell cache (offline-first) + runtime cache for optional OCR assets.
   User data lives in IndexedDB and is never touched by cache versioning, so updates never delete data. */
const VER = 'jd-v1';
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'css/app.css',
  'js/db.js', 'js/syllabus.js', 'js/util.js', 'js/engine.js', 'js/v_home.js', 'js/v_syllabus.js', 'js/v_mocks.js',
  'js/v_study.js', 'js/v_more1.js', 'js/v_more2.js', 'js/app.js',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(VER).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VER && k !== 'jd-ocr').map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (u.origin === location.origin) {
    e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(hit => hit || fetch(e.request).then(r => {
      const copy = r.clone(); caches.open(VER).then(c => c.put(e.request, copy)); return r;
    }).catch(() => caches.match('index.html'))));
  } else if (/jsdelivr|projectnaptha|unpkg/.test(u.host)) { // optional OCR files: cache after first online use
    e.respondWith(caches.open('jd-ocr').then(c => c.match(e.request).then(hit => hit || fetch(e.request).then(r => { c.put(e.request, r.clone()); return r; }))));
  }
});
