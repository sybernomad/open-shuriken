// Service worker: precaches the whole game so it runs offline once installed.
// Bump VERSION whenever you deploy changes so clients pick up the new files.
const VERSION = 'v5';
const CACHE = `open-shuriken-${VERSION}`;

const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/style.css',
  './vendor/three.module.min.js',
  './js/main.js',
  './js/game.js',
  './js/world.js',
  './js/input.js',
  './js/blades.js',
  './js/obstacles.js',
  './js/themes.js',
  './js/chasms.js',
  './js/challenges.js',
  './js/weather.js',
  './js/projectiles.js',
  './js/slicer.js',
  './js/debris.js',
  './js/enemies.js',
  './js/weapons.js',
  './js/levels.js',
  './js/progress.js',
  './js/fx.js',
  './js/audio.js',
  './js/ui.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/maskable-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('open-shuriken-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Cache-first for speed/offline, while refreshing the cache in the background.
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const cached = await cache.match(req, { ignoreSearch: true });
      const network = fetch(req)
        .then((res) => { if (res.ok) cache.put(req, res.clone()); return res; })
        .catch(() => cached);
      return cached || network;
    }),
  );
});
