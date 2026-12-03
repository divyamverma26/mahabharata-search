# Implementation Plan: Phrase Search and Autocomplete

**Branch**: `004-phrase-autocomplete` | **Date**: 2026-12-04 | **Spec**: [spec.md](spec.md)

## Summary

Decode the binary position shards in the browser, intersect them for phrases, and complete the
last typed word from `index/suggest.json`.

## Technical Context

JavaScript ES2022, no dependencies, `node --test`.

## Constitution Check

Pass: hand-written phrase matching and autocomplete with tests (I, VII); static files only (IV);
keyboard and ARIA combobox (V).

## Project Structure

```text
web/js/positions.js   # decode index/pos/<shard>.bin
web/js/phrase.js      # split a query, find phrases, spans in text
web/js/suggest.js     # binary search + top 8
web/js/combobox.js    # dropdown behaviour
web/js/engine.js, snippet.js, views.js, app.js   # updated
web/tests/phrase.test.mjs, suggest.test.mjs
```

## Research decisions

- Position lists are decoded per term only when asked for.
- Highlight spans are found by comparing term sequences in the shown text, which numbers tokens
  exactly as the indexer does.
- Quoted phrases do not receive synonym expansion.
