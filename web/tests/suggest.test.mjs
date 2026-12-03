import assert from "node:assert/strict";
import test from "node:test";
import { complete, lastWord } from "../js/suggest.js";
import { realEngine } from "./helpers.mjs";

const words = [["arjuna", 9], ["arrow", 12], ["art", 3], ["bow", 20]];

test("completions start at two letters, most widespread first", () => {
  assert.deepEqual(complete(words, "a"), []);
  assert.deepEqual(complete(words, "ar"), ["arrow", "arjuna", "art"]);
  assert.deepEqual(complete(words, "ar", 1), ["arrow"]);
  assert.deepEqual(complete(words, "zz"), []);
});

test("only the word being typed is completed", () => {
  assert.deepEqual(lastWord('"son of Ku'), { head: '"son of ', prefix: "ku" });
  assert.deepEqual(lastWord("Bhīsh"), { head: "", prefix: "bhish" });
  assert.equal(lastWord("bow "), null);
});

test("real list: every name completes, quickly", async () => {
  const engine = await realEngine();
  const list = await engine.store.json("index/suggest.json");
  const present = new Set(list.map(([w]) => w));
  const missing = engine.meta.names.filter((n) => !present.has(n));
  assert.deepEqual(missing, []);
  assert.ok(complete(list, "dh").includes("dhritarashtra"));
  const started = performance.now();
  for (const prefix of ["ar", "th", "sa", "pa", "kr"]) assert.equal(complete(list, prefix).length, 8);
  assert.ok(performance.now() - started < 50);
});
