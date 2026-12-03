# Tasks: Corpus Indexer

## Phase 1: Setup
- [x] T001 Create package `indexer/` with `__init__.py`, `tests/` and `pytest.ini`

## Phase 2: Foundational
- [x] T002 [P] Porter stemmer in `indexer/porter.py` with tests in `indexer/tests/test_porter.py`
- [x] T003 [P] Stopwords and names lists in `indexer/data/stopwords.txt`, `indexer/data/names.txt`
- [x] T004 Normalisation per contracts/index-format.md in `indexer/normalize.py`, tests in `indexer/tests/test_normalize.py`

## Phase 3: US1 Searchable sections (P1)
- [x] T005 [US1] Parser for data-model.md `Section` and `Book` in `indexer/corpus.py`, tests in `indexer/tests/test_corpus.py`
- [x] T006 [US1] Counts, postings, positions and suggestions (data-model.md `Posting`, `Positions`, `Suggestion.word`, `Length`) in `indexer/index.py`, tests in `indexer/tests/test_index.py`

## Phase 4: US2 Cheap files (P2)
- [x] T007 [P] [US2] Positions binary format in `indexer/varint.py`, tests in `indexer/tests/test_varint.py`
- [x] T008 [US2] Sharding, metadata and build version in `indexer/write.py`

## Phase 5: US3 Trusted build (P3)
- [x] T009 [US3] Fixed queries in `indexer/data/queries.json`, budgets and expectations in `indexer/check.py`
- [x] T010 [US3] CLI in `indexer/__main__.py`; determinism and check-failure tests in `indexer/tests/test_build.py`

## Phase 6: Polish
- [x] T011 Run quickstart.md, record real counts and sizes in `specs/001-corpus-indexer/results.md`

## Dependencies
T001 → T002-T004 → T005 → T006 → T008 → T009 → T010 → T011; T007 before T008.
US1 alone is the minimum useful slice. T002, T003 and T007 can run in parallel.
