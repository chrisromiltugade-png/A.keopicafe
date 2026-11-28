const CACHE_NAME = 'akeopi-pos-v50';
const APP_SHELL = [
  './A.keopicafePOS.html',
  './tailwind.build.css',
  './customer.html',
  './manifest.webmanifest',
  './icon.png',
  './A-keopicafe-logo.jpg'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache =>
      Promise.all(APP_SHELL.map(url => cache.add(url).catch(() => null)))
    )
  );
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key)))
    )
  );
  self.clients.claim();
});

// Stale-while-revalidate: serve cached files instantly, refresh in background.
// This keeps app opens fast even on weak mobile signal.
function isCacheable(request) {
  if (request.method !== 'GET') return false;
  const dest = request.destination;
  // Note: fonts are CORS requests; opaque cached responses cannot satisfy
  // them, so let the browser's own HTTP cache handle font files.
  if (dest === 'document' || dest === 'script' || dest === 'style' || dest === 'image') return true;
  try {
    return new URL(request.url).origin === self.location.origin;
  } catch (e) {
    return false;
  }
}

self.addEventListener('fetch', event => {
  const request = event.request;
  if (!isCacheable(request)) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(request);

    const network = fetch(request)
      .then(response => {
        if (response && (response.ok || response.type === 'opaque')) {
          cache.put(request, response.clone()).catch(() => {});
        }
        return response;
      })
      .catch(() => null);

    if (cached) {
      event.waitUntil(network);
      return cached;
    }

    const response = await network;
    if (response) return response;

    if (request.mode === 'navigate') {
      const fallback = await cache.match('./A.keopicafePOS.html');
      if (fallback) return fallback;
    }
    return new Response('Offline', { status: 503, headers: { 'Content-Type': 'text/plain' } });
  })());
});