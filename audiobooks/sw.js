// Lighthouse Audiobooks service worker
const SHELL_CACHE = 'lh-shell-v12';
const AUDIO_CACHE = 'lh-audio-v1';
const SHELL = ['./', 'index.html', 'style.css', 'app.js', 'books.js', 'manifest.webmanifest',
  'img/cover1.jpg', 'img/cover2.jpg', 'img/cover3.jpg', 'img/icon192.png', 'img/icon512.png', 'img/apple-touch-icon.png',
  '../books/install-steps.js', '../books/share.js', '../fonts/Fraunces-SemiBold.ttf'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(SHELL_CACHE).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('lh-shell-') && k !== SHELL_CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

async function audioResponse(req) {
  const url = req.url.split('#')[0];
  const cache = await caches.open(AUDIO_CACHE);
  const hit = await cache.match(url);
  if (!hit) return fetch(req);
  const range = req.headers.get('range');
  if (!range) return hit;
  const buf = await hit.arrayBuffer();
  const size = buf.byteLength;
  const m = /bytes=(\d*)-(\d*)/.exec(range) || [];
  let start = m[1] ? parseInt(m[1], 10) : 0;
  let end = m[2] ? parseInt(m[2], 10) : size - 1;
  if (!m[1] && m[2]) { start = size - parseInt(m[2], 10); end = size - 1; }
  end = Math.min(end, size - 1);
  if (start >= size || start > end) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
  return new Response(buf.slice(start, end + 1), {
    status: 206,
    headers: { 'Content-Type': 'audio/mpeg', 'Content-Range': `bytes ${start}-${end}/${size}`, 'Content-Length': String(end - start + 1), 'Accept-Ranges': 'bytes' },
  });
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.includes('/audiobooks/audio/')) { e.respondWith(audioResponse(req)); return; }
  // App shell: network first (so updates arrive), cache when offline
  e.respondWith(
    Promise.race([fetch(req, { cache: 'no-cache' }), new Promise((_, no) => setTimeout(() => no(new Error('slow')), 4000))]).then((res) => {
      if (res && res.status === 200) { const copy = res.clone(); caches.open(SHELL_CACHE).then((c) => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req).then((r) => r || caches.match('index.html')))
  );
});
