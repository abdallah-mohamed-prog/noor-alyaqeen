/* Offline cache for the web version only. The APK ships its files locally and removes this worker. */
var CACHE = 'nq-v1.11.1-web2';
var CORE = ['./', 'index.html', 'app.js', 'app.css', 'init.js', 'manifest.webmanifest', 'logo.svg', 'icon-192.png', 'icon-512.png', 'data/index.json', 'data/ids.json'];

self.addEventListener('install', function (e) {
    e.waitUntil(caches.open(CACHE).then(function (c) {
        return Promise.all(CORE.map(function (u) {
            return c.add(new Request(u, { cache: 'reload' })).catch(function () { /* a missing optional file must not break install */ });
        }));
    }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
    e.waitUntil(caches.keys().then(function (ks) {
        return Promise.all(ks.map(function (k) { return k === CACHE ? null : caches.delete(k); }));
    }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
    var req = e.request;
    if (req.method !== 'GET') return;
    var url;
    try { url = new URL(req.url); } catch (x) { return; }
    if (url.origin !== self.location.origin) return;
    e.respondWith(caches.match(req, { ignoreSearch: true }).then(function (hit) {
        if (hit) return hit;
        return fetch(req).then(function (res) {
            if (res && res.status === 200 && res.type === 'basic') {
                var copy = res.clone();
                caches.open(CACHE).then(function (c) { c.put(req, copy); });
            }
            return res;
        }).catch(function () {
            if (req.mode === 'navigate') return caches.match('index.html');
            return new Response('', { status: 504, statusText: 'offline' });
        });
    }));
});
