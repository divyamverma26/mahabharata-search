# Contract: engine API

```js
const engine = new SearchEngine(store);          // store = new Store(readFile)
await engine.load();                              // reads index/meta.json
const page = await engine.search("arjuna bow", {
  page: 1, pageSize: 10, book: null,
  extra: [{ word: "partha", weight: 0.6 }],
});
```

`readFile(path)` returns a `Uint8Array` or throws.

```js
page = {
  query, reason,            // null | "empty" | "stopwords" | "none"
  total, page, pageCount,
  missing: ["zzz"],         // reader words found nowhere
  dropSuggestion,           // word to drop when reason is "none", or null
  results: [{ id, book, bookName, label, title, score,
              matched: ["Arjuna"], snippet: [{ text, hit }] }],
}
await engine.section(id)    // { id, book, bookName, label, title, text }
engine.highlight(text, keys)// [{ text, hit }]
```
