// Loads index files once and keeps the recently used ones parsed in memory.

export class LruCache {
  constructor(capacity) {
    this.capacity = capacity;
    this.map = new Map();
  }

  get(key) {
    if (!this.map.has(key)) return undefined;
    const value = this.map.get(key);
    this.map.delete(key);
    this.map.set(key, value);
    return value;
  }

  set(key, value) {
    this.map.delete(key);
    this.map.set(key, value);
    if (this.map.size > this.capacity) this.map.delete(this.map.keys().next().value);
  }

  delete(key) {
    this.map.delete(key);
  }
}

const decoder = new TextDecoder();

export class Store {
  // readFile(path) resolves to a Uint8Array or rejects.
  constructor(readFile, capacity = 48) {
    this.readFile = readFile;
    this.cache = new LruCache(capacity);
  }

  // The promise itself is cached, so parallel requests share one download.
  load(path, parse) {
    let pending = this.cache.get(path);
    if (!pending) {
      pending = this.readFile(path).then(parse);
      this.cache.set(path, pending);
      pending.catch(() => this.cache.delete(path));
    }
    return pending;
  }

  bytes(path) {
    return this.load(path, (data) => data);
  }

  text(path) {
    return this.load(path, (data) => decoder.decode(data));
  }

  json(path) {
    return this.load(path, (data) => JSON.parse(decoder.decode(data)));
  }
}

// In the browser: versioned URLs, except meta.json which is always revalidated.
export function httpReader(base = "./", version = () => "") {
  return async (path) => {
    const isMeta = path === "index/meta.json";
    const url = base + path + (isMeta || !version() ? "" : `?v=${version()}`);
    const response = await fetch(url, isMeta ? { cache: "no-cache" } : undefined);
    if (!response.ok) throw new Error(`could not load ${path} (${response.status})`);
    return new Uint8Array(await response.arrayBuffer());
  };
}
