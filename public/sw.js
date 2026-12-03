/* Offline support for the home-screen app.
 * - Install: every app file is downloaded up front (the list is written in at
 *   export time), so screens and languages you haven't opened yet still work offline.
 * - Navigations: network first, fall back to the cached app shell.
 * - Hashed static assets (/_expo, /assets, /icons): cache first.
 * BUILD_ID is replaced at export time so each deploy gets a fresh cache. */
const CACHE = 'doit-__BUILD_ID__';
const PRECACHE = ['/', '/manifest.json'] /* __PRECACHE__ */;

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))),
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  // Static pages outside the app (the privacy policy) go straight to the network,
  // and must never replace the cached app shell.
  if (url.pathname === '/privacy' || url.pathname === '/privacy.html') return;

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          // Only a good page replaces the offline copy (never an error page).
          if (res.ok && res.type === 'basic') {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put('/', copy));
          }
          return res;
        })
        .catch(() => caches.match('/')),
    );
    return;
  }

  event.respondWith(
    caches.match(req).then(
      (hit) =>
        hit ||
        fetch(req).then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        }),
    ),
  );
});
