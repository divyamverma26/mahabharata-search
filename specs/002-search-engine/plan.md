# Implementation Plan: Browser Search Engine

**Branch**: `002-search-engine` | **Date**: 2026-12-04 | **Spec**: [spec.md](spec.md)

## Summary

Plain ES modules in `web/js/` load the static index, rank with BM25 and a hand-written
min-heap, and build highlighted snippets. The same modules run under Node for tests.

## Technical Context

**Language/Version**: JavaScript ES2022 modules; Node 22+ for tests

**Primary Dependencies**: none

**Storage**: static index files (spec 001 contract), in-memory LRU

**Testing**: `node --test`; Python/JavaScript parity test in pytest

**Target Platform**: current evergreen browsers

**Performance Goals**: repeat query under 50 ms

## Constitution Check

Pass: engine hand-written (I), static only (IV), no dependencies (VI), tested including a
fixed ranking set (VII). II, III, V not applicable.

## Project Structure

```text
web/
├── package.json          # {"type":"module"}, no dependencies
├── js/porter.js          # port of indexer/porter.py
├── js/text.js            # folding, tokens with offsets, terms
├── js/heap.js            # bounded min-heap top-k
├── js/bm25.js
├── js/store.js           # file loading and LRU
├── js/snippet.js
├── js/engine.js          # search()
└── tests/*.test.mjs, tests/fixtures/top.json
indexer/tests/test_parity.py
```

## Research decisions

- **Union of terms** rather than intersection: BM25 already favours sections with more words.
- **IDF**: `ln(1 + (N - n + 0.5) / (n + 0.5))`, never negative.
- **Offsets**: text is folded character by character with a map back to the original, so token
  positions equal the indexer's and highlights land on the original text.
- **Safety**: term lookups use `Object.hasOwn`.
- **Snippet**: the window of 32 words covering the most distinct matched terms.
