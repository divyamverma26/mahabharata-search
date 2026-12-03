import { attachSuggestions } from "./combobox.js";
import { SearchEngine } from "./engine.js";
import { loadRecent, parseHash, saveRecent, toHash } from "./state.js";
import { Store, httpReader } from "./store.js";
import { el } from "./dom.js";
import * as views from "./views.js";

const $ = (id) => document.getElementById(id);
const base = new URL("../", import.meta.url).href;

let engine;
let suggestions = null; // [[word, sections]] once loaded
let latest = 0; // guards against a slow earlier search replacing a newer one

const storage = (() => {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
})();

async function start() {
  let version = "";
  const candidate = new SearchEngine(new Store(httpReader(base, () => version)));
  version = (await candidate.load()).version;
  engine = candidate;
  // Autocomplete is a convenience: searching works if this never arrives.
  candidate.store.json("index/suggest.json")
    .then((list) => { suggestions = list; })
    .catch((error) => console.warn("suggestions unavailable", error));
}

function show(nodes, announcement = "") {
  $("content").replaceChildren(...nodes);
  $("status").textContent = announcement;
}

function renderRecent() {
  const list = loadRecent(storage);
  const recent = $("recent");
  recent.hidden = !list.length;
  const links = list.flatMap((q, i) => [i ? " · " : "", el("a", { href: toHash({ q }) }, q)]);
  recent.replaceChildren("Recently: ", ...links);
}

async function render({ focus = false } = {}) {
  const ticket = ++latest;
  const state = parseHash(location.hash);
  const current = () => ticket === latest;
  if (document.activeElement !== $("q")) $("q").value = state.q;
  for (const link of document.querySelectorAll(".masthead nav a")) {
    link.toggleAttribute("aria-current", link.hash === `#view=${state.view}`);
  }
  try {
    if (!engine) await start();
    const { books, N } = engine.meta;
    if (!current()) return;
    $("shelf").replaceChildren(...views.shelf(books, state));
    $("feedback").hidden = true;
    $("names").hidden = true;

    if (state.read !== null) {
      const section = await engine.section(state.read);
      if (!current()) return;
      if (!section) return show(views.welcome());
      const matchers = engine.matchers(state.q);
      show(views.reading(state, section, (text) => engine.highlight(text, matchers), N),
        `${section.bookName}, section ${section.label}`);
    } else if (state.view) {
      const panel = { books: () => views.bookList(books), characters: views.characterList, about: views.about };
      show(panel[state.view]());
    } else if (state.q.trim()) {
      const page = await engine.search(state.q, { page: state.page, book: state.book, sort: state.sort });
      if (!current()) return;
      show(views.results(state, page, books),
        page.reason ? "No results" : `${page.total} sections found, page ${page.page} of ${page.pageCount}`);
      if (!page.reason) saveRecent(storage, state.q);
    } else {
      show(views.welcome());
    }
    renderRecent();
    if (focus) {
      const heading = $("content").querySelector("h2");
      heading?.focus({ preventScroll: true });
      const top = $("right-page").getBoundingClientRect().top;
      if (top < 0 || top > window.innerHeight * 0.6) $("right-page").scrollIntoView();
    }
  } catch (error) {
    console.error(error);
    if (current()) show(views.failure(() => render()), "The index could not be loaded");
  }
}

function go(changes) {
  const hash = toHash({ ...parseHash(location.hash), ...changes });
  if (hash === location.hash) render({ focus: true });
  else location.hash = hash;
}

const combobox = attachSuggestions({
  input: $("q"),
  list: $("suggestions"),
  words: () => suggestions,
  isName: (word) => engine?.terms.isName(word) ?? false,
  namesFor: () => [],
  choose: () => $("search-form").requestSubmit(),
});

$("search-form").addEventListener("submit", (event) => {
  event.preventDefault();
  combobox.close();
  const q = $("q").value.trim();
  $("q").blur();
  go({ q, page: 1, read: null, view: null, without: [] });
});

$("shelf").addEventListener("click", (event) => {
  const spine = event.target.closest("[data-book]");
  if (!spine) return;
  const n = Number(spine.dataset.book);
  const state = parseHash(location.hash);
  if (!state.q) return go({ read: engine.meta.books[n - 1].start, book: null, view: null });
  go({ book: state.book === n ? null : n, page: 1, read: null, view: null });
});

$("content").addEventListener("change", (event) => {
  if (event.target.id === "sort") go({ sort: event.target.value, page: 1 });
});

window.addEventListener("hashchange", () => render({ focus: true }));
renderRecent();
render();
