const CACHE_NAME = "varsna-pages-v4";
const ASSETS = [
  "./",
  "./index.html",
  "./calc.html",
  
  "./teacher.html",
  "./index.html",
  "./styles.css",
  "./offline_exam.js",
  "./braille.js",
  "./math_editor.js",
  "./math_engine.js",
  "./graph_renderer.js",
  "./app.js",
  "./manifest.json",
  "./logo.jpg",
  "./bg.jpg",
  "./favicon-48.png",
  "./favicon-96.png",
  "./favicon-192.png",
  "./apple-touch-icon.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

// Network-first with offline fallback: always serves fresh updates when online,
// while still working 100% offline from cache!
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (
    event.request.method !== "GET" ||
    url.pathname.startsWith("./api/") ||
    url.pathname === "./health"
  ) {
    return;
  }
  event.respondWith(
    fetch(event.request)
      .then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return res;
      })
      .catch(() => caches.match(event.request))
  );
});
