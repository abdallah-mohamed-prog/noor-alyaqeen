/* Offline cache for the web version only. The APK ships its files locally and removes this worker. */
var CACHE = 'nq-v1.11.1-web5';
var CORE = ['./', 'index.html', 'app.js', 'app.css', 'init.js', 'manifest.webmanifest', 'logo.svg', 'icon-192.png', 'icon-512.png',
    'data/index.json', 'data/ids.json', 'data/quran.json', 'data/hadith.json', 'data/seerah.json', 'data/prophets.json',
    'data/worship.json', 'data/caliphs.json', 'data/mustknow.json',
    'fonts/amiri-quran-ar.woff2', 'fonts/amiri-quran-lat.woff2'];
/* Files whose absence means the game cannot work offline: a failure here must fail the install. */
var REQUIRED = ['index.html', 'app.js', 'app.css', 'data/index.json', 'data/ids.json'];

self.addEventListener('install', function (e) {
    e.waitUntil(caches.open(CACHE).then(function (c) {
        return Promise.all(CORE.map(function (u) {
            var r = new Request(u, { cache: 'reload' });
            if (REQUIRED.indexOf(u) >= 0) return c.add(r);
            return c.add(r).catch(function () { /* optional file: a miss must not break install */ });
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
