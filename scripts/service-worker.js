/* Keeps a copy of the site on the phone, so that Lucina opens without a
   connection. scripts/build-web.mjs fills in the two values below. It holds
   only the app itself: what the family logs is in the browser's database. */
const CACHE = 'lucina-__VERSION__';
const FILES = __FILES__;

// These names change with their content, so what the page has just loaded can be used again.
const fixed = (url) => url.startsWith('/_expo/static/');

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(FILES.map((url) => new Request(url, { cache: fixed(url) ? 'default' : 'reload' })))),
  );
});

// A new version waits, because an open page still loads pieces of the old one.
// The page says when it is a good moment; see src/features/website/pinning.web.ts.
self.addEventListener('message', (event) => {
  if (event.data === 'use-new-version') self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((name) => name !== CACHE).map((name) => caches.delete(name))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  // The server for sharing and everything that is not part of the site go straight to the network.
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  // Every address inside the app is the same page.
  const wanted = request.mode === 'navigate' ? '/' : request;
  event.respondWith(caches.match(wanted, { cacheName: CACHE }).then((copy) => copy ?? fetch(request)));
});
