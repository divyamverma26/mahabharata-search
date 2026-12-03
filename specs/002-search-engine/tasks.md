# Tasks: Browser Search Engine

## Phase 1: Setup
- [x] T001 Create `web/package.json`

## Phase 2: Foundational
- [x] T002 [P] Port the stemmer to `web/js/porter.js`
- [x] T003 Folding, tokens with offsets and terms in `web/js/text.js`
- [x] T004 Parity test over the whole corpus in `indexer/tests/test_parity.py`
- [x] T005 [P] Bounded min-heap in `web/js/heap.js`, test against a full sort in `web/tests/heap.test.mjs`
- [x] T006 [P] File loading and LRU with retry after failure in `web/js/store.js`, test in `web/tests/store.test.mjs`

## Phase 3: US1 Ranked passages (P1)
- [x] T007 [P] [US1] BM25 in `web/js/bm25.js`, test in `web/tests/bm25.test.mjs`
- [x] T008 [P] [US1] Snippets and highlighting in `web/js/snippet.js`, test in `web/tests/snippet.test.mjs`
- [x] T009 [US1] Search with paging, book filter and weighted extras in `web/js/engine.js`

## Phase 4: US2 Difficult queries (P2)
- [x] T010 [US2] Reasons, missing words and drop suggestion in `web/js/engine.js`
- [x] T011 [US1] [US2] Engine tests on the built index in `web/tests/engine.test.mjs`, top-5 fixtures in `web/tests/fixtures/top.json`

## Phase 5: Polish
- [x] T012 Measure query times and record them in `specs/002-search-engine/results.md`

## Dependencies
T001-T006 → T007-T009 → T010 → T011 → T012. US1 is the minimum slice.
