const CACHE = 'max-v3';
const PRECACHE = ['/m/', '/m/manifest.json', '/m/icon-192.png', '/m/icon-512.png'];

// Install: cache the app shell immediately
self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(
    caches.open(CACHE).then(c => c.addAll(PRECACHE).catch(() => {}))
  );
});

// Activate: take control immediately, delete old caches
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Fetch strategy:
// - HTML (navigation): network first so the app always picks up new versions,
//   fall back to cache for offline
// - Assets (JS/CSS with hash in name): cache first — Vite content-hashes them
//   so new deploys get new filenames automatically
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);

  // Only handle same-origin requests under /m/
  if (url.origin !== self.location.origin) return;
  if (!url.pathname.startsWith('/m')) return;

  // API calls: always network, never cache
  if (url.pathname.startsWith('/api')) return;

  const isNav    = e.request.mode === 'navigate';
  const isAsset  = url.pathname.includes('/assets/');

  if (isNav) {
    // Network first for HTML — gets updates, falls back offline
    e.respondWith(
      fetch(e.request)
        .then(res => {
          const clone = res.clone();
          caches.open(CACHE).then(c => c.put(e.request, clone));
          return res;
        })
        .catch(() => caches.match(e.request).then(r => r || caches.match('/m/')))
    );
  } else if (isAsset) {
    // Cache first for hashed assets — they never change, so this is safe
    e.respondWith(
      caches.match(e.request).then(cached => {
        if (cached) return cached;
        return fetch(e.request).then(res => {
          const clone = res.clone();
          caches.open(CACHE).then(c => c.put(e.request, clone));
          return res;
        });
      })
    );
  }
  // Everything else: let browser handle normally
});

// Tell all open tabs to reload when a new SW takes over
self.addEventListener('message', e => {
  if (e.data === 'SKIP_WAITING') self.skipWaiting();
});
