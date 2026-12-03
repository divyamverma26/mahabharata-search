import { attachSuggestions } from "./combobox.js";
import { SearchEngine } from "./engine.js";
import { loadRecent, parseHash, saveRecent, toHash } from "./state.js";
import { synonymApi } from "./config.js";
import { Store, httpReader } from "./store.js";
import { Synonyms } from "./synonyms.js";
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

const synonyms = new Synonyms({ api: synonymApi(location.hostname), storage });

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

function renderFeedback(names, extras) {
  const box = $("feedback");
  const targets = synonyms.api ? synonyms.votable(names, extras) : [];
  box.hidden = !targets.length;
  if (box.hidden) return box.replaceChildren();
  const onVote = async (value) => {
    const buttons = [...box.querySelectorAll("button")];
    if (buttons.some((b) => b.disabled)) return;
    for (const b of buttons) b.disabled = true;
    try {
      await synonyms.vote(targets, value);
      renderFeedback(names, extras);
      box.querySelector(`[data-vote="${value}"]`)?.focus();
    } catch (error) {
      console.warn("vote not saved", error);
      for (const b of buttons) b.disabled = false;
      box.querySelector(".thanks").textContent = "Your answer could not be saved. Please try again.";
    }
  };
  box.replaceChildren(...views.feedback(synonyms.verdict(targets), onVote));
}

function renderNames(extras, state) {
  const box = $("names");
  box.hidden = !extras.length && !state.without.length;
  box.replaceChildren(...(box.hidden ? [] : views.chips(extras, state)));
}

// Plain results (with whatever is already known) first; names that need the
// Worker arrive later and re-rank the same page.
async function showResults(state, current, books) {
  const names = engine.names(state.q);
  const found = new Map();
  const draw = async () => {
    const extras = synonyms.extras(names, state.without, found);
    const page = await engine.search(state.q, { page: state.page, book: state.book, sort: state.sort, extra: extras });
    if (!current()) return null;
    show(views.results(state, page, books, page.reason ? [] : extras),
      page.reason ? "No results" : `${page.total} sections found, page ${page.page} of ${page.pageCount}${extras.length ? `, also searching ${extras.map((e) => e.word).join(", ")}` : ""}`);
    renderNames(extras, state);
    renderFeedback(names, page.reason ? [] : extras);
    return page;
  };
  for (const name of names) found.set(name, synonyms.known(name));
  const page = await draw();
  if (!page) return;
  if (!page.reason) saveRecent(storage, state.q);

  const waiting = synonyms.unresolved(names);
  if (!waiting.length) return;
  Promise.all(waiting.map(async (name) => found.set(name, await synonyms.ask(name))))
    .then(async () => {
      if (!current() || !waiting.some((n) => found.get(n).length)) return;
      // Redrawing must not throw a keyboard reader off their place.
      const focused = $("content").contains(document.activeElement);
      await draw();
      if (focused && current()) $("content").querySelector("h2")?.focus({ preventScroll: true });
    })
    .catch((error) => console.warn("extra names unavailable", error));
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
      const matchers = engine.matchers(state.q, synonyms.extras(engine.names(state.q), state.without));
      show(views.reading(state, section, (text) => engine.highlight(text, matchers), N),
        `${section.bookName}, section ${section.label}`);
    } else if (state.view) {
      const panel = { books: () => views.bookList(books), characters: views.characterList, about: views.about };
      show(panel[state.view]());
    } else if (state.q.trim()) {
      await showResults(state, current, books);
      if (!current()) return;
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
  namesFor: (word) => synonyms.partners(word),
  choose: () => $("search-form").requestSubmit(),
});

$("search-form").addEventListener("submit", (event) => {
  event.preventDefault();
  combobox.close();
  const q = $("q").value.trim();
  $("q").blur();
  go({ q, page: 1, read: null, view: null, without: [] });
});

// The address hash holds the search, so the skip link must not replace it.
document.querySelector(".skip").addEventListener("click", (event) => {
  event.preventDefault();
  $("right-page").focus();
});

// A cache for index files; everything works without it.
navigator.serviceWorker?.register(new URL("sw.js", base)).catch((error) => console.warn("no offline cache", error));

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
// Confirmed names are refreshed on opening the page and every five minutes after.
const refreshNames = () => synonyms.refresh().then((changed) => { if (changed) render(); });
setInterval(refreshNames, 5 * 60 * 1000 + 1000);
refreshNames();
renderRecent();
render();
