// Keeps the page, the rules and the typeface on the device, so the chapter works with no connection.
const STORE = 'offline-reader-1';
self.addEventListener('install', e => e.waitUntil(caches.open(STORE).then(c => c.addAll(['./', './reader.mjs'])).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request).then(r => { const copy = r.clone(); caches.open(STORE).then(c => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
