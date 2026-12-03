import { phraseSpans } from "./phrase.js";
import { tokensWithOffsets } from "./text.js";

export const WINDOW = 32;

// Character ranges to mark: whole phrases, then single wanted words outside them.
function marks(tokens, wanted, terms, phrases) {
  const keys = tokens.map((t) => terms.term(t.token));
  const ranges = [];
  let covered = -1;
  const spans = phraseSpans(keys, phrases);
  let next = 0;
  for (let i = 0; i < tokens.length; i++) {
    while (next < spans.length && spans[next][0] < i) next++;
    if (next < spans.length && spans[next][0] === i && spans[next][1] > covered) {
      let end = spans[next][1];
      // Overlapping occurrences join into one mark.
      for (let n = next + 1; n < spans.length && spans[n][0] <= end; n++) end = Math.max(end, spans[n][1]);
      ranges.push({ first: i, last: end, key: keys.slice(i, end + 1).join(" "), phrase: true });
      covered = end;
      i = end;
    } else if (wanted.has(keys[i])) {
      ranges.push({ first: i, last: i, key: keys[i], phrase: false });
    }
  }
  return ranges;
}

function segments(text, tokens, from, to, ranges) {
  const out = [];
  let cursor = from;
  for (const range of ranges) {
    const start = tokens[range.first].start;
    const end = tokens[range.last].end;
    if (start < from || end > to) continue;
    if (start > cursor) out.push({ text: text.slice(cursor, start), hit: false });
    out.push({ text: text.slice(start, end), hit: true });
    cursor = end;
  }
  if (to > cursor) out.push({ text: text.slice(cursor, to), hit: false });
  return out;
}

export function highlight(text, wanted, terms, phrases = []) {
  const tokens = tokensWithOffsets(text);
  return segments(text, tokens, 0, text.length, marks(tokens, wanted, terms, phrases));
}

// The window of words holding a phrase if any, then the most distinct matches.
export function snippet(text, wanted, terms, size = WINDOW, phrases = []) {
  const tokens = tokensWithOffsets(text);
  if (!tokens.length) return { segments: [{ text, hit: false }], matched: [] };
  const ranges = marks(tokens, wanted, terms, phrases);
  const weight = (r) => (r.phrase ? 100 : 1);

  let best = { start: 0, distinct: 0, count: 0 };
  for (let a = 0; a < ranges.length; a++) {
    const seen = new Map();
    let b = a;
    while (b < ranges.length && (b === a || ranges[b].last < ranges[a].first + size)) {
      seen.set(ranges[b].key, weight(ranges[b]));
      b++;
    }
    const distinct = [...seen.values()].reduce((x, y) => x + y, 0);
    if (distinct > best.distinct || (distinct === best.distinct && b - a > best.count)) {
      const spare = Math.max(0, size - (ranges[b - 1].last - ranges[a].first + 1));
      best = { start: Math.max(0, ranges[a].first - Math.floor(spare / 2)), distinct, count: b - a };
    }
  }

  const first = Math.min(best.start, Math.max(0, tokens.length - size));
  let last = Math.min(tokens.length, first + size) - 1;
  for (const r of ranges) if (r.first <= last && r.last > last) last = r.last;
  const from = first === 0 ? 0 : tokens[first].start;
  const to = last === tokens.length - 1 ? text.length : tokens[last].end;
  const result = segments(text, tokens, from, to, ranges);
  for (const s of result) s.text = s.text.replace(/\s+/g, " ");
  if (from > 0) result.unshift({ text: "\u2026", hit: false });
  if (to < text.length) result.push({ text: "\u2026", hit: false });
  const matched = [...new Set(result.filter((s) => s.hit).map((s) => s.text))];
  return { segments: result, matched };
}
