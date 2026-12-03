import assert from "node:assert/strict";
import test from "node:test";
import { loadRecent, parseHash, saveRecent, toHash } from "../js/state.js";

test("state survives a round trip through the address", () => {
  const state = { q: 'son of "Kunti" & <b>', page: 3, book: 5, sort: "order", read: 0, view: null, without: ["partha"] };
  assert.deepEqual(parseHash(toHash(state)), state);
});

test("bad values fall back to safe ones", () => {
  const state = parseHash("#page=-2&book=99&sort=zzz&read=abc&view=nope");
  assert.deepEqual([state.page, state.book, state.sort, state.read, state.view], [1, null, "relevance", null, null]);
});

test("recent searches keep the newest three without repeats", () => {
  const data = new Map();
  const storage = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) };
  for (const q of ["a", "b", "c", "A", "d"]) saveRecent(storage, q);
  assert.deepEqual(loadRecent(storage), ["d", "A", "c"]);
});

test("blocked storage is harmless", () => {
  const blocked = { getItem: () => { throw new Error("no"); }, setItem: () => { throw new Error("no"); } };
  saveRecent(blocked, "x");
  saveRecent(null, "x");
  assert.deepEqual(loadRecent(blocked), []);
});
