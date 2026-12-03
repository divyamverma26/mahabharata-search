# Tasks: Phrase Search and Autocomplete

## Phase 1: Foundational
- [x] T001 [P] Position decoding in `web/js/positions.js`

## Phase 2: US1 Phrase (P1)
- [x] T002 [US1] Query splitting and matching in `web/js/phrase.js`, tests in `web/tests/phrase.test.mjs`
- [x] T003 [US1] Phrase ranking in `web/js/engine.js`, phrase highlighting in `web/js/snippet.js`
- [x] T004 [US1] Messages and reading-view highlighting in `web/js/views.js`, `web/js/app.js`

## Phase 3: US2 Suggestions (P2)
- [x] T005 [P] [US2] Completion in `web/js/suggest.js`, tests in `web/tests/suggest.test.mjs`
- [x] T006 [US2] Dropdown in `web/js/combobox.js`, `web/index.html`, `web/css/style.css`

## Phase 4: Polish
- [x] T007 Browser check and `specs/004-phrase-autocomplete/results.md`

## Dependencies
T001 → T002 → T003 → T004; T005 → T006; then T007.
