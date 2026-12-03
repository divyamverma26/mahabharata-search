// Every word that occurs in the epic, read from the published site. Only these
// can reach the model, and only these can come back from it.

const TTL_MS = 60 * 60 * 1000;
let cached: { url: string; at: number; words: Promise<Set<string>> } | null = null;

export function loadVocab(siteUrl: string, fetcher: typeof fetch = fetch, now = Date.now()): Promise<Set<string>> {
  const url = `${siteUrl.replace(/\/$/, "")}/index/vocab.txt`;
  if (cached && cached.url === url && now - cached.at < TTL_MS) return cached.words;
  const words = fetcher(url).then(async (response) => {
    if (!response.ok) throw new Error(`vocabulary unavailable (${response.status})`);
    return new Set((await response.text()).split("\n").filter(Boolean));
  });
  cached = { url, at: now, words };
  words.catch(() => { cached = null; });
  return words;
}

export const WORD = /^[a-z]{2,30}$/;
export const MAX_NAMES = 5;

export const fold = (word: string): string =>
  word.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

export function filterNames(names: string[], term: string, vocab: Set<string>): string[] {
  const kept = names.map(fold).filter((n) => WORD.test(n) && n !== term && vocab.has(n));
  return [...new Set(kept)].slice(0, MAX_NAMES);
}
