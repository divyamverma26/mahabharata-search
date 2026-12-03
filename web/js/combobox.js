import { el } from "./dom.js";
import { complete, lastWord } from "./suggest.js";

const DELAY = 80;
const capitalise = (w) => w[0].toUpperCase() + w.slice(1);

// ARIA combobox on the search field. words() returns the loaded list or null;
// namesFor(word) returns confirmed other names; choose(value) runs the search.
export function attachSuggestions({ input, list, words, isName, namesFor, choose }) {
  let options = [];
  let active = -1;
  let timer = 0;

  const close = () => {
    clearTimeout(timer);
    options = [];
    active = -1;
    list.hidden = true;
    list.replaceChildren();
    input.setAttribute("aria-expanded", "false");
    input.removeAttribute("aria-activedescendant");
  };

  const highlight = (index) => {
    active = index;
    [...list.children].forEach((node, i) => node.setAttribute("aria-selected", String(i === active)));
    if (active < 0) input.removeAttribute("aria-activedescendant");
    else input.setAttribute("aria-activedescendant", list.children[active].id);
  };

  const pick = (index) => {
    const value = options[index];
    close();
    input.value = value;
    choose(value);
  };

  const update = () => {
    const typed = lastWord(input.value);
    const found = typed && words() ? complete(words(), typed.prefix) : [];
    if (!found.length) return close();
    options = found.map((w) => typed.head + (isName(w) ? capitalise(w) : w));
    list.replaceChildren(...found.map((word, i) => {
      const also = namesFor(word);
      return el("li", {
        id: `suggestion-${i}`, role: "option", "aria-selected": "false",
        onmousedown: (event) => event.preventDefault(),
        onclick: () => pick(i),
      },
      el("span", {}, isName(word) ? capitalise(word) : word),
      also.length ? el("small", {}, `also ${also.map(capitalise).join(", ")}`) : null);
    }));
    list.hidden = false;
    input.setAttribute("aria-expanded", "true");
    highlight(-1);
  };

  input.addEventListener("input", () => {
    clearTimeout(timer);
    timer = setTimeout(update, DELAY);
  });
  input.addEventListener("blur", close);
  input.addEventListener("keydown", (event) => {
    if (list.hidden) return;
    const count = options.length;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      highlight(active < 0 ? (step > 0 ? 0 : count - 1) : (active + step + count) % count);
    } else if (event.key === "Enter" && active >= 0) {
      event.preventDefault();
      pick(active);
    } else if (event.key === "Escape") {
      event.preventDefault();
      close();
    }
  });

  return { close };
}
