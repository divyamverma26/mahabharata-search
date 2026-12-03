# Tasks: Open Book Interface

## Phase 1: Setup
- [x] T001 `--web` option copying site files in `indexer/__main__.py`; preview server in `.claude/launch.json`

## Phase 2: Foundational
- [x] T002 [P] View state and recent searches in `web/js/state.js` with `web/tests/state.test.mjs`
- [x] T003 [P] Reading-order sort in `web/js/engine.js` with a test in `web/tests/engine.test.mjs`
- [x] T004 Page structure in `web/index.html` and Figma styling in `web/css/style.css`

## Phase 3: US1 Search (P1)
- [x] T005 [US1] Element helper in `web/js/dom.js`; results, paging, sort, messages and shelf in `web/js/views.js`
- [x] T006 [US1] Wiring, stale-search guard, recent searches, retry in `web/js/app.js`

## Phase 4: US2 Reading (P2)
- [x] T007 [US2] Reading view and back navigation in `web/js/views.js` and `web/js/app.js`

## Phase 5: US3 Access (P3)
- [x] T008 [US3] Phone layout, focus styles, labels and live announcements in `web/css/style.css`, `web/index.html`

## Phase 6: Polish
- [x] T009 Browser check at 1440 px and 360 px; record in `specs/003-book-ui/results.md`

## Dependencies
T001-T004 → T005 → T006 → T007 → T008 → T009.
