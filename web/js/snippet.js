import { tokensWithOffsets } from "./text.js";

export const WINDOW = 32;

// Split text into segments, marking the tokens whose term is wanted.
function segments(text, tokens, from, to, wanted, terms) {
  const out = [];
  let cursor = from;
  const push = (value, hit) => {
    if (!value) return;
    const last = out[out.length - 1];
    if (last && last.hit === hit) last.text += value;
    else out.push({ text: value, hit });
  };
  for (const t of tokens) {
    if (t.start < from || t.end > to) continue;
    if (!wanted.has(terms.term(t.token))) continue;
    push(text.slice(cursor, t.start), false);
    out.push({ text: text.slice(t.start, t.end), hit: true });
    cursor = t.end;
  }
  push(text.slice(cursor, to), false);
  return out;
}

export function highlight(text, wanted, terms) {
  return segments(text, tokensWithOffsets(text), 0, text.length, wanted, terms);
}

// The window of words covering the most distinct wanted terms, then the most hits.
export function snippet(text, wanted, terms, size = WINDOW) {
  const tokens = tokensWithOffsets(text);
  if (!tokens.length) return { segments: [{ text, hit: false }], matched: [] };
  const hits = [];
  tokens.forEach((t, i) => {
    const key = terms.term(t.token);
    if (wanted.has(key)) hits.push({ i, key });
  });

  let best = { start: 0, distinct: 0, count: 0 };
  for (let a = 0; a < hits.length; a++) {
    const seen = new Set();
    let b = a;
    while (b < hits.length && hits[b].i < hits[a].i + size) seen.add(hits[b++].key);
    const count = b - a;
    if (seen.size > best.distinct || (seen.size === best.distinct && count > best.count)) {
      const spare = size - (hits[b - 1].i - hits[a].i + 1);
      best = { start: Math.max(0, hits[a].i - Math.floor(spare / 2)), distinct: seen.size, count };
    }
  }

  const first = Math.min(best.start, Math.max(0, tokens.length - size));
  const last = Math.min(tokens.length, first + size) - 1;
  const from = first === 0 ? 0 : tokens[first].start;
  const to = last === tokens.length - 1 ? text.length : tokens[last].end;
  const result = segments(text, tokens, from, to, wanted, terms);
  for (const s of result) s.text = s.text.replace(/\s+/g, " ");
  if (from > 0) result.unshift({ text: "…", hit: false });
  if (to < text.length) result.push({ text: "…", hit: false });
  const matched = [...new Set(result.filter((s) => s.hit).map((s) => s.text))];
  return { segments: result, matched };
}
