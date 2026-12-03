import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { realEngine } from "./helpers.mjs";

const engine = await realEngine();
const expected = JSON.parse(await readFile(new URL("./fixtures/top.json", import.meta.url)));

for (const [query, ids] of Object.entries(expected)) {
  test(`top results stay put: ${query}`, async () => {
    const page = await engine.search(query);
    assert.deepEqual(page.results.slice(0, 5).map((r) => r.id), ids);
  });
}

test("a result carries book, section, title and a highlighted snippet", async () => {
  const page = await engine.search("arjuna bow");
  assert.equal(page.results.length, 10);
  for (const r of page.results) {
    assert.ok(r.bookName && r.label && r.title);
    assert.ok(r.snippet.some((s) => s.hit));
  }
  const scores = page.results.map((r) => r.score);
  assert.deepEqual(scores, [...scores].sort((a, b) => b - a));
});

test("pages do not overlap", async () => {
  const one = await engine.search("arjuna", { page: 1 });
  const two = await engine.search("arjuna", { page: 2 });
  assert.equal(two.page, 2);
  const ids = new Set(one.results.map((r) => r.id));
  assert.ok(two.results.every((r) => !ids.has(r.id)));
});

test("book filter", async () => {
  const page = await engine.search("bhishma", { book: 6 });
  assert.ok(page.total > 0 && page.results.every((r) => r.book === 6));
});

test("extra words add matches at a lower weight", async () => {
  const plain = await engine.search("partha");
  const wider = await engine.search("partha", { extra: [{ word: "Dhananjaya", weight: 0.6 }] });
  assert.ok(wider.total > plain.total);
  assert.ok(wider.keys.includes("dhananjaya"));
  const exact = await engine.search("partha", { extra: [{ word: "partha" }] });
  assert.equal(exact.results[0].score, plain.results[0].score);
});

test("difficult queries give reasons", async () => {
  assert.equal((await engine.search("   ")).reason, "empty");
  assert.equal((await engine.search("of the and")).reason, "stopwords");
  const none = await engine.search("qqqzz xxqvv");
  assert.equal(none.reason, "none");
  assert.ok(none.dropSuggestion);
  const partial = await engine.search("arjuna qqqzz");
  assert.deepEqual(partial.missing, ["qqqzz"]);
  assert.ok(partial.total > 0);
  assert.equal((await engine.search("constructor __proto__ toString")).reason === "empty", false);
});

test("a repeat query takes under 50 ms", async () => {
  await engine.search("arjuna bow krishna");
  const started = performance.now();
  await engine.search("arjuna bow krishna");
  assert.ok(performance.now() - started < 50);
});

test("sections can be read by id", async () => {
  const first = await engine.section(0);
  assert.equal(first.bookName, "Adi Parva");
  assert.equal(await engine.section(-1), null);
});

test("reading order sorts by position in the epic", async () => {
  const page = await engine.search("arjuna", { sort: "order" });
  const ids = page.results.map((r) => r.id);
  assert.deepEqual(ids, [...ids].sort((a, b) => a - b));
});
