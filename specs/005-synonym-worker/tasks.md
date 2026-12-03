# Tasks: Learned Synonyms and the $2 Cap

## Phase 1: Setup
- [x] T001 Worker package, `tsconfig.json`, `wrangler.toml`, `.dev.vars.example` in `worker/`

## Phase 2: Foundational
- [x] T002 Schema in `worker/migrations/0001_init.sql`; test database adapter in `worker/tests/d1.ts`

## Phase 3: US3 Spend cap (P1)
- [x] T003 [US3] Ledger and counters in `worker/src/budget.ts`, tests in `worker/tests/budget.test.ts`
- [x] T004 [P] [US3] Model client and fake in `worker/src/model.ts`
- [x] T005 [P] [US3] Vocabulary gate in `worker/src/vocab.ts`

## Phase 4: US1 and US2 Names (P1)
- [x] T006 [US1] [US2] Lookup ladder in `worker/src/synonyms.ts`
- [x] T007 [US1] [US2] Routes, CORS, caching in `worker/src/index.ts`, tests in `worker/tests/api.test.ts`
- [x] T008 [US1] [US2] Browser client in `web/js/synonyms.js`, `web/js/config.js`, tests in `web/tests/synonyms.test.mjs`
- [x] T009 [US1] Chips, notes and dropdown names in `web/js/views.js`, `web/js/app.js`

## Phase 5: Polish
- [x] T010 End-to-end check with the local Worker and fake model; `specs/005-synonym-worker/results.md`

## Dependencies
T001-T002 → T003-T005 → T006 → T007 → T008 → T009 → T010.
