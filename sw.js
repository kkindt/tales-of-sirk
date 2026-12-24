/* Tales of Sirk service worker: plays offline, and updates only when the player taps Reload. */
importScripts('version.js');
var CACHE = 'sirk-' + self.SIRK_VERSION, FONTS = 'sirk-fonts';
var FILES = ['./', 'ui.js', 'app.js', 'data.js', 'v5data.js', 'bench.js', 'version.js', 'pwa.js', 'manifest.webmanifest',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'icons/apple-touch-icon.png',
  'companion/', 'companion/companion.js', 'companion/guide.js', 'companion/demos.js', 'companion/manifest.webmanifest'];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(FILES.map(function (f) { return new Request(f, { cache: 'reload' }); })); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k.indexOf('sirk-') === 0 && k !== CACHE && k !== FONTS; }).map(function (k) { return caches.delete(k); })); }));
});
self.addEventListener('message', function (e) { if (e.data === 'skip') self.skipWaiting(); });
self.addEventListener('fetch', function (e) {
  var r = e.request; if (r.method !== 'GET') return;
  var u = new URL(r.url);
  if (/fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) {      // fonts: use the saved copy, refresh it in the background
    e.respondWith(caches.open(FONTS).then(function (c) { return c.match(r).then(function (hit) {
      var net = fetch(r).then(function (res) { if (res.ok || res.type === 'opaque') c.put(r, res.clone()); return res; }).catch(function () { return hit; });
      return hit || net; }); }));
    return;
  }
  if (u.origin !== location.origin) return;
  var root = new URL('./', self.registration.scope).pathname;
  if (r.mode === 'navigate') {      // the game's own page comes from the cache; other pages (the Playtest Table at table/) from the network; the companion has its own cached page
    if (u.pathname === root || u.pathname === root + 'index.html') e.respondWith(caches.match('./', { cacheName: CACHE }).then(function (hit) { return hit || fetch(r); }));
    else if (u.pathname === root + 'companion/' || u.pathname === root + 'companion/index.html') e.respondWith(caches.match('companion/', { cacheName: CACHE }).then(function (hit) { return hit || fetch(r); }));
    return;
  }
  e.respondWith(caches.match(r, { cacheName: CACHE, ignoreSearch: true }).then(function (hit) { return hit || fetch(r); }));
});
