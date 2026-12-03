import { el, marked } from "./dom.js";
import { toHash } from "./state.js";

export const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X",
  "XI", "XII", "XIII", "XIV", "XV", "XVI", "XVII", "XVIII"];

const bookLabel = (n, name) => `Book ${ROMAN[n - 1]} · ${name}`;
const shortName = (name) => name.replace(/ Parva$/, "");

const label = (text) => el("p", { class: "label" }, text);
const message = (...children) => el("p", { class: "message" }, ...children);

function head(title, aside) {
  return el("div", { class: "head" }, el("h2", { tabindex: "-1" }, title), aside);
}

export function shelf(books, state) {
  const spines = books.map((b) => el("button", {
    type: "button", class: "spine",
    "aria-pressed": String(state.book === b.n),
    "aria-label": `${bookLabel(b.n, b.name)}: ${state.book === b.n ? "clear filter" : "search only this book"}`,
    "data-book": b.n,
  }, `${ROMAN[b.n - 1]} · ${shortName(b.name)}`));
  const ledges = [];
  for (let i = 0; i < spines.length; i += 6) {
    ledges.push(el("div", { class: "ledge" }, spines.slice(i, i + 6)));
  }
  return ledges;
}

function filterNote(state, books) {
  if (!state.book) return null;
  const book = books.find((b) => b.n === state.book);
  return el("p", { class: "note" }, `only ${bookLabel(book.n, book.name)} · `,
    el("a", { href: toHash({ ...state, book: null, page: 1 }) }, "search all books"));
}

function pager(state, page) {
  if (page.pageCount < 2) return null;
  const link = (n, text, name) => el("a", {
    href: toHash({ ...state, page: n }), "aria-label": name || `Page ${n}`,
    "aria-current": n === page.page && !name ? "page" : null,
  }, text);
  const first = Math.max(1, Math.min(page.page - 2, page.pageCount - 4));
  const last = Math.min(page.pageCount, first + 4);
  const links = [];
  if (page.page > 1) links.push(link(page.page - 1, "←", "Previous page"));
  for (let n = first; n <= last; n++) links.push(link(n, String(n)));
  if (page.page < page.pageCount) links.push(link(page.page + 1, "→", "Next page"));
  return el("nav", { class: "pager", "aria-label": "Result pages" }, links);
}

