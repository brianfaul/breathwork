(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const audio = $('audio');
  const KEY = 'lh-state-v1';
  const AUDIO_CACHE = 'lh-audio-v1';
  const SPEEDS = [0.85, 1, 1.2]; // Slow, Medium, Fast
  const SLEEPS = [0, 15, 30, 60, 'ch'];
  const ICON_PLAY = '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>';
  const ICON_PAUSE = '<svg viewBox="0 0 24 24"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>';

  let state = { last: null, books: {}, speed: 1 };
  try { state = Object.assign(state, JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} };

  let cur = null;          // { book, idx }
  let pendingSeek = null;
  let dragging = false;
  let lastSave = 0;
  let played = false;
  let sleepIdx = 0, sleepTimer = null, sleepAtChapterEnd = false;

  const byId = (id) => BOOKS.find((b) => b.id === Number(id));
  const bs = (id) => (state.books[id] = state.books[id] || { ch: 0, t: 0, done: [] });
  const total = (b) => b.ch.reduce((s, c) => s + c.d, 0);
  const fmt = (s) => {
    s = Math.max(0, Math.floor(s || 0));
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
    return h ? `${h}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}` : `${m}:${String(x).padStart(2, '0')}`;
  };
  const fmtLong = (s) => {
    const tm = Math.round(s / 60), h = Math.floor(tm / 60), m = tm % 60;
    return h ? (m ? `${h} h ${m} min` : `${h} h`) : `${m} min`;
  };
  const listened = (b) => {
    const st = state.books[b.id]; if (!st) return 0;
    let s = 0; b.ch.forEach((c, i) => { if (st.done.includes(i)) s += c.d; });
    if (!st.done.includes(st.ch)) s += Math.min(st.t || 0, b.ch[st.ch] ? b.ch[st.ch].d : 0);
    return s;
  };
  const pct = (b) => Math.min(100, Math.round((listened(b) / total(b)) * 100));
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* ---------- Views ---------- */
  function renderHome() {
    $('home').hidden = false; $('book').hidden = true; $('backBtn').hidden = true;
    document.body.classList.add('on-home');
    $('topTitle').textContent = 'Audiobooks';
    document.title = 'Lighthouse Audiobooks';
    refreshAll();
    const cb = $('continueBox'); cb.innerHTML = '';
    if (state.last && byId(state.last)) {
      const b = byId(state.last), st = bs(b.id), c = b.ch[st.ch];
      const btn = document.createElement('button');
      btn.className = 'continue';
      btn.innerHTML = `<div><div class="c1">Carry on listening</div><div class="c2">${esc(b.title)}</div><div class="c3">${esc(c.t)} · ${fmt(st.t)}</div></div><span class="go">${ICON_PLAY}</span>`;
      btn.onclick = () => { openBook(b.id); startBook(b.id); };
      cb.appendChild(btn);
    }
    const lib = $('library'); lib.innerHTML = '';
    BOOKS.forEach((b) => {
      const p = pct(b);
      const el = document.createElement('button');
      el.className = 'bk';
      el.innerHTML = `<img src="${b.cover}" alt="">
        <div style="flex:1;min-width:0">
          <div class="t">${esc(b.title)}</div>
          <div class="s">Book ${b.id} of ${BOOKS.length} · ${b.ch.length} parts · ${fmtLong(total(b))}</div>
          ${listened(b) > 0 ? `<div class="p">${p >= 100 ? 'Finished' : p < 1 ? 'Started' : p + '% listened'}</div><div class="prog"><i style="width:${p}%"></i></div>` : '<div class="p">Tap to start</div>'}
        </div>`;
      el.onclick = () => openBook(b.id);
      lib.appendChild(el);
    });
  }

  function renderBook(id) {
    const b = byId(id); if (!b) return renderHome();
    $('home').hidden = true; $('book').hidden = false; $('backBtn').hidden = false;
    document.body.classList.remove('on-home');
    $('topTitle').textContent = `Book ${b.id}`;
    document.title = b.title + ' · Lighthouse Audiobooks';
    $('bCover').src = b.cover;
    $('bTitle').textContent = b.title;
    $('bSub').textContent = b.sub;
    $('bAbout').textContent = b.about;
    const st = state.books[b.id], p = pct(b);
    $('bMeta').textContent = `${b.ch.length} parts · ${fmtLong(total(b))}` + (p > 0 ? ` · ${p >= 100 ? 'finished' : p + '% listened'}` : '');
    const playing = cur && cur.book.id === b.id && !audio.paused;
    $('bPlay').textContent = playing ? 'Pause' : !st || p === 0 ? 'Play from the start' : p >= 100 ? 'Listen again' : `Carry on: ${b.ch[st.ch].t}`;
    $('bPlay').onclick = () => {
      if (cur && cur.book.id === b.id) { togglePlay(); return; }
      if (p >= 100) { state.books[b.id] = { ch: 0, t: 0, done: [] }; save(); }
      startBook(b.id);
    };
    const list = $('chList'); list.innerHTML = '';
    b.ch.forEach((c, i) => {
      const li = document.createElement('li');
      if (st && st.done.includes(i)) li.classList.add('done');
      if (cur && cur.book.id === b.id && cur.idx === i) li.classList.add('now');
      li.innerHTML = `<button><span class="n">${st && st.done.includes(i) ? '✓' : chNum(c.t)}</span><span class="ct">${esc(c.t)}</span><span class="cd">${fmt(c.d)}</span></button>`;
      li.querySelector('button').onclick = () => {
        const s = bs(b.id);
        const t = s.ch === i && !s.done.includes(i) ? s.t : 0;
        load(b.id, i, true, t);
      };
      list.appendChild(li);
    });
    refreshDownload(b);
  }

  function openBook(id) { if (location.hash !== '#book' + id) location.hash = 'book' + id; else route(); }
  function route() {
    const m = location.hash.match(/^#book(\d)$/);
    if (m && byId(m[1])) renderBook(m[1]); else renderHome();
    window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', route);
  $('backBtn').onclick = () => { if (history.length > 1) history.back(); else location.hash = ''; };

  /* ---------- Player ---------- */
  function startBook(id) {
    const st = bs(id);
    load(id, st.ch, true, st.t);
  }

  // Circle shows the chapter or month number Emma says; openings and help pages get none
  function chNum(t) { const m = /^(?:Chapter|Month) (\d+)/.exec(t); return m ? m[1] : '•'; }
  function load(bookId, idx, autoplay, startAt) {
    const b = byId(bookId); if (!b || !b.ch[idx]) return;
    const c = b.ch[idx];
    cur = { book: b, idx };
    played = false;
    const st = bs(b.id);
    st.ch = idx; state.last = b.id;
    if (startAt == null || startAt > c.d - 5) startAt = 0;
    st.t = startAt; save();
    pendingSeek = startAt > 0 ? Math.max(0, startAt - 3) : null;
    audio.src = c.f;
    audio.playbackRate = audio.defaultPlaybackRate = state.speed;
    $('player').hidden = false;
    $('pCover').src = b.cover;
    $('pCh').textContent = c.t;
    $('pBk').textContent = b.title;
    $('seek').max = c.d; $('seek').value = startAt;
    $('tNow').textContent = fmt(startAt); $('tLeft').textContent = '-' + fmt(c.d - startAt);
    setMedia(b, c);
    if (autoplay) audio.play().catch(() => {});
    updatePlayIcons();
    if (!$('book').hidden) renderBook(b.id);
  }

  function togglePlay() {
    if (!cur) return;
    if (audio.error) { const st = bs(cur.book.id); load(cur.book.id, cur.idx, true, st.t); return; }
    if (audio.paused) audio.play().catch(() => {}); else audio.pause();
  }
  function skip(sec) {
    if (!cur) return;
    played = true;
    audio.currentTime = Math.max(0, Math.min((audio.duration || cur.book.ch[cur.idx].d) - 1, audio.currentTime + sec));
  }
  function nextCh() { if (cur && cur.idx < cur.book.ch.length - 1) load(cur.book.id, cur.idx + 1, !audio.paused, 0); }
  function prevCh() {
    if (!cur) return;
    if (audio.currentTime > 5 || cur.idx === 0) { audio.currentTime = 0; return; }
    load(cur.book.id, cur.idx - 1, !audio.paused, 0);
  }

  function updatePlayIcons() {
    const ic = audio.paused ? ICON_PLAY : ICON_PAUSE;
    $('pPlay').innerHTML = ic; $('pPlayMini').innerHTML = ic;
    if ('mediaSession' in navigator) navigator.mediaSession.playbackState = audio.paused ? 'paused' : 'playing';
    if (!$('book').hidden && cur) {
      const m = location.hash.match(/^#book(\d)$/);
      if (m && Number(m[1]) === cur.book.id) $('bPlay').textContent = audio.paused ? `Carry on: ${cur.book.ch[cur.idx].t}` : 'Pause';
    }
  }

  function savePos(force) {
    if (!cur || !played) return;
    const now = Date.now();
    if (!force && now - lastSave < 4000) return;
    lastSave = now;
    const st = bs(cur.book.id);
    st.ch = cur.idx; st.t = audio.currentTime || 0; save();
  }

  audio.addEventListener('loadedmetadata', () => {
    if (pendingSeek != null) { try { audio.currentTime = pendingSeek; } catch (e) {} pendingSeek = null; }
    audio.playbackRate = state.speed;
  });
  audio.addEventListener('timeupdate', () => {
    if (!cur) return;
    const d = audio.duration || cur.book.ch[cur.idx].d;
    if (!dragging) { $('seek').max = Math.floor(d); $('seek').value = Math.floor(audio.currentTime); }
    $('tNow').textContent = fmt(audio.currentTime);
    $('tLeft').textContent = '-' + fmt(d - audio.currentTime);
    savePos(false);
    if ('mediaSession' in navigator && navigator.mediaSession.setPositionState && isFinite(d)) {
      try { navigator.mediaSession.setPositionState({ duration: d, playbackRate: audio.playbackRate, position: Math.min(audio.currentTime, d) }); } catch (e) {}
    }
  });
  audio.addEventListener('play', () => { updatePlayIcons(); });
  audio.addEventListener('playing', () => { played = true; });
  audio.addEventListener('pause', () => { updatePlayIcons(); savePos(true); });
  audio.addEventListener('ended', () => {
    const b = cur.book, st = bs(b.id);
    if (!st.done.includes(cur.idx)) st.done.push(cur.idx);
    st.t = 0; save();
    if (sleepAtChapterEnd) { setSleep(0); if (cur.idx < b.ch.length - 1) load(b.id, cur.idx + 1, false, 0); return; }
    if (cur.idx < b.ch.length - 1) load(b.id, cur.idx + 1, true, 0);
    else { st.ch = 0; st.t = 0; save(); updatePlayIcons(); if (!$('book').hidden) renderBook(b.id); }
  });
  let retried = '';
  audio.addEventListener('error', async () => {
    if (!cur) return;
    // If this part is saved on the phone, try once more (it will come from the phone)
    const c = cur.book.ch[cur.idx], url = new URL(c.f, location.href).href;
    if (retried !== url && 'caches' in window) {
      try {
        if (await (await caches.open(AUDIO_CACHE)).match(url)) {
          retried = url; const st = bs(cur.book.id);
          setTimeout(() => load(cur.book.id, cur.idx, played, st.t), 800); return;
        }
      } catch (e) {}
    }
    $('pBk').textContent = navigator.onLine ? 'Could not load this part. Tap play to try again.' : 'No internet. Save the book to your phone to listen offline.';
  });

  $('seek').addEventListener('input', () => { dragging = true; $('tNow').textContent = fmt($('seek').value); });
  $('seek').addEventListener('change', () => { played = true; audio.currentTime = Number($('seek').value); dragging = false; savePos(true); });
  $('pPlay').onclick = togglePlay;
  $('pPlayMini').onclick = togglePlay;
  $('backSkip').onclick = () => skip(-15);
  $('fwdSkip').onclick = () => skip(30);
  $('nextBtn').onclick = nextCh;
  $('prevBtn').onclick = prevCh;
  $('mini').querySelector('.ptext').onclick = () => { if (cur) openBook(cur.book.id); };

  // Old saved speeds (from the earlier speed button) snap to the nearest of Slow / Medium / Fast
  if (!SPEEDS.includes(state.speed)) state.speed = SPEEDS.reduce((a, x) => Math.abs(x - state.speed) < Math.abs(a - state.speed) ? x : a, 1);
  document.querySelectorAll('.speeds button').forEach((btn) => {
    btn.onclick = () => {
      state.speed = Number(btn.dataset.speed); save();
      audio.playbackRate = audio.defaultPlaybackRate = state.speed;
      showSpeed();
    };
  });
  function showSpeed() {
    document.querySelectorAll('.speeds button').forEach((btn) => {
      const on = Number(btn.dataset.speed) === state.speed;
      btn.classList.toggle('on', on); btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  function setSleep(i) {
    sleepIdx = i; clearTimeout(sleepTimer); sleepTimer = null; sleepAtChapterEnd = false;
    const v = SLEEPS[i];
    if (v === 'ch') sleepAtChapterEnd = true;
    else if (v) sleepTimer = setTimeout(() => { audio.pause(); setSleep(0); }, v * 60000);
    $('sleepBtn').textContent = v === 0 ? 'Sleep timer: off' : v === 'ch' ? 'Sleep: end of part' : `Sleep: ${v} min`;
    $('sleepBtn').classList.toggle('on', v !== 0);
  }
  $('sleepBtn').onclick = () => setSleep((sleepIdx + 1) % SLEEPS.length);

  function setMedia(b, c) {
    if (!('mediaSession' in navigator)) return;
    const art = new URL(b.cover, location.href).href;
    navigator.mediaSession.metadata = new MediaMetadata({ title: c.t, artist: 'Brian Faul', album: b.title, artwork: [{ src: art, sizes: '600x848', type: 'image/jpeg' }] });
    const h = {
      play: () => audio.play(), pause: () => audio.pause(),
      seekbackward: () => skip(-15), seekforward: () => skip(30),
      previoustrack: prevCh, nexttrack: nextCh,
      seekto: (d) => { audio.currentTime = d.seekTime; },
    };
    for (const k in h) { try { navigator.mediaSession.setActionHandler(k, h[k]); } catch (e) {} }
  }

  document.addEventListener('visibilitychange', () => { if (document.hidden) savePos(true); });
  window.addEventListener('pagehide', () => savePos(true));

  /* ---------- Save to phone (offline) ---------- */
  let downloading = false;
  async function cachedCount(b) {
    if (!('caches' in window)) return -1;
    const cache = await caches.open(AUDIO_CACHE);
    let n = 0;
    for (const c of b.ch) if (await cache.match(new URL(c.f, location.href).href)) n++;
    return n;
  }
  // In-app browsers (QR scanners, WhatsApp, Facebook etc.) often can't store files for offline use
  function inAppBrowser() { return /; wv\)|FBAN|FBAV|Instagram|Line\/|MicroMessenger|Snapchat|TikTok/i.test(navigator.userAgent); }
  function canSave() { return 'caches' in window && 'serviceWorker' in navigator && window.isSecureContext && !inAppBrowser(); }
  async function refreshDownload(b) {
    const btn = $('dlBtn'), note = $('dlNote');
    if (!canSave()) {
      btn.hidden = true;
      note.textContent = "Saving to the phone doesn't work in this window. Open this page in Chrome instead: tap the menu (⋮ or ⋯) and choose \u201cOpen in Chrome\u201d or \u201cOpen in browser\u201d. You can still listen here with internet.";
      return;
    }
    btn.hidden = false;
    if (downloading) return;
    let n;
    try { n = await cachedCount(b); } catch (e) {
      btn.hidden = true; note.textContent = "Saving to the phone doesn't work in this browser. Open this page in Chrome to save books for offline listening.";
      return;
    }
    const mb = Math.round(total(b) * 40 / 8 / 1024);
    if (n === b.ch.length) {
      btn.textContent = 'Remove from phone';
      note.textContent = 'Saved on this phone. Plays without data.';
      btn.onclick = async () => {
        const cache = await caches.open(AUDIO_CACHE);
        for (const c of b.ch) await cache.delete(new URL(c.f, location.href).href);
        refreshDownload(b);
      };
    } else {
      btn.textContent = 'Save to phone';
      note.textContent = `About ${mb} MB. Best on Wi-Fi. Then it plays without data.`;
      btn.onclick = () => download(b);
    }
  }
  async function download(b) {
    if (downloading) return;
    downloading = true;
    const btn = $('dlBtn'), note = $('dlNote');
    btn.disabled = true;
    try {
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
      const cache = await caches.open(AUDIO_CACHE);
      for (let i = 0; i < b.ch.length; i++) {
        note.textContent = `Saving part ${i + 1} of ${b.ch.length}…`;
        const url = new URL(b.ch[i].f, location.href).href;
        if (await cache.match(url)) continue;
        const res = await fetch(url, { cache: 'no-store' });
        if (!res.ok || res.status !== 200) throw new Error('bad');
        await cache.put(url, res);
      }
    } catch (e) {
      const full = e && (e.name === 'QuotaExceededError' || /quota/i.test(e.message || ''));
      note.textContent = full ? 'Not enough free space on this phone to save this book. Free up some space, then tap to carry on.'
        : !navigator.onLine ? 'Saving stopped because the internet dropped. Tap to carry on.'
        : 'Saving stopped. Tap to carry on. If it keeps stopping, open this page in Chrome.';
      downloading = false; btn.disabled = false;
      btn.textContent = 'Carry on saving'; btn.onclick = () => download(b);
      return;
    }
    downloading = false; btn.disabled = false;
    refreshDownload(b);
    offerHomeScreen();
  }

  /* ---------- Save all three books in one go ---------- */
  async function refreshAll() {
    const btn = $('allBtn'), note = $('allNote');
    if (!canSave()) {
      btn.hidden = true;
      note.textContent = "To save the books for listening without data, open this page in Chrome: tap the menu (⋮ or ⋯) and choose \u201cOpen in Chrome\u201d.";
      return;
    }
    if (downloading) return;
    btn.hidden = false;
    let have = 0, all = 0;
    try { for (const b of BOOKS) { have += await cachedCount(b); all += b.ch.length; } } catch (e) { btn.hidden = true; note.textContent = ''; return; }
    const mb = Math.round(BOOKS.reduce((s, b) => s + total(b), 0) * 40 / 8 / 1024);
    if (have === all) {
      btn.hidden = true;
      note.textContent = `All ${BOOKS.length} books are saved on this phone. They play without data.`;
    } else {
      btn.textContent = have ? `Finish saving all ${BOOKS.length} books` : `Save all ${BOOKS.length} books to phone`;
      note.textContent = `About ${mb} MB in all. Best on Wi-Fi. Then all ${BOOKS.length} books play without data.`;
      btn.onclick = saveAll;
    }
  }
  async function saveAll() {
    if (downloading) return;
    downloading = true;
    const btn = $('allBtn'), note = $('allNote');
    btn.disabled = true;
    const parts = BOOKS.flatMap((b) => b.ch.map((c) => new URL(c.f, location.href).href));
    try {
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
      const cache = await caches.open(AUDIO_CACHE);
      for (let i = 0; i < parts.length; i++) {
        note.textContent = `Saving part ${i + 1} of ${parts.length}… You can keep listening while it saves.`;
        if (await cache.match(parts[i])) continue;
        const res = await fetch(parts[i], { cache: 'no-store' });
        if (!res.ok || res.status !== 200) throw new Error('bad');
        await cache.put(parts[i], res);
      }
    } catch (e) {
      const full = e && (e.name === 'QuotaExceededError' || /quota/i.test(e.message || ''));
      note.textContent = full ? `Not enough free space on this phone to save all ${BOOKS.length} books. Free up some space, or save one book at a time.`
        : !navigator.onLine ? 'Saving stopped because the internet dropped. Tap to carry on.'
        : 'Saving stopped. Tap to carry on. If it keeps stopping, open this page in Chrome.';
      downloading = false; btn.disabled = false;
      btn.textContent = 'Carry on saving'; btn.onclick = saveAll;
      return;
    }
    downloading = false; btn.disabled = false;
    refreshAll();
    offerHomeScreen();
  }

  /* ---------- Help, share, install ---------- */
  $('helpBtn').onclick = () => { $('helpSheet').hidden = false; };
  $('helpClose').onclick = () => { $('helpSheet').hidden = true; };
  $('helpSheet').addEventListener('click', (e) => { if (e.target === $('helpSheet')) $('helpSheet').hidden = true; });

  $('shareBtn').onclick = async () => {
    const url = new URL('./', location.href).href;
    const data = { title: 'Lighthouse Audiobooks', text: 'Free recovery audiobooks by Brian Faul, Recovery Coach:', url };
    if (navigator.share) { try { await navigator.share(data); } catch (e) {} return; }
    try { await navigator.clipboard.writeText(url); $('shareBtn').textContent = 'Link copied'; } catch (e) { prompt('Copy this link:', url); }
  };

  let deferred = null;
  const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const ua = navigator.userAgent;
  const isIOS = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isMobile = isIOS || /Android|Mobile/i.test(ua);
  function installTipText() {
    if (inAppBrowser()) return 'To put this app on your home screen, first open this page in Chrome (or Safari on iPhone): tap the menu (⋮ or ⋯) and choose \u201cOpen in Chrome\u201d or \u201cOpen in browser\u201d.';
    if (isIOS) return 'To put this app on your home screen: tap the Share button (the square with an arrow) at the bottom of Safari, then tap <b>Add to Home Screen</b>.';
    if (isMobile) return 'To put this app on your home screen: tap the browser menu (⋮) and choose <b>Add to home screen</b> or <b>Install app</b>.';
    return 'To keep this app on your computer: click the install icon at the right end of the address bar, or open the browser menu (⋮) and choose <b>Install Lighthouse Audiobooks</b> (in Chrome or Edge).';
  }
  if (standalone) { $('installBox').hidden = true; $('installTip').hidden = true; }
  else { $('installTip').innerHTML = installTipText(); }
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); deferred = e;
    if (!standalone) { $('installBox').hidden = false; $('installTip').hidden = true; }
  });
  $('installBtn').onclick = async () => {
    if (!deferred) return;
    deferred.prompt();
    try { await deferred.userChoice; } catch (e) {}
    deferred = null; $('installBox').hidden = true;
  };
  // After a book is saved, offer the home-screen shortcut (unless the app is already installed)
  let installedNow = false;
  function offerHomeScreen() {
    if (standalone || installedNow || inAppBrowser()) return;
    $('homeTip').hidden = true; $('homeYes').hidden = false;
    $('homeSheet').hidden = false;
  }
  $('homeYes').onclick = async () => {
    if (deferred) {
      deferred.prompt();
      try { await deferred.userChoice; } catch (e) {}
      deferred = null; $('installBox').hidden = true; $('homeSheet').hidden = true;
    } else {
      $('homeYes').hidden = true;
      $('homeTip').innerHTML = installTipText(); $('homeTip').hidden = false;
      $('homeNo').textContent = 'Done';
    }
  };
  $('homeNo').onclick = () => { $('homeSheet').hidden = true; $('homeNo').textContent = 'Not now'; };
  $('homeSheet').addEventListener('click', (e) => { if (e.target === $('homeSheet')) $('homeSheet').hidden = true; });
  window.addEventListener('appinstalled', () => { installedNow = true; $('homeSheet').hidden = true; });
  window.addEventListener('appinstalled', () => { $('installBox').hidden = true; $('installTip').hidden = true; });

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((reg) => reg.update()).catch(() => {}));
    // When a new version takes over, reload once (but not while something is playing)
    const hadController = !!navigator.serviceWorker.controller;
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || reloaded || !audio.paused) return;
      reloaded = true; savePos(true); location.reload();
    });
  }

  /* ---------- New recordings: reload so the phone gets them ---------- */
  // The page can stay open in the background for days. When the chapter list (books.js)
  // changes, reload once while nothing is playing, and clear old saved files.
  let updatePending = false;
  async function checkForNewAudio() {
    if (updatePending) { if (audio.paused && !audio.ended) { savePos(true); location.reload(); } return; }
    try {
      const r = await fetch('books.js?check=' + Date.now(), { cache: 'no-store' });
      if (!r.ok) return;
      const txt = await r.text();
      const files = [...txt.matchAll(/"f":\s*"([^"]+)"/g)].map((m) => m[1]);
      const now = JSON.stringify(BOOKS.map((b) => b.ch.map((c) => c.f)).flat());
      if (files.length && JSON.stringify(files) !== now) {
        updatePending = true;
        if (audio.paused && !audio.ended) { savePos(true); location.reload(); }
      }
    } catch (e) {}
  }
  async function dropOldSaved() {
    if (!('caches' in window)) return;
    try {
      const keep = new Set(BOOKS.flatMap((b) => b.ch.map((c) => new URL(c.f, location.href).href)));
      const cache = await caches.open(AUDIO_CACHE);
      for (const req of await cache.keys()) if (!keep.has(req.url.split('#')[0])) await cache.delete(req);
    } catch (e) {}
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) checkForNewAudio(); });
  audio.addEventListener('pause', () => { if (updatePending) checkForNewAudio(); });
  setInterval(checkForNewAudio, 10 * 60 * 1000);
  dropOldSaved();

  /* ---------- Start ---------- */
  showSpeed(); setSleep(0);
  if (state.last && byId(state.last)) {
    const b = byId(state.last), st = bs(b.id);
    load(b.id, st.ch, false, st.t);
  }
  route();
})();
