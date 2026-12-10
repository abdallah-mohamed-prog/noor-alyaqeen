/* Starts the offline cache for the web version. Inside the Android WebView (or from file://) the
   service worker is removed instead, because the APK already ships every file locally. */
(function () {
    var wv = false;
    try {
        wv = !!window.Android || location.protocol === 'file:' || /; wv\)/.test(navigator.userAgent);
    } catch (e) { wv = false; }
    if (!('serviceWorker' in navigator)) return;
    var wipe = function () {
        try { navigator.serviceWorker.getRegistrations().then(function (rs) { rs.forEach(function (r) { r.unregister(); }); }); } catch (e) { /* ignore */ }
        try { if (window.caches) caches.keys().then(function (ks) { ks.forEach(function (k) { caches.delete(k); }); }); } catch (e) { /* ignore */ }
    };
    if (wv) { wipe(); return; }
    try {
        navigator.serviceWorker.register('sw.js', { scope: './' }).catch(function () { /* offline cache is optional */ });
    } catch (e) { /* ignore */ }
    try {
        if (window.caches) caches.keys().then(function (ks) {
            ks.forEach(function (k) { if (k.indexOf('nq-') !== 0) caches.delete(k); });
        });
    } catch (e) { /* ignore */ }
})();
