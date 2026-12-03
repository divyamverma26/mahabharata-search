import assert from "node:assert/strict";
import test from "node:test";
import { LruCache, Store } from "../js/store.js";

test("the least recently used entry is evicted", () => {
  const cache = new LruCache(2);
  cache.set("a", 1);
  cache.set("b", 2);
  cache.get("a");
  cache.set("c", 3);
  assert.equal(cache.get("b"), undefined);
  assert.equal(cache.get("a"), 1);
});

test("parallel loads share one read and a failure can be retried", async () => {
  let calls = 0;
  const store = new Store(async () => {
    calls++;
    if (calls === 1) throw new Error("offline");
    return new TextEncoder().encode('{"ok":true}');
  });
  await assert.rejects(store.json("x"), /offline/);
  const [a, b] = await Promise.all([store.json("x"), store.json("x")]);
  assert.equal(a, b);
  assert.equal(calls, 2);
});
