// Keeps index files in Cache Storage, which GitHub Pages' short cache headers
// cannot do. Files are cached per build (?v=<version>); meta.json is always
// fetched first so a new build is noticed at once.

const PREFIX = "index-";
const LIMIT_BYTES = 20 * 1024 * 1024;
const META = "mahabharata-meta";

const sizes = new Map(); // url -> bytes, for the current cache

async function dropOldBuilds(version) {
  for (const name of await caches.keys()) {
    if (name.startsWith(PREFIX) && name !== PREFIX + version) {
      await caches.delete(name);
      sizes.clear();
    }
  }
}

async function sizeOf(cache, request) {
  let bytes = sizes.get(request.url);
  if (bytes === undefined) {
    const response = await cache.match(request);
    bytes = response ? (await response.blob()).size : 0;
    sizes.set(request.url, bytes);
  }
  return bytes;
}

// cache.keys() is in insertion order and a hit re-inserts, so the front of the
// list is what was used longest ago.
async function trim(cache, limit) {
  const requests = await cache.keys();
  const each = [];
  for (const request of requests) each.push(await sizeOf(cache, request));
  let total = each.reduce((a, b) => a + b, 0);
  for (let i = 0; total > limit && i < requests.length - 1; i++) {
    await cache.delete(requests[i]);
    sizes.delete(requests[i].url);
    total -= each[i];
  }
}

async function versioned(request, version, limit = LIMIT_BYTES) {
  const cache = await caches.open(PREFIX + version);
  const hit = await cache.match(request);
  if (hit) {
    await cache.put(request, hit.clone());
    return hit;
  }
  const response = await fetch(request);
  if (response.ok) {
    await cache.put(request, response.clone());
    await trim(cache, limit);
  }
  return response;
}

async function metadata(request) {
  const cache = await caches.open(META);
  try {
    const response = await fetch(request);
    if (response.ok) {
      const { version } = await response.clone().json();
      await cache.put(request, response.clone());
      await dropOldBuilds(version);
    }
    return response;
  } catch (error) {
    const saved = await cache.match(request);
    if (saved) return saved;
    throw error;
  }
}

// Which strategy applies to a URL, or null to leave it to the network.
function route(url, scope) {
  if (!url.href.startsWith(scope)) return null;
  const path = url.href.slice(scope.length).split("?")[0];
  if (path === "index/meta.json") return { kind: "meta" };
  const version = url.searchParams.get("v");
  if (/^(index|docs)\//.test(path) && /^[0-9a-f]{8}$/.test(version || "")) return { kind: "file", version };
  return null;
}

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const found = route(new URL(event.request.url), self.registration.scope);
  if (!found) return;
  const answer = found.kind === "meta" ? metadata(event.request) : versioned(event.request, found.version);
  // If the cache itself fails (full, blocked), go to the network.
  event.respondWith(answer.catch(() => fetch(event.request)));
});
