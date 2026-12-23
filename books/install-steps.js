// How to put a page on the home screen or computer, worded for the device in the visitor's hands.
// Shared by the book pages, the audiobooks app and the Breathwork App.
window.installSteps = (() => {
  const ua = navigator.userAgent;
  const iPad = /iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1); // iPads say they are Macs
  const iOS = iPad || /iPhone|iPod/.test(ua);
  const android = /Android/.test(ua);
  // Facebook, Instagram and the like open links in a window of their own, which can't add icons
  const inApp = /; wv\)|FBAN|FBAV|Instagram|Line\/|MicroMessenger|Snapchat|TikTok/i.test(ua);
  const chrome = '<a href="intent://' + location.host + location.pathname + '#Intent;scheme=https;package=com.android.chrome;end">Open this page in Chrome</a>';
  const phone = iOS || android || /Mobile/.test(ua);
  let html;
  if (iOS && inApp) html = '<p>First open this page in Safari: tap the menu (⋯) and choose <b>Open in Safari</b> or <b>Open in browser</b>. Then tap this button again.</p>';
  else if (iOS) html = '<p>1. Tap the <b>Share</b> button (a square with an arrow pointing up). If you can\'t see it, tap the three dots (⋯) first.</p><p>2. Scroll down and tap <b>Add to Home Screen</b>.</p><p>3. Tap <b>Add</b>.</p>';
  else if (android) html = '<p>' + chrome + ' and tap this button again there.</p>' + (inApp ? '' : '<p>Already in Chrome? Tap the menu (⋮) at the top, then <b>Add to home screen</b>.</p>');
  else if (/Firefox/.test(ua)) html = '<p>Firefox can\'t do this on every computer. Open this page in <b>Chrome</b> or <b>Edge</b> (or <b>Safari</b> on a Mac), then click this button again.</p>';
  else if (/Edg\//.test(ua)) html = '<p>Click the install icon at the right end of the address bar. Or open the menu (⋯) at the top right, look for <b>Apps</b>, then click <b>Install</b>.</p>';
  else if (/Macintosh/.test(ua) && !/Chrome/.test(ua)) html = '<p>In Safari, open the <b>File</b> menu at the top of the screen and choose <b>Add to Dock</b>, then click <b>Add</b>.</p><p>If your Mac is older and doesn\'t have that choice, open this page in Chrome.</p>';
  else html = '<p>Click the install icon at the right end of the address bar. Or open the menu (⋮) at the top right, choose <b>Cast, save and share</b>, then <b>Install page as app</b>.</p>';
  return { html, phone, android, device: iPad ? 'iPad' : phone ? 'phone' : 'computer', button: phone ? 'Put on my home screen' : 'Put on my computer' };
})();
