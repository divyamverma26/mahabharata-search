# Results: Corpus Indexer (measured 2026-12-04)

| Measure | Value |
|---|---|
| Books / sections | 18 / 2,108 |
| Words (with positions) | 2,419,849 |
| Indexed terms / surface words | 17,091 / 25,952 |
| Suggestions | 25,000 |
| Search files | 10.93 MB (budget 15 MB) |
| Section text | 13.63 MB (fetched only for shown results) |
| Typical query download, gzipped | 150-210 KB; phrase "son of Kunti" 444 KB (budget 500 KB) |
| Build time | about 10 s |
| Tests | 44 passed |
| Determinism | two builds with different hash seeds were byte-identical |

The source skips or repeats section numbers in seven places (books 1, 2, 7, 12); each
heading is kept as its own document and reported by the build.
