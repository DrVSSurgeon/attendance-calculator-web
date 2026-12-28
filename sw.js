const CACHE_NAME = 'attendance-pwa-v2.3.28-255-my7wuw0r';

function isUncachedConfigOrApiRequest(url) {
  const path = url.pathname || '';
  return (
    /\/(?:manifest|catalog)\.json$/i.test(path) ||
    /\/batches\/[^/]+\.json$/i.test(path) ||
    path.includes('/api/')
  );
}

self.addEventListener('install', event => {
  self.skipWaiting();
  const precacheUrls = [
    './',
    './index.html',
    './manifest.webmanifest',
    './apple-touch-icon.png',
    './favicon.svg'
  ];
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache =>
      Promise.all(
        precacheUrls.map(url =>
          cache.add(new Request(url, { cache: 'reload' })).catch(() => {})
        )
      )
    )
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches
      .keys()
      .then(keys =>
        Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // Never serve stale Service Worker cache for remote/local batch JSONs, manifests, or API requests
  if (isUncachedConfigOrApiRequest(url)) {
    event.respondWith(fetch(req, { cache: 'no-store' }));
    return;
  }

  if (url.origin !== self.location.origin) {
    return;
  }

  // Always network-first for HTML navigations so GitHub Pages updates land immediately
  if (req.mode === 'navigate' || url.pathname.endsWith('.html') || url.pathname.endsWith('/')) {
    event.respondWith(
      fetch(req, { cache: 'no-store' })
        .then(res => {
          if (res.ok && res.type === 'basic') {
            const copy = res.clone();
            caches.open(CACHE_NAME).then(c => c.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(req).then(cached => cached || caches.match('./index.html')))
    );
    return;
  }

  // Cache-first strictly for Vite content-hashed assets & icons
  event.respondWith(
    caches.match(req).then(cached => {
      if (cached) return cached;
      return fetch(req).then(res => {
        if (res.ok && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE_NAME).then(c => c.put(req, copy)).catch(() => {});
        }
        return res;
      });
    })
  );
});
