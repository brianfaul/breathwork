// Counts taps on share, donate, copy and home-screen buttons. Page visits are counted by Umami itself.
addEventListener('click', (e) => {
  const el = e.target.closest && e.target.closest('button, a');
  if (!el || !window.umami) return;
  const t = el.textContent.trim();
  const name = el.id === 'share' || /^share/i.test(t) ? 'share'
    : /pay\.yoco\.com/.test(el.href || '') ? 'donate-yoco'
    : t === 'Copy number' ? 'payshap-copy'
    : el.id === 'home' ? 'home-screen'
    : el.hasAttribute('download') || /\.(pdf|epub)$/i.test(el.getAttribute('href') || '') ? 'download'
    : null;
  if (name) window.umami.track(name, { page: location.pathname });
}, true);
