/* DEAR DANBI — minimal network-first service worker (PWA install support)
 * - Same-origin GET only: navigation + static assets are fetched from the network first,
 *   and only used as an offline fallback from cache when the network is unavailable.
 * - Everything else (Supabase API/Auth/Storage, any cross-origin request, non-GET, range requests)
 *   is never intercepted or cached — it goes straight to the network.
 */
const CACHE = 'dear-danbi-shell-v2';
const OFFLINE_KEY = '/index.html';

self.addEventListener('install', function () {
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  const req = event.request;
  if (req.method !== 'GET') return;
  if (req.headers.has('range')) return;

  let url;
  try { url = new URL(req.url); } catch (e) { return; }
  // Never touch cross-origin requests (Supabase API/Auth/Storage, etc.)
  if (url.origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then(function (res) {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then(function (c) { c.put(OFFLINE_KEY, copy); }).catch(function () {});
          }
          return res;
        })
        .catch(function () {
          return caches.match(OFFLINE_KEY).then(function (hit) { return hit || Response.error(); });
        })
    );
    return;
  }

  // Same-origin static assets: network first, cache copy as offline fallback.
  event.respondWith(
    fetch(req)
      .then(function (res) {
        if (res && res.ok && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(req, copy); }).catch(function () {});
        }
        return res;
      })
      .catch(function () {
        return caches.match(req).then(function (hit) { return hit || Response.error(); });
      })
  );
});
