// Mirrors indexer/normalize.py (contracts/index-format.md).
import { stem } from "./porter.js";

const COMBINING = /\p{M}/gu;
const POSSESSIVE = /(?<=[a-z0-9])['’]s(?![a-z0-9])/g;
const TOKEN = /[a-z0-9]+/g;

const foldChar = (ch) => ch.normalize("NFD").replace(COMBINING, "").toLowerCase();

// Every word in order with its place in the original string.
export function tokensWithOffsets(text) {
  let folded = "";
  const origin = [];
  let offset = 0;
  for (const ch of text) {
    const plain = ch.charCodeAt(0) < 128 ? ch.toLowerCase() : foldChar(ch);
    for (let i = 0; i < plain.length; i++) origin.push([offset, offset + ch.length]);
    folded += plain;
    offset += ch.length;
  }
  // Blank out possessive endings without changing any offsets.
  const cleaned = folded.replace(POSSESSIVE, (m) => " ".repeat(m.length));
  const tokens = [];
  for (const match of cleaned.matchAll(TOKEN)) {
    tokens.push({
      token: match[0],
      start: origin[match.index][0],
      end: origin[match.index + match[0].length - 1][1],
    });
  }
  return tokens;
}

export const tokenize = (text) => tokensWithOffsets(text).map((t) => t.token);

export function createTerms(meta) {
  const stopwords = new Set(meta.stopwords);
  const names = new Set(meta.names);
  const cache = new Map();
  return {
    isStopword: (token) => stopwords.has(token),
    isName: (token) => names.has(token),
    term(token) {
      let value = cache.get(token);
      if (value === undefined) {
        value = stopwords.has(token) || names.has(token) || token.length < 3 || !/^[a-z]+$/.test(token)
          ? token
          : stem(token);
        cache.set(token, value);
      }
      return value;
    },
  };
}

export const prefixOf = (term) => (term.length > 1 ? term.slice(0, 2) : term + "_");
