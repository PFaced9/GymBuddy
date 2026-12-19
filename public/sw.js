/* GymBuddy service worker: lets the app open and log workouts with no signal.
 * All data lives in IndexedDB on the device, so offline only needs the app's own HTML + JS/CSS. */
const VERSION = "v1";
const PAGES = `gb-pages-${VERSION}`;
const ASSETS = `gb-assets-${VERSION}`;
const ROUTES = ["/", "/session", "/splits", "/history", "/exercises", "/muscles", "/progress", "/settings"];
const SLOW_MS = 3000; // on a weak gym connection, fall back to the saved page rather than hang

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const pages = await caches.open(PAGES);
    const assets = await caches.open(ASSETS);
    const urls = new Set();
    await Promise.all(ROUTES.map(async (route) => {
      try {
        const res = await fetch(route, { cache: "reload" });
        if (!res.ok) return;
        await pages.put(route, res.clone());
        (await res.text()).match(/\/_next\/static\/[^"'\\\s<>)]+/g)?.forEach((u) => urls.add(u));
      } catch { /* offline during install: the page gets cached on first visit instead */ }
    }));
    // Stylesheets reference fonts; grab those too so the first offline open looks right.
    await Promise.all([...urls].map(async (u) => {
      try {
        const res = await fetch(u);
        if (!res.ok) return;
        await assets.put(u, res.clone());
        if (u.endsWith(".css")) {
          (await res.text()).match(/\/_next\/static\/media\/[^)"']+/g)?.forEach(async (f) => {
            try { if (!(await assets.match(f))) await assets.add(f); } catch { /* font optional */ }
          });
        }
      } catch { /* asset optional: cached at runtime when requested */ }
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith("gb-") && key !== PAGES && key !== ASSETS) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/")) {
    event.respondWith(cacheFirst(req));
  } else if (req.mode === "navigate") {
    event.respondWith(navigate(req, url));
  }
});

// Hashed build files never change under the same URL, so cache-first is always correct.
async function cacheFirst(req) {
  const cache = await caches.open(ASSETS);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) cache.put(req, res.clone());
  return res;
}

// Pages: network first (so a new deploy shows up), saved copy when offline or slow. Keyed by path only,
// so /session?id=… all share the one cached /session page.
async function navigate(req, url) {
  const cache = await caches.open(PAGES);
  const key = url.pathname;
  const cached = await cache.match(key);
  const net = fetch(req).then((res) => { if (res.ok) cache.put(key, res.clone()); return res; });
  net.catch(() => {});
  try {
    if (!cached) return await net;
    return await Promise.race([net, new Promise((_, reject) => setTimeout(() => reject(new Error("slow")), SLOW_MS))]);
  } catch {
    if (cached) return cached;
    if (await cache.match("/")) return Response.redirect("/", 302); // page never visited: land on Home (shows "Resume" for an open workout)
    return new Response("You're offline and this page hasn't been saved yet.", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
}
