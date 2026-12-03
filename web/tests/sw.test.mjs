import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";

function load(network) {
  const stores = new Map();
  const open = (name) => {
    if (!stores.has(name)) stores.set(name, new Map());
    const map = stores.get(name);
    return {
      match: async (r) => map.get(r.url)?.clone(),
      put: async (r, response) => { map.delete(r.url); map.set(r.url, response); },
      delete: async (r) => map.delete(r.url),
      keys: async () => [...map.keys()].map((url) => ({ url })),
    };
  };
  const context = vm.createContext({
    URL, Response, Map,
    self: { addEventListener: () => {} },
    caches: { open: async (n) => open(n), keys: async () => [...stores.keys()], delete: async (n) => stores.delete(n) },
    fetch: network,
  });
  return { context, stores };
}

const source = await readFile(new URL("../sw.js", import.meta.url), "utf8");
const worker = (network) => {
  const { context, stores } = load(network);
  vm.runInContext(source + "\n;globalThis.api = { route, versioned, metadata };", context);
  return { ...context.api, stores };
};

const SCOPE = "https://x.github.io/mahabharata-search/";
const request = (path) => ({ url: SCOPE + path });

test("only versioned index files and the metadata are intercepted", () => {
  const { route } = worker();
  const kind = (path) => route(new URL(SCOPE + path), SCOPE)?.kind ?? null;
  assert.equal(kind("index/meta.json"), "meta");
  assert.equal(kind("index/terms/ar.json?v=0123abcd"), "file");
  assert.equal(kind("docs/4.json?v=0123abcd"), "file");
  assert.equal(kind("index/terms/ar.json"), null);
  assert.equal(kind("js/app.js?v=0123abcd"), null);
  assert.equal(route(new URL("https://other.test/index/meta.json"), SCOPE), null);
});

test("a file is fetched once, and the least recently used is evicted", async () => {
  const fetched = [];
  const w = worker(async (r) => (fetched.push(r.url), new Response("x".repeat(10))));
  const get = (path) => w.versioned(request(path), "aaaaaaaa", 25);
  await get("a");
  await get("b");
  await get("a");
  await get("c");
  assert.equal(fetched.length, 3);
  assert.deepEqual([...w.stores.get("index-aaaaaaaa").keys()], [SCOPE + "a", SCOPE + "c"]);
});

test("new metadata drops old builds; offline falls back to the saved copy", async () => {
  let online = true;
  const w = worker(async () => {
    if (!online) throw new Error("offline");
    return Response.json({ version: "bbbbbbbb" });
  });
  w.stores.set("index-aaaaaaaa", new Map());
  w.stores.set("index-bbbbbbbb", new Map());
  await w.metadata(request("index/meta.json"));
  assert.ok(!w.stores.has("index-aaaaaaaa") && w.stores.has("index-bbbbbbbb"));
  online = false;
  assert.equal((await (await w.metadata(request("index/meta.json"))).json()).version, "bbbbbbbb");
});
