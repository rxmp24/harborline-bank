const CACHE_NAME = 'harborline-shell-v21';
const APP_SHELL = [
  './',
  './index.html',
  './styles.css?v=21',
  './app.js?v=21',
  './manifest.webmanifest?v=21',
  './apple-touch-icon.png',
  './icons/hb-plane-180.png',
  './icons/hb-plane-192.png',
  './icons/hb-plane-512.png',
  './icons/hb-plane-maskable-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.all(
        APP_SHELL.map((u) =>
          fetch(new Request(u, { cache: 'reload' }))
            .then((res) => (res.ok ? cache.put(u, res) : null))
            .catch(() => null)
        )
      )
    )
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Never cache Supabase API/Auth/Edge Function requests
  if (url.hostname.endsWith('.supabase.co')) return;

  // Network-first with HTTP cache revalidation for all same-origin app assets
  if (url.origin === self.location.origin) {
    event.respondWith(
      fetch(req, { cache: 'no-cache' })
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            const key = req.mode === 'navigate' ? './index.html' : req;
            caches.open(CACHE_NAME).then((c) => c.put(key, copy));
          }
          return res;
        })
        .catch(() =>
          caches.match(req.mode === 'navigate' ? './index.html' : req)
        )
    );
  }
});
