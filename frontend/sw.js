const prefix = "household-hub-shell-";
const cacheName = `${prefix}${revision}`;
const precached = new Set(assets);

async function notifyClients(event, level, fields = {}) {
  const clients = await self.clients.matchAll({
    includeUncontrolled: true,
    type: "window",
  });
  for (const client of clients) {
    client.postMessage({
      type: "log",
      event,
      level,
      fields,
      version: revision,
    });
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(cacheName)
      .then((cache) =>
        cache.addAll(
          [shell, ...assets].map(
            (path) =>
              new Request(path, { credentials: "omit", priority: "low" }),
          ),
        ),
      )
      .catch(async (error) => {
        await notifyClients("service_worker.precache_failed", "error", {
          "error.type": error?.name ?? "Error",
        });
        throw error;
      }),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then(async (keys) => {
      await Promise.all(
        keys
          .filter(
            (key) =>
              (key.startsWith(prefix) && key !== cacheName) ||
              key.startsWith("household-hub-assets-"),
          )
          .map((key) => caches.delete(key)),
      );
      await self.clients.claim();
      await notifyClients("service_worker.activated", "info");
    }),
  );
});

async function navigate(request) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(shell);
  if (cached) return cached;
  await notifyClients("service_worker.navigation_fallback", "info");
  return fetch(request);
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (
    request.method !== "GET" ||
    url.origin !== self.location.origin ||
    url.pathname === "/api" ||
    url.pathname.startsWith("/api/")
  )
    return;

  if (request.mode === "navigate") {
    event.respondWith(navigate(request));
  } else if (!url.search && precached.has(url.pathname)) {
    event.respondWith(
      caches.open(cacheName).then(async (cache) => {
        // The build's public assets have identical bytes regardless of Origin.
        return (
          (await cache.match(request, { ignoreVary: true })) ?? fetch(request)
        );
      }),
    );
  }
});
