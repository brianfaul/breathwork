// "Put on my home screen" button, shared by the book and audiobook pages.
// Needs a button #home and an empty box #homeHelp on the page, install-steps.js before this script,
// and a manifest whose start_url ends in ?app=1.
// Folders with an sw.js of their own say so with data-offline: the book is then saved for reading without internet.
(() => {
  const offline = 'offline' in document.currentScript.dataset;
  const steps = window.installSteps;
  const btn = document.getElementById('home'), box = document.getElementById('homeHelp');
  const help = (h) => { box.innerHTML = h; box.hidden = false; };
  const key = 'installed:' + location.pathname;
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  let mine = false; // true once this page has been opened from its own icon
  try {
    if (standalone && new URLSearchParams(location.search).has('app')) localStorage.setItem(key, '1');
    mine = !!localStorage.getItem(key);
  } catch (e) {}
  // Copies of the Breathwork app from before it moved cover the whole site, so while one is installed Android
  // opens these pages inside it and Chrome won't offer a second icon. The books have to go on first.
  const breathwork = '<p>Still not working? <b>Brian\'s Breathwork App</b> can stop other icons from being added. If it is on this phone, uninstall it (Settings, Apps, Breathwork, Uninstall), add this one, then <a href="../breathe/">add the Breathwork App again</a>.</p>';
  let offer = null; // the browser's own install prompt, once it is ready
  btn.textContent = steps.button;
  if (standalone && mine) btn.hidden = true;
  const keep = () => navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(() => navigator.serviceWorker.ready);
  if (offline && standalone && mine && 'serviceWorker' in navigator) addEventListener('load', () => setTimeout(() => keep().catch(() => {}), 3000));
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); offer = e; box.hidden = true; });
  addEventListener('appinstalled', () => {
    btn.hidden = true;
    const done = '<p>Done. Look for the new icon on your ' + (steps.phone ? 'home screen' : 'computer') + '.</p>';
    help(done);
    if (!offline || !('serviceWorker' in navigator)) return;
    help(done + '<p>Saving it for reading without internet. Please keep this page open…</p>');
    keep().then(() => help(done + '<p>It is saved, so it opens without internet too.</p>'), () => help(done));
  });
  btn.onclick = async () => {
    if (offer) { const o = offer; offer = null; o.prompt(); await o.userChoice; return; }
    help((standalone && steps.phone ? '<p>This page has opened inside another app, so it can\'t be added from here.</p>' : '') + steps.html + (steps.android ? breathwork : ''));
  };
})();
