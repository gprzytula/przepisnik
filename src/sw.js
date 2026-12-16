/*
 * The service worker that keeps the app working offline. The build puts
 * `const FILES = { path: hash }` above this code and writes it to dist/sw.js,
 * so any changed file also changes sw.js, which is how the phone notices.
 */
const CACHE = 'przepisnik';
const base = new URL('./', self.location).pathname;

// The hash in the key lets an old and a new version sit side by side.
const keys = new Map(
  Object.entries(FILES).map(([path, hash]) => [base + path, `${base}${path}?v=${hash}`]),
);

// Downloads only what has changed. If one file fails, the old version stays.
self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      await Promise.all(
        [...keys.values()].map(async (key) => {
          if (!(await cache.match(key))) await cache.add(new Request(key, { cache: 'reload' }));
        }),
      );
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      const wanted = new Set([...keys.values()].map((key) => new URL(key, self.location).href));
      for (const request of await cache.keys()) {
        if (!wanted.has(request.url)) await cache.delete(request);
      }
      await self.clients.claim();
    })(),
  );
});

// The page asks to update when "refresh" is tapped, and how much is saved.
self.addEventListener('message', (event) => {
  if (event.data === 'update') self.skipWaiting();
  if (event.data !== 'status') return;
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      const found = await Promise.all([...keys.values()].map((key) => cache.match(key)));
      event.ports[0].postMessage({ saved: found.filter(Boolean).length, total: keys.size });
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  // A page address may come without its final slash.
  const key = keys.get(url.pathname) ?? keys.get(`${url.pathname}/`);
  if (!key) return;

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      return (await cache.match(key)) ?? fetch(request);
    })(),
  );
});
