import assert from "node:assert/strict";
import test from "node:test";
import { idf, termScore } from "../js/bm25.js";

test("rarer words weigh more and idf is never negative", () => {
  assert.ok(idf(1000, 5) > idf(1000, 500));
  assert.ok(idf(10, 10) > 0);
});

test("repeats saturate and long sections are penalised", () => {
  const score = (f, length) => termScore(f, length, 100, 1);
  assert.ok(score(2, 100) - score(1, 100) > score(9, 100) - score(8, 100));
  assert.ok(score(3, 50) > score(3, 300));
  assert.equal(score(1, 100), 1);
});
