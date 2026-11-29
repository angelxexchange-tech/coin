// Bumped from v1: v1 cached API responses, which are deleted on activate
const CACHE_NAME = "coinswitch-pwa-v2";
const STATIC_ASSETS = [
  "/",
  "/manifest.json",
  "/image/logo-192.png",
  "/image/logo-512.png",
  "/image/maskable-icon-512.png",
  "/image/apple-touch-icon.png",
  "/image/logo-32.png",
  "/favicon.ico"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS);
    })
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames
          .filter((name) => name !== CACHE_NAME)
          .map((name) => caches.delete(name))
      );
    })
  );
  self.clients.claim();
});

function cacheResponse(request, response) {
  if (response && response.status === 200 && response.type === "basic") {
    const responseClone = response.clone();
    caches.open(CACHE_NAME).then((cache) => cache.put(request, responseClone));
  }
  return response;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Never cache API or admin traffic: responses are per-user (the cache ignores the
  // Authorization header) and must always reflect the latest balances and settings
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/admin")) return;

  // Pages: always try the network first so new deploys and settings show up; cache is the offline fallback
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => cacheResponse(request, response))
        .catch(() => caches.match(request).then((cached) => cached || caches.match("/")))
    );
    return;
  }

  // Static assets: serve from cache, refresh in the background
  event.respondWith(
    caches.match(request).then((cachedResponse) => {
      const fetchPromise = fetch(request)
        .then((response) => cacheResponse(request, response))
        .catch(() => cachedResponse);

      return cachedResponse || fetchPromise;
    })
  );
});
