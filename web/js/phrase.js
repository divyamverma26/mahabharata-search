const QUOTED = /["\u201c\u201d]([^"\u201c\u201d]*)["\u201c\u201d]/g;

// 'bow "son of Kunti"' -> { phrases: ["son of Kunti"], rest: "bow  " }
export function splitQuery(query) {
  const phrases = [];
  const rest = query.replace(QUOTED, (_, inner) => {
    if (inner.trim()) phrases.push(inner.trim());
    return " ";
  });
  return { phrases, rest };
}

// Starts p where list i holds p + i for every i. One pass, one pointer per list.
export function alignedStarts(lists) {
  const starts = [];
  const pointers = new Array(lists.length).fill(0);
  outer: for (const start of lists[0]) {
    for (let i = 1; i < lists.length; i++) {
      const list = lists[i];
      while (pointers[i] < list.length && list[pointers[i]] < start + i) pointers[i]++;
      if (pointers[i] === list.length) break outer;
      if (list[pointers[i]] !== start + i) continue outer;
    }
    starts.push(start);
  }
  return starts;
}

// words: one Map(id -> positions) per phrase word, in phrase order.
export function matchPhrase(words) {
  const found = new Map();
  if (!words.length) return found;
  const rarest = words.reduce((a, b) => (b.size < a.size ? b : a));
  for (const id of rarest.keys()) {
    if (!words.every((w) => w.has(id))) continue;
    const starts = alignedStarts(words.map((w) => w.get(id)));
    if (starts.length) found.set(id, starts);
  }
  return found;
}

// Indexes of the first token of every occurrence, with the phrase length.
export function phraseSpans(keys, phrases) {
  const spans = [];
  for (const phrase of phrases) {
    for (let i = 0; i + phrase.length <= keys.length; i++) {
      if (phrase.every((term, j) => keys[i + j] === term)) spans.push([i, i + phrase.length - 1]);
    }
  }
  return spans.sort((a, b) => a[0] - b[0] || b[1] - a[1]);
}
