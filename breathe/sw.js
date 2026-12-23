// Not 'tidal-': the old worker one folder up clears caches with that name.
const CACHE_NAME = 'breathe-v2';
const SHELL = [
  './',
  'index.html',
  'style.css',
  'app.js',
  'help.html',
  'anchor-audio.js',
  'manifest.webmanifest',
  '../books/install-steps.js',
  '../books/share.js',
  'icons/icon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/apple-touch-icon.png',
  'fonts/Fraunces-SemiBold.ttf',
  'fonts/Fraunces-SemiBoldItalic.ttf',
  'audio/breathe-in.mp3',
  'audio/hold.mp3',
  'audio/breathe-out.mp3',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k.startsWith('breathe-') && k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

// Pages, scripts and styles: network first (so updates arrive at once), cache when offline.
// Fonts, icons and sounds: cache first.
const FRESH = /\.(html|js|css|webmanifest)$|\/$/;

function networkFirst(req) {
  return new Promise((resolve) => {
    let done = false;
    const fallback = () => caches.match(req, { ignoreSearch: true }).then((c) => c || caches.match('index.html'));
    const timer = setTimeout(() => { fallback().then((c) => { if (!done && c) { done = true; resolve(c); } }); }, 4000);
    fetch(req, { cache: 'no-cache' }).then((res) => {
      clearTimeout(timer);
      if (res && res.status === 200) { const copy = res.clone(); caches.open(CACHE_NAME).then((c) => c.put(req, copy)); }
      if (!done) { done = true; resolve(res); }
    }).catch(() => { clearTimeout(timer); fallback().then((c) => { if (!done) { done = true; resolve(c || Response.error()); } }); });
  });
}

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  if (event.request.mode === 'navigate' || FRESH.test(url.pathname)) { event.respondWith(networkFirst(event.request)); return; }
  event.respondWith(
    caches.match(event.request).then((cached) => cached || fetch(event.request).then((response) => {
      if (response && response.status === 200) { const copy = response.clone(); caches.open(CACHE_NAME).then((c) => c.put(event.request, copy)); }
      return response;
    }))
  );
});
