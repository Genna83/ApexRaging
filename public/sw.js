const CACHE_NAME = 'apex-racing-v6';
const SHELL_URLS = ['./manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png'];

function getScopePath() {
  return new URL(self.registration.scope).pathname;
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_URLS)).then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  const scopePath = getScopePath();
  const relPath = url.pathname.startsWith(scopePath)
    ? url.pathname.slice(scopePath.length)
    : url.pathname.replace(/^\//, '');
  const indexCacheKey = new URL('./', self.registration.scope).href;

  // Always fetch fresh HTML bypassing browser HTTP cache so mobile/PWA updates immediately
  if (request.mode === 'navigate' || relPath === '' || relPath === 'index.html') {
    event.respondWith(
      fetch(new Request(request, { cache: 'no-store' }))
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.put(indexCacheKey, copy)));
          }
          return res;
        })
        .catch(async () => (await caches.match(indexCacheKey)) || new Response('Offline', { status: 503 })),
    );
    return;
  }

  // Immutable content-hashed Vite bundles (assets/*): cache-first
  if (relPath.startsWith('assets/')) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((res) => {
            if (res && res.status === 200) {
              const copy = res.clone();
              event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)));
            }
            return res;
          }),
      ),
    );
    return;
  }

  // Unhashed static media (textures/*, icons/*): stale-while-revalidate so updates propagate without manual cache bumps
  if (relPath.startsWith('textures/') || relPath.startsWith('icons/')) {
    event.respondWith(
      caches.match(request).then((cached) => {
        const networkPromise = fetch(request)
          .then((res) => {
            if (res && res.status === 200) {
              const copy = res.clone();
              event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)));
            }
            return res;
          })
          .catch(() => cached || new Response('Offline', { status: 503 }));

        if (cached) {
          event.waitUntil(networkPromise);
          return cached;
        }
        return networkPromise;
      }),
    );
    return;
  }

  // Everything else (manifest, etc.): network-first without stale HTTP cache
  event.respondWith(
    fetch(new Request(request, { cache: 'no-cache' })).catch(
      async () => (await caches.match(request)) || new Response('Offline', { status: 503 }),
    ),
  );
});
