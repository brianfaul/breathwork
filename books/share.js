// Share buttons. <button data-share="words to send">Share</button> opens the phone's own share list with this
// page's link; where there isn't one (some computers), it shows WhatsApp, email and copy instead.
document.addEventListener('click', async (e) => {
  const btn = e.target.closest('[data-share]');
  if (!btn) return;
  const url = new URL('./', location.href).href + (/^#book\d$/.test(location.hash) ? location.hash : '');
  const text = btn.dataset.share;
  if (navigator.share) {
    try { await navigator.share({ title: document.title, text, url }); return; } catch (err) { if (err.name === 'AbortError') return; }
  }
  let box = btn.nextElementSibling;
  if (!box || !box.classList.contains('share-box')) {
    box = document.createElement('p');
    box.className = 'share-box';
    box.setAttribute('role', 'status');
    btn.after(box);
  }
  const all = encodeURIComponent(text + ' ' + url);
  box.innerHTML = '<a target="_blank" rel="noopener" href="https://wa.me/?text=' + all + '">WhatsApp</a> &nbsp;·&nbsp; <a href="mailto:?subject=' + encodeURIComponent(document.title) + '&body=' + all + '">Email</a> &nbsp;·&nbsp; <a href="' + url + '" data-copy>Copy the link</a>';
  box.querySelector('[data-copy]').onclick = async (ev) => {
    ev.preventDefault();
    try { await navigator.clipboard.writeText(url); ev.target.textContent = 'Link copied'; } catch (err) { prompt('Copy this link:', url); }
  };
});
