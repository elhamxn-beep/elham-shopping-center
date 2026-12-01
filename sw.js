/* Elham Shopping Center — service worker (offline mode, owner 2026-12-01).
   Caches the app shell so the site opens without internet. Product data is
   cached separately in localStorage by the page (esc_offline_cache);
   Supabase API calls are cross-origin and are NEVER cached here.
   Honest limit: the shell can only be cached after at least one online
   visit — a phone that never loaded the site online has nothing cached. */
var CACHE = "esc-shell-v1";
var SHELL = [
  "./",
  "index.html",
  "privacy.html",
  "assets/manifest.webmanifest",
  "assets/logo.png",
  "assets/icon-192.png",
  "assets/icon-512.png",
  "assets/favicon.png",
  "assets/apple-touch-icon.png"
];
self.addEventListener("install", function(e){
  e.waitUntil(
    caches.open(CACHE).then(function(c){ return c.addAll(SHELL); })
      .then(function(){ return self.skipWaiting(); })
  );
});
self.addEventListener("activate", function(e){
  e.waitUntil(
    caches.keys().then(function(keys){
      return Promise.all(keys.filter(function(k){ return k !== CACHE; }).map(function(k){ return caches.delete(k); }));
    }).then(function(){ return self.clients.claim(); })
  );
});
self.addEventListener("fetch", function(e){
  var req = e.request;
  if (req.method !== "GET") return;
  var url;
  try { url = new URL(req.url); } catch(err){ return; }
  if (url.origin !== self.location.origin) return; /* Supabase + CDNs: network only */
  var isPage = req.mode === "navigate" || (req.headers.get("accept") || "").indexOf("text/html") !== -1;
  if (isPage) {
    /* Pages: network first so updates flow, cache fallback so the site
       still opens offline. */
    e.respondWith(fetch(req).then(function(res){
      var copy = res.clone();
      caches.open(CACHE).then(function(c){ c.put(req, copy); });
      return res;
    }).catch(function(){
      return caches.match(req, { ignoreSearch: true }).then(function(hit){
        return hit || caches.match("index.html");
      });
    }));
  } else {
    /* Assets (images, icons, manifest): cache first, network fills the
       cache. Offline, a previously seen image still shows. */
    e.respondWith(caches.match(req, { ignoreSearch: true }).then(function(hit){
      if (hit) return hit;
      return fetch(req).then(function(res){
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE).then(function(c){ c.put(req, copy); });
        }
        return res;
      }).catch(function(){
        return caches.match(req, { ignoreSearch: true });
      });
    }));
  }
});
