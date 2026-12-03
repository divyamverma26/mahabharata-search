// Other names for the names a reader types. Confirmed pairs are kept in the
// browser; anything else is asked of the Worker, and every failure just means
// "no extra names".

const STORE_KEY = "confirmed-pairs";
const CLIENT_KEY = "client-id";
const DISLIKED_KEY = "disliked-pairs";
export const REFRESH_MS = 5 * 60 * 1000;
const TIMEOUT_MS = 10_000;
const WEIGHT = 0.6;
const WORD = /^[a-z]{2,30}$/;

export const pairKey = (a, b) => [a, b].sort().join("|");

const validPairs = (list) =>
  Array.isArray(list) ? list.filter((p) => Array.isArray(p) && p.length === 2 && p.every((w) => WORD.test(w))) : [];

export class Synonyms {
  constructor({ api = "", storage = null, fetcher = (...a) => fetch(...a), now = Date.now } = {}) {
    Object.assign(this, { api, storage, fetcher, now });
    this.confirmed = new Map();
    this.answers = new Map(); // word -> [{ word, source }]
    this.fetchedAt = 0;
    this.votes = new Map(); // pair key -> { of, word, vote } for this visit
    this.disliked = new Set();
    try {
      this.disliked = new Set(JSON.parse(storage.getItem(DISLIKED_KEY)).filter((k) => typeof k === "string"));
    } catch {
      // Nothing disliked yet, or storage is unavailable.
    }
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
      this.save(STORE_KEY, { pairs });
      return before !== JSON.stringify([...this.confirmed]);
    } catch {
      return false;
    }
  }

  save(key, value) {
    try {
      this.storage.setItem(key, JSON.stringify(value));
    } catch {
      // Kept in memory only.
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
        if (skip.has(word) || this.disliked.has(pairKey(name, word))) continue;
        skip.add(word);
        out.push({ word, source, of: name, weight: WEIGHT });
      }
    }
    return out;
  }

  // A random id for this browser; the Worker stores only a hash of it.
  clientId() {
    if (!this.client) {
      try {
        this.client = this.storage.getItem(CLIENT_KEY);
      } catch {
        // Fall through to a new id.
      }
      if (!this.client) {
        this.client = crypto.randomUUID();
        try {
          this.storage.setItem(CLIENT_KEY, this.client);
        } catch {
          // Lasts for this visit only.
        }
      }
    }
    return this.client;
  }

  // Pairs a reader can judge: unconfirmed names on screen, plus any they have
  // already voted on for these words (so they can change their mind).
  votable(names, extras) {
    const targets = new Map();
    for (const { of, word, source } of extras) {
      if (source !== "confirmed") targets.set(pairKey(of, word), { of, word });
    }
    for (const [key, { of, word }] of this.votes) if (names.includes(of)) targets.set(key, { of, word });
    return [...targets.values()];
  }

  // 1, -1, or 0 when the targets have not all been given the same vote.
  verdict(targets) {
    const given = new Set(targets.map(({ of, word }) => this.votes.get(pairKey(of, word))?.vote ?? 0));
    return given.size === 1 ? [...given][0] : 0;
  }

  async vote(targets, value) {
    const byName = new Map();
    for (const { of, word } of targets) byName.set(of, [...(byName.get(of) || []), word]);
    for (const [term, synonyms] of byName) {
      const body = await this.request("/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ term, synonyms, vote: value, client: this.clientId() }),
      });
      for (const word of synonyms) {
        const key = pairKey(term, word);
        this.votes.set(key, { of: term, word, vote: value });
        if (value < 0) this.disliked.add(key);
        else this.disliked.delete(key);
      }
      this.apply(Array.isArray(body.pairs) ? body.pairs : []);
    }
    this.save(DISLIKED_KEY, [...this.disliked]);
  }

  // Take the new status at once rather than wait for the shared list to expire.
  apply(states) {
    const keys = new Set([...this.confirmed].flatMap(([a, list]) => list.map((b) => pairKey(a, b))));
    for (const { a, b, status } of states) {
      if (!WORD.test(a) || !WORD.test(b)) continue;
      if (status === "confirmed") keys.add(pairKey(a, b));
      else keys.delete(pairKey(a, b));
    }
    const pairs = [...keys].map((k) => k.split("|"));
    this.index(pairs);
    this.save(STORE_KEY, { pairs });
  }
}
