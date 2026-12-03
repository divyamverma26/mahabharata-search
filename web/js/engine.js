import { idf, termScore } from "./bm25.js";
import { topK } from "./heap.js";
import { highlight, snippet } from "./snippet.js";
import { createTerms, prefixOf, tokensWithOffsets } from "./text.js";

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

  // Reader words (weight 1) followed by extras; each term counts once.
  parse(query, extra = []) {
    const words = tokensWithOffsets(query).map((t) => ({
      typed: query.slice(t.start, t.end), token: t.token,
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
    return { words, wanted: [...wanted.values()] };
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
      dropSuggestion: null, results: [], keys: [], ...rest,
    });
    const { words, wanted } = this.parse(query, extra);
    if (!words.length) return empty("empty");
    if (!wanted.length) return empty("stopwords");

    const lists = await Promise.all(
      wanted.map(async (entry) => ({ entry, postings: await this.postings(entry.term) })),
    );
    const missing = lists.filter((l) => l.entry.own && !l.postings.length).map((l) => l.entry.typed);
    const scores = this.score(lists, book);
    if (!scores.size) {
      return empty("none", { missing, dropSuggestion: this.dropSuggestion(lists) });
    }
    return this.present(query, scores, new Set(wanted.map((w) => w.term)), { page, pageSize, missing, sort });
  }

  // The word that matches nothing, or failing that the rarest one.
  dropSuggestion(lists) {
    const own = lists.filter((l) => l.entry.own);
    if (own.length < 2) return null;
    return own.reduce((a, b) => (b.postings.length < a.postings.length ? b : a)).entry.typed;
  }

  async present(query, scores, keys, { page, pageSize, missing, sort }) {
    const total = scores.size;
    const pageCount = Math.ceil(total / pageSize);
    const current = Math.min(Math.max(1, Math.trunc(page) || 1), pageCount);
    const candidates = Array.from(scores, ([id, score]) => ({ id, score }));
    const best = topK(candidates, current * pageSize, ORDERS[sort] || ORDERS.relevance).slice((current - 1) * pageSize);
    const results = await Promise.all(best.map(async ({ id, score }) => {
      const section = await this.section(id);
      const cut = snippet(section.text, keys, this.terms);
      return {
        id, score, book: section.book, bookName: section.bookName,
        label: section.label, title: section.title,
        snippet: cut.segments, matched: cut.matched,
      };
    }));
    return {
      query, reason: null, total, page: current, pageCount, missing,
      dropSuggestion: null, results, keys: [...keys],
    };
  }

  highlight(text, keys) {
    return highlight(text, new Set(keys), this.terms);
  }
}
