import assert from "node:assert/strict";
import test from "node:test";
import { alignedStarts, matchPhrase, splitQuery } from "../js/phrase.js";
import { highlight } from "../js/snippet.js";
import { createTerms, tokenize } from "../js/text.js";
import { realEngine } from "./helpers.mjs";

const engine = await realEngine();

test("quotes are split out; unbalanced ones stay ordinary text", () => {
  assert.deepEqual(splitQuery('bow "son of Kunti" \u201cthe king\u201d').phrases, ["son of Kunti", "the king"]);
  assert.deepEqual(splitQuery('"son of').phrases, []);
});

test("positions must line up side by side", () => {
  assert.deepEqual(alignedStarts([[1, 10, 20], [11, 25], [12]]), [10]);
  assert.deepEqual(alignedStarts([[5], [7]]), []);
  const found = matchPhrase([new Map([[1, [0]], [2, [3]]]), new Map([[2, [4]]])]);
  assert.deepEqual([...found], [[2, [3]]]);
});

test("the whole phrase is marked once", () => {
  const terms = createTerms({ stopwords: ["of"], names: ["kunti"] });
  const parts = highlight("The son of Kunti, a son.", new Set(), terms, [["son", "of", "kunti"]]);
  assert.deepEqual(parts.filter((p) => p.hit).map((p) => p.text), ["son of Kunti"]);
});

const holds = (text, phrase) => {
  const keys = tokenize(text).map((t) => engine.terms.term(t));
  const want = tokenize(phrase).map((t) => engine.terms.term(t));
  return keys.some((_, i) => want.every((w, j) => keys[i + j] === w));
};

test('every result of "son of Kunti" holds the phrase and marks it', async () => {
  const page = await engine.search('"son of Kunti"');
  assert.ok(page.total > 100);
  for (const r of page.results) {
    assert.ok(holds((await engine.section(r.id)).text, "son of Kunti"));
    assert.ok(r.snippet.some((s) => s.hit && /sons? of Kunti/i.test(s.text)), r.title);
  }
});

test("unquoted words only rank within the phrase's sections", async () => {
  const alone = await engine.search('"son of Kunti"');
  const more = await engine.search('"son of Kunti" gandiva');
  assert.equal(more.total, alone.total);
  assert.notDeepEqual(more.results.map((r) => r.id), alone.results.map((r) => r.id));
});

test("two phrases must both be present; an absent one is reported", async () => {
  const both = await engine.search('"son of Kunti" "son of Radha"');
  for (const r of both.results) {
    const { text } = await engine.section(r.id);
    assert.ok(holds(text, "son of Kunti") && holds(text, "son of Radha"));
  }
  const none = await engine.search('"Kunti of son bow dice"');
  assert.equal(none.reason, "none");
  assert.ok(none.phraseNotFound);
});

test("a phrase of common words works", async () => {
  assert.ok((await engine.search('"of the"')).total > 0);
});