function explanation(page, state) {
  if (page.reason === "stopwords") {
    return [message("Those are all very common words. Add a name, a place or an event.")];
  }
  const out = [message(`Nothing in ${state.book ? "this book" : "the epic"} matches that.`)];
  if (page.phraseNotFound) {
    const loose = state.q.replace(/["\u201c\u201d]/g, "");
    out.push(message("Those words never stand together like that. ",
      el("a", { href: toHash({ ...state, q: loose, page: 1 }) }, "Search them without quotes"), "."));
  } else if (page.dropSuggestion) {
    const shorter = state.q.split(/\s+/).filter((w) => !w.includes(page.dropSuggestion)).join(" ");
    out.push(message("Try dropping ", el("a", { href: toHash({ ...state, q: shorter, page: 1 }) },
      `“${page.dropSuggestion}”`), "."));
  } else {
    out.push(message("Try a different spelling or another name."));
  }
  return out;
}

const capitalise = (w) => w[0].toUpperCase() + w.slice(1);

// The "also searching" note on the left page: one removable chip per name.
export function chips(extras, state) {
  const items = extras.map(({ word, source }) => {
    const fresh = source !== "confirmed";
    return el("li", {}, el("a", {
      class: fresh ? "chip new" : "chip",
      href: toHash({ ...state, without: [...state.without, word], page: 1, read: null }),
      "aria-label": `Stop searching ${capitalise(word)}${fresh ? " (new, unconfirmed suggestion)" : ""}`,
    }, `${capitalise(word)}${fresh ? " \u00b7 new" : ""} \u00d7`));
  });
  const restore = state.without.length
    ? el("p", { class: "restore" }, el("a", { href: toHash({ ...state, without: [], page: 1 }) }, "Bring removed names back"))
    : null;
  return [el("h2", {}, "Also searching (other names)"), el("ul", { class: "chips" }, items), restore].filter(Boolean);
}

// "Did the extra names help?" for suggestions readers have not yet confirmed.
export function feedback(verdict, onVote) {
  const button = (value, text, name) => el("button", {
    type: "button",
    class: verdict === value || (verdict === 0 && value === 1) ? "button primary" : "button",
    "aria-pressed": verdict === value ? "true" : "false",
    "aria-label": name,
    "data-vote": value,
    onclick: () => onVote(value),
  }, text);
  return [
    el("p", {}, "Did the extra names help?"),
    el("div", { class: "votes" },
      button(1, "Yes", "Yes, the extra names helped"),
      button(-1, "No", "No, the extra names did not help")),
    el("p", { class: "thanks", role: "status" },
      verdict === 1 ? "Thank you. You can still change your answer."
        : verdict === -1 ? "Noted. These names will not be added for you again." : ""),
  ];
}

export function results(state, page, books, extras = []) {
  const extraNames = extras.map((e) => capitalise(e.word));
  const sort = el("label", { class: "sort" }, "Sort: ",
    el("select", { id: "sort" },
      el("option", { value: "relevance", selected: state.sort === "relevance" }, "relevance"),
      el("option", { value: "order", selected: state.sort === "order" }, "reading order")));
  const out = [label("The findings"), head(`Results for “${state.q.replace(/^["“]|["”]$/g, "")}”`, page.total ? sort : null)];
  if (extraNames.length) out.push(el("p", { class: "note" }, `also matched ${extraNames.join(", ")}`));
  out.push(filterNote(state, books));
  if (page.reason) return out.concat(explanation(page, state)).filter(Boolean);

  const missing = page.missing.length
    ? ` · nothing found for ${page.missing.map((w) => `“${w}”`).join(", ")}` : "";
  out.push(el("p", { class: "note" }, `${page.total} ${page.total === 1 ? "section" : "sections"}${missing}`));
  const offset = (page.page - 1) * 10;
  out.push(el("ol", { class: "results" }, page.results.map((r, i) => {
    const target = toHash({ ...state, read: r.id });
    return el("li", { class: "result" },
      el("span", { class: "num", "aria-hidden": "true" }, String(offset + i + 1)),
      el("article", {},
        el("span", { class: "badge" }, bookLabel(r.book, r.bookName)),
        el("h3", {}, r.title),
        el("p", {}, marked(r.snippet)),
        el("div", { class: "meta" },
          el("span", {}, r.matched.length ? `Matched: ${distinct(r.matched).join(", ")}` : ""),
          el("a", { href: target, "aria-label": `Read section: ${r.title}` }, "Read section →"))));
  })));
  out.push(pager(state, page));
  return out.filter(Boolean);
}

// "Bow" and "bow" are the same match.
function distinct(words) {
  return [...new Map(words.map((w) => [w.toLowerCase(), w])).values()];
}

export function reading(state, section, highlight, total) {
  const back = toHash({ ...state, read: null });
  const turn = (id, text) => el("a", { href: toHash({ ...state, read: id }) }, text);
  return [
    el("p", { class: "label" }, bookLabel(section.book, section.bookName)),
    el("p", {}, el("a", { href: back }, state.q ? "← Back to results" : "← Back")),
    el("article", { class: "reading" },
      head(`Section ${section.label}`),
      el("div", { class: "text" }, section.text.split("\n\n").map((p) => el("p", {}, marked(highlight(p)))))),
    el("nav", { class: "turn", "aria-label": "Neighbouring sections" },
      section.id > 0 ? turn(section.id - 1, "← Previous section") : el("span"),
      section.id < total - 1 ? turn(section.id + 1, "Next section →") : el("span")),
  ];
}

const EXAMPLES = ["arjuna bow", "game of dice", "karna kunti", "bhishma vow", "draupadi swayamvara"];

export function welcome() {
  return [
    label("The findings"), head("Where shall we begin?"),
    message("Results will appear on this page. You might try:"),
    el("ul", { class: "list" }, EXAMPLES.map((q) => el("li", {}, el("a", { href: toHash({ q }) }, q)))),
  ];
}

export function bookList(books) {
  return [
    label("The shelf"), head("The eighteen books"),
    el("ul", { class: "list" }, books.map((b) => el("li", {},
      el("a", { href: toHash({ read: b.start }) }, `${ROMAN[b.n - 1]}. ${b.name}`), " ",
      el("small", {}, `${b.count} sections`)))),
  ];
}

export const CHARACTERS = [
  "Arjuna", "Bhima", "Bhishma", "Dhritarashtra", "Draupadi", "Drona", "Duryodhana", "Gandhari",
  "Ghatotkacha", "Karna", "Krishna", "Kunti", "Nakula", "Sahadeva", "Sanjaya", "Satyaki",
  "Vidura", "Vyasa", "Yudhishthira", "Abhimanyu",
].sort();

export function characterList() {
  return [
    label("The cast"), head("Characters"),
    el("ul", { class: "list" }, CHARACTERS.map((c) => el("li", {}, el("a", { href: toHash({ q: c }) }, c)))),
  ];
}

export function about() {
  return [
    label("About"), head("A search engine from scratch"),
    message("This searches Kisari Mohan Ganguli's English translation of the Mahabharata (1883–1896, public domain, via Project Gutenberg)."),
    message("The index, the ranking (BM25), the top-ten selection and the text handling are written by hand, with no search library. Searching runs entirely in your browser."),
    message(el("a", { href: "https://github.com/divyamverma26/mahabharata-search" }, "Source code on GitHub")),
  ];
}

export function failure(retry) {
  return [message("The index could not be loaded. Check your connection."),
    el("button", { type: "button", class: "button primary", onclick: retry }, "Try again")];
}
