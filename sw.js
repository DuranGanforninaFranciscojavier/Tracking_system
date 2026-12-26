const CACHE_NAME = 'tracking-system-v3-ts03';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon.svg',
  './css/tokens.css',
  './css/layout.css',
  './css/components.css',
  './js/main.js',
  './js/schema.js',
  './js/projections.js',
  './js/migrate.js',
  './js/store-io.js',
  './js/store.js',
  './js/sync.js',
  './js/utils/time.js',
  './js/utils/curves.js',
  './js/catalogs/axes-tags.js',
  './js/catalogs/habits.js',
  './js/catalogs/templates.js',
  './js/views/buenos-dias.js',
  './js/views/timeline.js',
  './js/views/emocional.js',
  './js/views/ficha.js',
  './js/views/ajustes.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(event.request)
      .then((res) => {
        if (res && res.status === 200) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return res;
      })
      .catch(() => caches.match(event.request))
  );
});
