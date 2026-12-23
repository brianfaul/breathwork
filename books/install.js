// "Put on my home screen" button, shared by the book and audiobook pages.
// Needs a button #home and an empty box #homeHelp on the page, and a manifest whose start_url ends in ?app=1.
(() => {
  const btn = document.getElementById('home'), box = document.getElementById('homeHelp');
  const help = (h) => { box.innerHTML = h; box.hidden = false; };
  const key = 'installed:' + location.pathname;
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  let mine = false; // true once this page has been opened from its own icon
  try {
    if (standalone && new URLSearchParams(location.search).has('app')) localStorage.setItem(key, '1');
    mine = !!localStorage.getItem(key);
  } catch (e) {}
  // The Breathwork app covers the whole site, so while it is installed Android opens these pages
  // inside it and Chrome won't offer a second icon. The books have to go on first.
  const breathwork = '<p>Still not working? <b>Brian\'s Breathwork App</b> can stop other icons from being added. If it is on this phone, uninstall it (Settings, Apps, Breathwork, Uninstall), add this one, then <a href="../breathe/">add the Breathwork App again</a>.</p>';
  const chrome = '<p><a href="intent://' + location.host + location.pathname + '#Intent;scheme=https;package=com.android.chrome;end">Open this page in Chrome</a> and tap <b>Put on my home screen</b> there.</p>';
  let offer = null; // Chrome's own install prompt, once it is ready
  if (standalone && mine) btn.hidden = true;
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); offer = e; box.hidden = true; });
  addEventListener('appinstalled', () => { btn.hidden = true; help('<p>Done. Look for the new icon on your home screen.</p>'); });
  btn.onclick = async () => {
    if (offer) { const o = offer; offer = null; o.prompt(); await o.userChoice; return; }
    const ua = navigator.userAgent;
    if (/iPhone|iPad/.test(ua)) help('<p>In Safari, tap the Share button, then <b>Add to Home Screen</b>.</p>');
    else if (/Android/.test(ua)) help(standalone ? '<p>This page has opened inside another app, so it can\'t be added from here.</p>' + chrome + breathwork
      : chrome + '<p>Already in Chrome? Tap the menu (⋮) at the top, then <b>Add to home screen</b>.</p>' + breathwork);
    else help('<p>Open your browser menu and choose <b>Install</b> or <b>Add to home screen</b>.</p>');
  };
})();
