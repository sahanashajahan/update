const CACHE_NAME = 'stitchora-shell-v1';
const CORE_ASSETS = [
  './index.html',
  './manifest.json',
  './style.css',
  './supabase-config.js',
  './utils.js',
  './auth.js',
  './app.js',
  './lookbook-admin.js',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(CORE_ASSETS.map(asset => new URL(asset, self.registration.scope))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(cacheNames => Promise.all(
        cacheNames
          .filter(cacheName => cacheName.startsWith('stitchora-shell-') && cacheName !== CACHE_NAME)
          .map(cacheName => caches.delete(cacheName))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const requestUrl = new URL(request.url);

  if (request.method !== 'GET' || requestUrl.origin !== self.location.origin) return;

  const scopeUrl = new URL(self.registration.scope);
  const assetUrl = asset => new URL(asset, scopeUrl);
  const indexUrl = assetUrl('./index.html');
  const isCoreAsset = CORE_ASSETS.some(asset => assetUrl(asset).pathname === requestUrl.pathname);
  const isAppNavigation = request.mode === 'navigate' &&
    (requestUrl.pathname === scopeUrl.pathname || requestUrl.pathname === indexUrl.pathname);

  if (isAppNavigation) {
    event.respondWith(
      fetch(request).then(async response => {
        if (response.ok) {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(indexUrl, response.clone());
        }
        return response;
      }).catch(async () => {
        const cachedIndex = await caches.match(indexUrl);
        return cachedIndex || Response.error();
      })
    );
    return;
  }

  if (!isCoreAsset) return;

  event.respondWith(
    caches.match(request).then(cachedResponse => {
      if (cachedResponse) return cachedResponse;
      return fetch(request).then(async response => {
        if (response.ok) {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(request, response.clone());
        }
        return response;
      });
    })
  );
});
