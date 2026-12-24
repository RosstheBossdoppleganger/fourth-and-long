// Fourth & Long: keeps a copy of the game on the phone so it opens with no signal.
// The page itself is fetched fresh when there's internet (so updates show up right away),
// and the saved copy is used when there isn't.
const CACHE = 'fourth-and-long-v73';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
const save = (req, res) => { if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); } return res; };
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === location.origin) {
    // network first, with a 10-second limit on a weak signal, then the saved copy
    e.respondWith(new Promise(resolve => {
      let done = false;
      const fallback = () => caches.match(req).then(m => m || caches.match('index.html')).then(m => { if (!done && m) { done = true; resolve(m); } });
      const timer = setTimeout(fallback, 10000);
      fetch(req, { cache: 'no-cache' }).then(res => { clearTimeout(timer); save(req, res); if (!done) { done = true; resolve(res); } })
        .catch(() => { clearTimeout(timer); fallback().then(() => { if (!done) { done = true; resolve(Response.error()); } }); });
    }));
  } else if (/fonts\.(googleapis|gstatic)\.com$/.test(url.hostname) || /cdn\.jsdelivr\.net$/.test(url.hostname)) {
    // fonts and the online-play helper: saved the first time, then used from the phone
    e.respondWith(caches.match(req).then(m => m || fetch(req).then(res => save(req, res))));
  }
});
