// Service worker for the written books, shared by the sw.js in each book's folder. It is only started once a book
// is on someone's home screen, and saves the book there so it opens without internet.
// The sw.js sets BOOKS (keys of BOOK_FILES) and PAGES (that folder's own files) first.
self.window = self; // version.js is written for pages
importScripts('../books/version.js');
const PREFIX = 'book:' + new URL('./', self.location).pathname + ':';
const CACHE = PREFIX + 'v1:' + BOOKS_VERSION;
const fontNames = ['LiberationSans-Regular.ttf', 'LiberationSans-Bold.ttf', 'LiberationSans-Italic.ttf', 'LiberationSans-BoldItalic.ttf', 'FoxitDingbats.pfb', 'FoxitSymbol.pfb'];
const FILES = [
  './', 'read.html', 'manifest.webmanifest', 'img/app192.png', ...PAGES,
  ...['version.js', 'read.js', 'read.css', 'install.js', 'install-steps.js', 'share.js', 'vendor/pdf.min.mjs', 'vendor/pdf.worker.min.mjs', ...fontNames.map((f) => 'vendor/standard_fonts/' + f)].map((f) => '../books/' + f),
  '../fonts/Fraunces-SemiBold.ttf',
];
const pdf = (b) => new URL(BOOK_FILES[b].file, new URL('../books/', self.location)).href + '?v=' + BOOKS_VERSION;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE)
    .then((c) => c.addAll([...FILES, ...BOOKS.map(pdf)].map((u) => new Request(u, { cache: 'no-cache' }))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// The reader asks for a PDF in pieces
async function book(req) {
  const cache = await caches.open(CACHE);
  let hit = await cache.match(req.url);
  if (!hit) {
    try { return await fetch(req); } catch (err) { hit = await cache.match(req.url, { ignoreSearch: true }); if (!hit) throw err; }
  }
  const m = /bytes=(\d+)-(\d*)/.exec(req.headers.get('range') || '');
  if (!m) return hit;
  const all = await hit.blob(), start = +m[1], end = Math.min(m[2] ? +m[2] : all.size - 1, all.size - 1);
  if (start > end) return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + all.size } });
  return new Response(all.slice(start, end + 1), { status: 206, headers: { 'Content-Type': 'application/pdf', 'Accept-Ranges': 'bytes', 'Content-Range': `bytes ${start}-${end}/${all.size}`, 'Content-Length': String(end - start + 1) } });
}
// Everything else: the internet first, so changes arrive, and the saved copy when there is none
async function page(req) {
  const cache = await caches.open(CACHE);
  const saved = await cache.match(req, { ignoreSearch: true });
  if (!saved) return fetch(req);
  const fresh = fetch(req).then((r) => { if (!r.ok) throw new Error(r.status); return r; });
  return Promise.race([fresh, new Promise((_, no) => setTimeout(no, 4000))]).catch(() => saved);
}
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  e.respondWith(url.pathname.endsWith('.pdf') ? book(e.request) : page(e.request));
});
