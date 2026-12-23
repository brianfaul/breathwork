// "Put on my home screen" button, shared by the pages that open the written books.
// Needs a button #home and an empty box #homeHelp on the page.
(() => {
  const btn = document.getElementById('home'), box = document.getElementById('homeHelp');
  const help = (h) => { box.innerHTML = h; box.hidden = false; };
  let offer = null; // Chrome's own install prompt, once it is ready
  if (matchMedia('(display-mode: standalone)').matches || navigator.standalone) btn.hidden = true;
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); offer = e; box.hidden = true; });
  addEventListener('appinstalled', () => { btn.hidden = true; help('<p>Done. Look for the new icon on your home screen.</p>'); });
  btn.onclick = async () => {
    if (offer) { const o = offer; offer = null; o.prompt(); await o.userChoice; return; }
    const ua = navigator.userAgent;
    if (/iPhone|iPad/.test(ua)) help('<p>In Safari, tap the Share button, then <b>Add to Home Screen</b>.</p>');
    else if (/Android/.test(ua)) help('<p><a href="intent://' + location.host + location.pathname + '#Intent;scheme=https;package=com.android.chrome;end">Open this page in Chrome</a> and tap <b>Put on my home screen</b> there.</p><p>Already in Chrome? Tap the menu (⋮) at the top, then <b>Add to home screen</b>.</p>');
    else help('<p>Open your browser menu and choose <b>Install</b> or <b>Add to home screen</b>.</p>');
  };
})();
