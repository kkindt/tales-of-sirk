/* Installable-app glue: registers the service worker, offers updates, marks the dev site. */
(function () {
  var host = location.hostname, SW = new URL('sw.js', document.currentScript.src).href;      // the companion page loads this file from one folder up
  window.SIRK_CHANNEL = /^dev[.-]/.test(host) || host === 'localhost' || host === '127.0.0.1' ? 'dev' : /^v5[.-]/.test(host) ? 'v5' : 'live';
  function onReady(f) { if (document.body) f(); else document.addEventListener('DOMContentLoaded', f); }
  if (window.SIRK_CHANNEL === 'dev' || window.SIRK_CHANNEL === 'v5') onReady(function () {
    var t = document.createElement('div'); t.className = 'devtag'; t.textContent = window.SIRK_CHANNEL === 'v5' ? 'V5' : 'DEV'; document.body.appendChild(t);
  });
  if (!('serviceWorker' in navigator) || !window.isSecureContext) return;
  var tapped = false;
  function offer(w) {
    onReady(function () {
      if (document.getElementById('upd')) return;
      var b = document.createElement('div'); b.id = 'upd';
      b.innerHTML = '<span>A new version of Tales of Sirk is ready.</span><button type="button">Reload</button><button type="button" class="later" aria-label="Later">✕</button>';
      b.querySelector('button').onclick = function () { tapped = true; w.postMessage('skip'); };
      b.querySelector('.later').onclick = function () { b.parentNode.removeChild(b); };
      document.body.appendChild(b);
    });
  }
  navigator.serviceWorker.addEventListener('controllerchange', function () { if (tapped) location.reload(); });
  navigator.serviceWorker.register(SW).then(function (reg) {
    if (reg.waiting && navigator.serviceWorker.controller) offer(reg.waiting);
    reg.addEventListener('updatefound', function () {
      var w = reg.installing; if (!w) return;
      w.addEventListener('statechange', function () { if (w.state === 'installed' && navigator.serviceWorker.controller) offer(w); });
    });
    document.addEventListener('visibilitychange', function () { if (!document.hidden) reg.update().catch(function () {}); });
  }).catch(function () { /* not allowed here (for example inside Claude): the game still runs */ });
})();
