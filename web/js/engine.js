import { idf, termScore } from "./bm25.js";
import { topK } from "./heap.js";
import { matchPhrase, splitQuery } from "./phrase.js";
import { decodeBlock, parseShard } from "./positions.js";
import { WINDOW, highlight, snippet } from "./snippet.js";
import { createTerms, prefixOf, tokenize, tokensWithOffsets } from "./text.js";

export const PAGE_SIZE = 10;

const ORDERS = {
  relevance: (a, b) => a.score > b.score || (a.score === b.score && a.id < b.id),
  order: (a, b) => a.id < b.id,
};

export class SearchEngine {
  constructor(store) {
    this.store = store;
    this.meta = null;
  }

  async load() {
    this.meta = await this.store.json("index/meta.json");
    this.terms = createTerms(this.meta);
    return this.meta;
  }

  shardFor(term) {
    const prefix = prefixOf(term);
    return Object.hasOwn(this.meta.shards, prefix) ? this.meta.shards[prefix] : null;
  }

  async postings(term) {
    const shard = this.shardFor(term);
    if (shard === null) return [];
    const entries = await this.store.json(`index/terms/${shard}.json`);
    return Object.hasOwn(entries, term) ? entries[term] : [];
  }

  async positions(term) {
    const shard = this.shardFor(term);
    if (shard === null) return new Map();
    const path = `index/pos/${shard}.bin`;
    const blocks = await this.store.load(path, parseShard);
    return decodeBlock(blocks.get(term));
  }

  // One pseudo-term per quoted phrase: how often it occurs in each section.
  async phraseList({ typed, keys }) {
    const words = await Promise.all(keys.map((term) => this.positions(term)));
    const found = matchPhrase(words);
    const postings = Array.from(found, ([id, starts]) => [id, starts.length]).sort((a, b) => a[0] - b[0]);
    return { entry: { typed, weight: 1, own: false, phrase: true }, postings };
  }

  bookOf(id) {
    return this.meta.books.find((b) => id >= b.start && id < b.start + b.count);
  }

  async section(id) {
    if (!Number.isInteger(id) || id < 0 || id >= this.meta.N) return null;
    const size = this.meta.docShardSize;
    const chunk = await this.store.json(`docs/${Math.floor(id / size)}.json`);
    const found = chunk[id % size];
    return { ...found, bookName: this.bookOf(id).name };
  }

  // Quoted phrases, then reader words (weight 1) and extras; each term counts once.
  parse(query, extra = []) {
    const split = splitQuery(query);
    const phrases = split.phrases
      .map((typed) => ({ typed, keys: tokenize(typed).map((t) => this.terms.term(t)) }))
      .filter((p) => p.keys.length);
    const words = tokensWithOffsets(split.rest).map((t) => ({
      typed: split.rest.slice(t.start, t.end), token: t.token,
    }));
    const wanted = new Map();
    for (const { typed, token } of words) {
      if (this.terms.isStopword(token)) continue;
      const term = this.terms.term(token);
      if (!wanted.has(term)) wanted.set(term, { term, typed, weight: 1, own: true });
    }
    if (wanted.size) {
      for (const { word, weight = 0.6 } of extra) {
        for (const { token } of tokensWithOffsets(word)) {
          if (this.terms.isStopword(token)) continue;
          const term = this.terms.term(token);
          if (!wanted.has(term)) wanted.set(term, { term, typed: word, weight, own: false });
        }
      }
    }
    return { words, phrases, wanted: [...wanted.values()] };
  }

  score(lists, book) {
    const { N, avgdl, lengths } = this.meta;
    const range = book ? this.meta.books.find((b) => b.n === book) : null;
    const scores = new Map();
    for (const { entry, postings } of lists) {
      const inverse = idf(N, postings.length);
      for (const [id, frequency] of postings) {
        if (book && (!range || id < range.start || id >= range.start + range.count)) continue;
        const value = entry.weight * termScore(frequency, lengths[id], avgdl, inverse);
        scores.set(id, (scores.get(id) || 0) + value);
      }
    }
    return scores;
  }

  async search(query, { page = 1, pageSize = PAGE_SIZE, book = null, extra = [], sort = "relevance" } = {}) {
    const empty = (reason, rest = {}) => ({
      query, reason, total: 0, page: 1, pageCount: 0, missing: [],
      dropSuggestion: null, phraseNotFound: false, results: [], keys: [], phrases: [], ...rest,
    });
    const { words, wanted, phrases } = this.parse(query, extra);
    if (!words.length && !phrases.length) return empty("empty");
    if (!wanted.length && !phrases.length) return empty("stopwords");

    const [lists, quoted] = await Promise.all([
      Promise.all(wanted.map(async (entry) => ({ entry, postings: await this.postings(entry.term) }))),
      Promise.all(phrases.map((p) => this.phraseList(p))),
    ]);
    const missing = lists.filter((l) => l.entry.own && !l.postings.length).map((l) => l.entry.typed);
    const scores = this.score([...lists, ...quoted], book);
    // With phrases, only sections holding every phrase remain; other words just rank them.
    for (const { postings } of quoted) {
      const holding = new Set(postings.map(([id]) => id));
      for (const id of scores.keys()) if (!holding.has(id)) scores.delete(id);
    }
    if (!scores.size) {
      return empty("none", {
        missing,
        phraseNotFound: phrases.length > 0,
        dropSuggestion: phrases.length ? null : this.dropSuggestion(lists),
      });
    }
    const matchers = { keys: wanted.map((w) => w.term), phrases: phrases.map((p) => p.keys) };
    return this.present(query, scores, matchers, { page, pageSize, missing, sort });
  }

  // The word that matches nothing, or failing that the rarest one.
  dropSuggestion(lists) {
    const own = lists.filter((l) => l.entry.own);
    if (own.length < 2) return null;
    return own.reduce((a, b) => (b.postings.length < a.postings.length ? b : a)).entry.typed;
  }

  async present(query, scores, { keys, phrases }, { page, pageSize, missing, sort }) {
    const total = scores.size;
    const pageCount = Math.ceil(total / pageSize);
    const current = Math.min(Math.max(1, Math.trunc(page) || 1), pageCount);
    const candidates = Array.from(scores, ([id, score]) => ({ id, score }));
    const best = topK(candidates, current * pageSize, ORDERS[sort] || ORDERS.relevance).slice((current - 1) * pageSize);
    const results = await Promise.all(best.map(async ({ id, score }) => {
      const section = await this.section(id);
      const cut = snippet(section.text, new Set(keys), this.terms, WINDOW, phrases);
      return {
        id, score, book: section.book, bookName: section.bookName,
        label: section.label, title: section.title,
        snippet: cut.segments, matched: cut.matched,
      };
    }));
    return {
      query, reason: null, total, page: current, pageCount, missing,
      dropSuggestion: null, phraseNotFound: false, results, keys, phrases,
    };
  }

  // The unquoted words of a query that are names, as typed forms of them.
  names(query) {
    const { words } = this.parse(query);
    return [...new Set(words.map((w) => w.token).filter((t) => this.terms.isName(t)))];
  }

  // What to mark in a section opened from this query.
  matchers(query, extra = []) {
    const { wanted, phrases } = this.parse(query, extra);
    return { keys: wanted.map((w) => w.term), phrases: phrases.map((p) => p.keys) };
  }

  highlight(text, { keys, phrases = [] }) {
    return highlight(text, new Set(keys), this.terms, phrases);
  }
}
