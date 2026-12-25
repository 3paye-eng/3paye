// Cache only the public offline screen and app icon. Never cache account or CRM traffic.
const prefix = '3paye-offline-';
const cacheName = prefix + '1';
const offline = '/offline.html';
const icon = '/icons/app-192.png';

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll([offline, icon])).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith(prefix) && name !== cacheName) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || req.headers.has('Authorization')) return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (req.mode === 'navigate' && url.pathname === '/') {
    event.respondWith(fetch(req).catch(() => caches.match(offline, {cacheName})));
  } else if (url.pathname === icon && !url.search) {
    event.respondWith(caches.match(icon, {cacheName}).then(res => res || fetch(req)));
  }
});
