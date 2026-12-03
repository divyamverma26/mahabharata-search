import { topK } from "./heap.js";
import { tokenize } from "./text.js";

export const LIMIT = 8;
export const MIN_LETTERS = 2;

const better = (a, b) => a[1] > b[1] || (a[1] === b[1] && a[0] < b[0]);

// First index whose word is not below the prefix.
export function lowerBound(words, prefix) {
  let low = 0;
  let high = words.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (words[middle][0] < prefix) low = middle + 1;
    else high = middle;
  }
  return low;
}

export function complete(words, prefix, limit = LIMIT) {
  if (prefix.length < MIN_LETTERS) return [];
  const range = [];
  for (let i = lowerBound(words, prefix); i < words.length && words[i][0].startsWith(prefix); i++) {
    range.push(words[i]);
  }
  return topK(range, limit, better).map(([word]) => word);
}

// The word still being typed: what to complete and what to keep.
export function lastWord(value) {
  const match = value.match(/[\p{L}\p{M}]+$/u);
  if (!match) return null;
  const tokens = tokenize(match[0]);
  return tokens.length === 1 ? { head: value.slice(0, match.index), prefix: tokens[0] } : null;
}
