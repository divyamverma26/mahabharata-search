// Other names for the names a reader types. Confirmed pairs are kept in the
// browser; anything else is asked of the Worker, and every failure just means
// "no extra names".

const STORE_KEY = "confirmed-pairs";
export const REFRESH_MS = 5 * 60 * 1000;
const TIMEOUT_MS = 10_000;
const WEIGHT = 0.6;
const WORD = /^[a-z]{2,30}$/;

const validPairs = (list) =>
  Array.isArray(list) ? list.filter((p) => Array.isArray(p) && p.length === 2 && p.every((w) => WORD.test(w))) : [];

export class Synonyms {
  constructor({ api = "", storage = null, fetcher = (...a) => fetch(...a), now = Date.now } = {}) {
    Object.assign(this, { api, storage, fetcher, now });
    this.confirmed = new Map();
    this.answers = new Map(); // word -> [{ word, source }]
    this.fetchedAt = 0;
    try {
      this.index(validPairs(JSON.parse(storage.getItem(STORE_KEY)).pairs));
    } catch {
      // Nothing saved yet, or storage is unavailable.
    }
  }

  index(pairs) {
    this.confirmed = new Map();
    for (const [a, b] of pairs) {
      for (const [from, to] of [[a, b], [b, a]]) {
        if (!this.confirmed.has(from)) this.confirmed.set(from, []);
        this.confirmed.get(from).push(to);
      }
    }
  }

  partners(word) {
    return this.confirmed.get(word) || [];
  }

  async request(path, init = {}) {
    const response = await this.fetcher(this.api + path, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!response.ok) throw new Error(`synonym service ${response.status}`);
    return response.json();
  }

  // Fetches the confirmed list at most every five minutes. True if it changed.
  async refresh(force = false) {
    if (!this.api || (!force && this.now() - this.fetchedAt < REFRESH_MS)) return false;
    this.fetchedAt = this.now();
    try {
      const pairs = validPairs((await this.request("/synonyms")).pairs);
      const before = JSON.stringify([...this.confirmed]);
      this.index(pairs);
      this.answers.clear();
      try {
        this.storage.setItem(STORE_KEY, JSON.stringify({ pairs }));
      } catch {
        // Kept in memory only.
      }
      return before !== JSON.stringify([...this.confirmed]);
    } catch {
      return false;
    }
  }

  // What is known without any network request.
  known(word) {
    const confirmed = this.partners(word);
    if (confirmed.length) return confirmed.map((w) => ({ word: w, source: "confirmed" }));
    return this.answers.get(word) || [];
  }

  unresolved(names) {
    return this.api ? names.filter((n) => !this.partners(n).length && !this.answers.has(n)) : [];
  }

  async ask(word) {
    try {
      const body = await this.request("/expand", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ term: word }),
      });
      const details = (Array.isArray(body.details) ? body.details : [])
        .filter((d) => WORD.test(d?.word) && ["confirmed", "cache", "llm"].includes(d.source));
      // A capped answer may improve later, so it is not remembered.
      if (!body.limited) this.answers.set(word, details);
      return details;
    } catch {
      return [];
    }
  }

  // Extra names for these query words: [{ word, source, of, weight }].
  extras(names, without = [], found = new Map()) {
    const skip = new Set([...names, ...without]);
    const out = [];
    for (const name of names) {
      for (const { word, source } of found.get(name) || this.known(name)) {
        if (skip.has(word)) continue;
        skip.add(word);
        out.push({ word, source, of: name, weight: WEIGHT });
      }
    }
    return out;
  }
}
