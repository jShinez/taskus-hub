/* TaskUs Hub service worker. It does one thing: when there is no internet, show a friendly offline page
   instead of the browser's error. It never stores client data, pages or API answers on the device. */
'use strict';
const CACHE = 'taskus-hub-offline-v1';
const KEEP = ['/offline.html', '/icon-192.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(KEEP)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || req.mode !== 'navigate') return; // everything else goes straight to the network
  e.respondWith(fetch(req).catch(() => caches.match('/offline.html')));
});
