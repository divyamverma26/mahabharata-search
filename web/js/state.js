// The address hash is the single source of truth for what the right page shows.

const VIEWS = new Set(["books", "characters", "about"]);
const RECENT_KEY = "recent-searches";
export const RECENT_LIMIT = 3;

const positive = (value) => {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : null;
};

export function parseHash(hash) {
  const params = new URLSearchParams(hash.replace(/^#/, ""));
  const view = params.get("view");
  const read = params.get("read");
  const book = positive(params.get("book"));
  return {
    q: (params.get("q") || "").slice(0, 200),
    page: positive(params.get("page")) || 1,
    book: book && book <= 18 ? book : null,
    sort: params.get("sort") === "order" ? "order" : "relevance",
    read: read !== null && /^\d+$/.test(read) ? Number(read) : null,
    view: VIEWS.has(view) ? view : null,
    without: params.getAll("without").slice(0, 20),
  };
}

export function toHash(state) {
  const params = new URLSearchParams();
  if (state.view) params.set("view", state.view);
  if (state.q) params.set("q", state.q);
  if (state.book) params.set("book", state.book);
  if (state.sort === "order") params.set("sort", "order");
  if (state.page > 1) params.set("page", state.page);
  if (state.read !== null && state.read !== undefined) params.set("read", state.read);
  for (const word of state.without || []) params.append("without", word);
  return "#" + params.toString();
}

// Storage can be missing or blocked (private windows); searching must not care.
export function loadRecent(storage) {
  try {
    const list = JSON.parse(storage.getItem(RECENT_KEY) || "[]");
    return Array.isArray(list) ? list.filter((x) => typeof x === "string").slice(0, RECENT_LIMIT) : [];
  } catch {
    return [];
  }
}

export function saveRecent(storage, query) {
  const text = query.trim();
  if (!text) return;
  try {
    const rest = loadRecent(storage).filter((x) => x.toLowerCase() !== text.toLowerCase());
    storage.setItem(RECENT_KEY, JSON.stringify([text, ...rest].slice(0, RECENT_LIMIT)));
  } catch {
    // Not saved; nothing else depends on it.
  }
}
