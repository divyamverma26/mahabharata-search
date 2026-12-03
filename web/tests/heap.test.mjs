import assert from "node:assert/strict";
import test from "node:test";
import { topK } from "../js/heap.js";

const better = (a, b) => a.score > b.score || (a.score === b.score && a.id < b.id);
const sorted = (items, k) => [...items].sort((a, b) => b.score - a.score || a.id - b.id).slice(0, k);

test("top-k matches a full sort, ties included", () => {
  let seed = 7;
  const random = () => (seed = (seed * 1103515245 + 12345) % 2147483648);
  for (let round = 0; round < 200; round++) {
    const items = Array.from({ length: random() % 60 }, (_, id) => ({ id, score: random() % 11 }));
    const k = random() % 15;
    assert.deepEqual(topK(items, k, better), sorted(items, k));
  }
});
