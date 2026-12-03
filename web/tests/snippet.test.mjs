import assert from "node:assert/strict";
import test from "node:test";
import { highlight, snippet } from "../js/snippet.js";
import { createTerms, tokenize } from "../js/text.js";

const terms = createTerms({ stopwords: ["the", "of"], names: ["arjuna", "bhishma"] });

test("tokens match the indexer's rules", () => {
  assert.deepEqual(tokenize("Bhīshma BHISHMA'S Krishna-Dwaipayana,[1]"),
    ["bhishma", "bhishma", "krishna", "dwaipayana", "1"]);
});

test("highlighting lands on the original text", () => {
  const parts = highlight("Bhīshma's bows.", new Set(["bhishma", "bow"]), terms);
  assert.deepEqual(parts.filter((p) => p.hit).map((p) => p.text), ["Bhīshma", "bows"]);
  assert.equal(parts.map((p) => p.text).join(""), "Bhīshma's bows.");
});

test("the snippet window prefers the most distinct words", () => {
  const filler = "word ".repeat(100);
  const text = `Arjuna alone. ${filler}Arjuna drew the bow. ${filler}`;
  const cut = snippet(text, new Set(["arjuna", "bow"]), terms, 12);
  assert.deepEqual(cut.matched, ["Arjuna", "bow"]);
  assert.equal(cut.segments[0].text, "…");
});
