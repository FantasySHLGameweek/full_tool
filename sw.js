/* Service worker för Fantasy Rinken (installerbar app / PWA).
   Sidan visas direkt från den sparade kopian och uppdateras i bakgrunden (ny version syns vid nästa besök).
   Bilder (img/, ikoner) har innehållet i filnamnet och hämtas bara en gång.
   Data (Statnet-filen och Fantasy SHL) hämtas alltid färskt och cachas aldrig här. */
var VERSION = 'fr-2.2.24';
var IMG = 'fr-img'; // bilder sparas mellan versioner (namnet ändras när bilden ändras)
var SHELL = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-180.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) { return c.addAll(SHELL); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== VERSION && k !== IMG; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return; // Fantasy SHL m.m.: rör inte
  if (url.pathname.indexOf('/data/') >= 0) return;                               // Statnet- och planeringsdata: alltid färsk
  if (/\/img\/[^/]+$/.test(url.pathname)) {                                       // bilder: sparad kopia, annars nätet (en gång)
    e.respondWith(caches.open(IMG).then(function (c) {
      return c.match(e.request).then(function (hit) {
        return hit || fetch(e.request).then(function (res) { if (res && res.ok) c.put(e.request, res.clone()); return res; });
      });
    }));
    return;
  }
  // Sidan: sparad kopia direkt om den finns, och samtidigt en ny hämtning som uppdaterar kopian till nästa besök.
  // Finns ingen kopia: nätet. Saknas nätet: sparad startsida.
  e.respondWith(caches.open(VERSION).then(function (c) {
    return c.match(e.request).then(function (hit) {
      var net = fetch(e.request).then(function (res) { if (res && res.ok) c.put(e.request, res.clone()); return res; });
      if (hit) { e.waitUntil(net.catch(function () {})); return hit; }
      return net.catch(function () { return c.match('index.html'); });
    });
  }));
});
