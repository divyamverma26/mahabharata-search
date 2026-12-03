# Research

## Corpus layout
- **Decision**: text between the Gutenberg START and END markers; `BOOK n` starts a book; a
  line matching `section <roman>[-<roman>]` (any case, optional indent and dot) starts a
  section; a section ends at the next heading, a `FOOTNOTES` line or the next title page.
  `[n]` footnote markers are removed. Book names come from a fixed table of the 18 parvas.
- **Rationale**: these patterns cover every heading found in the four files.

## Section titles
- **Decision**: opening words of the section after skipping "X said," attributions, up to nine
  words.
- **Alternatives**: hand-written titles (about 1,900, not feasible); LLM titles (spends budget).

## Stemming
- **Decision**: the original Porter (1980) algorithm, hand-written; names in `names.txt` and
  stopwords are never stemmed. The browser gets both lists in `meta.json` and ports the stemmer,
  checked against shared fixtures.

## Positions
- **Decision**: positions keyed by the same term as postings (stem, name or stopword), counted
  over all tokens, gap-encoded as unsigned LEB128 varints.

## Sharding
- **Decision**: group terms by first two characters, merging neighbouring prefixes until a
  group reaches about 120 KB of postings plus positions; `meta.json` maps prefix to shard.
  Section text is grouped four sections per file.

## Size budgets
- **Decision**: 15 MB applies to search files (meta, terms, pos, suggest, vocab). Section text
  is reported separately. The 500 KB query budget is measured gzipped.

## Build version
- **Decision**: first 8 hex digits of a SHA-256 over all output files except `meta.json`, plus
  the metadata body. Browsers append it as a query string, so file names stay stable.
