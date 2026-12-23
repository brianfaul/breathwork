const $ = (id) => document.getElementById(id);
const query = new URLSearchParams(location.search);
const id = window.BOOK_ID || query.get('book');
const book = BOOK_FILES[id] || BOOK_FILES[1];
// How far the number printed on a page is behind its place in the file. In most books the front cover is not numbered.
const behind = book.behind ?? 1;
// The number printed on a page: i, ii, iii in front of page 1 where the book has them.
const ROMAN = ['', 'i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix', 'x', 'xi', 'xii', 'xiii', 'xiv', 'xv'];
const printed = (n) => (n > behind ? n - behind : ROMAN[n - book.romanBehind] || '');
const startAt = query.has('page') ? (parseInt(query.get('page'), 10) || 0) + behind : 1;
const key = 'lh-read-' + (BOOK_FILES[id] ? id : 1);
const here = (p) => new URL(p, import.meta.url).href;
const url = here(book.file) + '?v=' + BOOKS_VERSION;
const host = $('pages');

document.title = book.title;
$('title').textContent = book.title;
$('dl').href = url;

const store = {
  get() { try { return +localStorage.getItem(key) || startAt; } catch { return startAt; } },
  set(n) { try { localStorage.setItem(key, n); } catch { /* private browsing */ } }
};

function fail() {
  $('msg').innerHTML = 'The book could not open here. Please check your internet and try again, or <a href="' + url + '">open the PDF itself</a>.';
}

try {
  const pdfjs = await import('./vendor/pdf.min.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc = here('vendor/pdf.worker.min.mjs');
  const task = pdfjs.getDocument({ url, standardFontDataUrl: here('vendor/standard_fonts/'), isEvalSupported: false });
  task.onProgress = ({ loaded, total }) => {
    if (total && !host.children.length) $('msg').textContent = 'Opening the book… ' + Math.min(100, Math.round(100 * loaded / total)) + '%';
  };
  const pdf = await task.promise;
  show(pdf);
} catch (e) { console.error(e); fail(); }

async function show(pdf) {
  const total = pdf.numPages;
  const first = (await pdf.getPage(1)).getViewport({ scale: 1 });
  const boxes = [];
  for (let n = 1; n <= total; n++) {
    const d = document.createElement('div');
    d.className = 'pg';
    d.dataset.n = n;
    d.style.aspectRatio = first.width + ' / ' + first.height;
    host.append(d);
    boxes.push(d);
  }
  $('msg').textContent = '';
  $('foot').hidden = false;
  $('of').textContent = 'of ' + (total - 1 - behind); // the back cover is not numbered

  const live = new Map();
  async function draw(d) {
    if (live.has(d)) return;
    const job = {};
    live.set(d, job);
    const page = await pdf.getPage(+d.dataset.n);
    if (live.get(d) !== job) return;
    // Extra sharpness so the words stay clear when someone pinches to zoom.
    const dpr = Math.min(3, Math.max(2, window.devicePixelRatio || 1));
    const vp = page.getViewport({ scale: d.clientWidth / first.width * dpr });
    const c = document.createElement('canvas');
    c.width = Math.floor(vp.width);
    c.height = Math.floor(vp.height);
    c.setAttribute('role', 'img');
    c.setAttribute('aria-label', page.pageNumber === 1 ? 'Front cover' : 'Page ' + printed(page.pageNumber));
    job.task = page.render({ canvasContext: c.getContext('2d'), viewport: vp });
    try { await job.task.promise; } catch { return; }
    if (live.get(d) === job) d.replaceChildren(c);
  }
  function drop(d) {
    const job = live.get(d);
    if (!job) return;
    live.delete(d);
    if (job.task) job.task.cancel();
    d.replaceChildren();
  }
  const near = new IntersectionObserver((es) => es.forEach((e) => (e.isIntersecting ? draw(e.target) : drop(e.target))), { rootMargin: '1200px 0px' });

  let cur = 1;
  const topBar = () => document.querySelector('.bar').offsetHeight;
  function goTo(n) {
    cur = Math.max(1, Math.min(total, n));
    window.scrollTo(0, boxes[cur - 1].offsetTop - topBar() - 6);
    mark();
  }
  function mark() {
    if (document.activeElement !== $('num')) $('num').value = cur === 1 ? 'Cover' : cur === total ? 'End' : printed(cur);
    $('prev').disabled = cur === 1;
    $('next').disabled = cur === total;
    store.set(cur);
  }
  function locate() {
    const step = boxes[1].offsetTop - boxes[0].offsetTop;
    const y = window.scrollY + topBar() + window.innerHeight * 0.35;
    cur = Math.max(1, Math.min(total, Math.floor((y - boxes[0].offsetTop) / step) + 1));
    mark();
  }
  goTo(store.get());
  boxes.forEach((d) => near.observe(d));

  let t;
  addEventListener('scroll', () => { clearTimeout(t); t = setTimeout(locate, 80); }, { passive: true });
  let w = innerWidth;
  addEventListener('resize', () => {
    if (innerWidth === w) return;
    w = innerWidth;
    const keep = cur;
    [...live.keys()].forEach(drop);
    near.disconnect();
    goTo(keep);
    boxes.forEach((d) => near.observe(d));
  });
  $('prev').onclick = () => goTo(cur - 1);
  $('next').onclick = () => goTo(cur + 1);
  $('num').onfocus = () => $('num').select();
  $('num').onblur = mark;
  $('go').onsubmit = (e) => {
    e.preventDefault();
    const n = parseInt($('num').value, 10);
    $('num').blur();
    if (n > 0) goTo(n + behind);
  };
}

// Opened from its own home-screen icon: save the book, so next time it opens without internet
if (query.has('app') && 'serviceWorker' in navigator) {
  setTimeout(() => navigator.serviceWorker.register(new URL('sw.js', location.href), { updateViaCache: 'none' }).catch(() => {}), 3000);
}
