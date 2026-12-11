// Only the public app shell is cached. Never cache API requests, email
// redirects, session URLs, or personalized HTTP responses.
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(cacheName)
      .then((cache) =>
        cache.addAll(files.map((url) => new Request(url, { cache: "reload" }))),
      ),
  );
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key.startsWith("penny-shell-") && key !== cacheName)
          await caches.delete(key);
      }
      await self.clients.claim();
    })(),
  );
});
self.addEventListener("fetch", (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (
    req.method !== "GET" ||
    url.origin !== self.location.origin ||
    url.search ||
    !files.includes(url.pathname)
  )
    return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(cacheName);
      if (req.mode === "navigate") {
        try {
          const response = await fetch(req);
          if (response.ok || response.status < 500) return response;
        } catch {}
      }
      return (await cache.match(url.pathname)) || fetch(req);
    })(),
  );
});
