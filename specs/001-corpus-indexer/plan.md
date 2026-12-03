# Implementation Plan: Corpus Indexer

**Branch**: `001-corpus-indexer` | **Date**: 2026-12-04 | **Spec**: [spec.md](spec.md)

## Summary

A Python package `indexer/` parses the four Gutenberg volumes into section documents,
normalises text, builds postings and positions, and writes sharded static files into `site/`.
A check step enforces size budgets and fixed query expectations.

## Technical Context

**Language/Version**: Python 3.12+ (3.13 locally, 3.12 in CI)

**Primary Dependencies**: standard library only; pytest (development)

**Storage**: static files under `site/` (not committed)

**Testing**: pytest in `indexer/tests/`

**Target Platform**: developer laptop and GitHub Actions; output served by GitHub Pages

**Project Type**: command line build tool

**Performance Goals**: full build under 5 minutes

**Constraints**: search files under 15 MB; fixed typical query under 500 KB gzipped; deterministic

**Scale/Scope**: about 1,900 sections, about 2.7 million words

## Constitution Check

| Principle | Status |
|-----------|--------|
| I Hand-written engine | Pass: tokenizer, Porter stemmer, index written here |
| II Secrets | Pass: no secrets involved |
| III LLM budget | Pass: no LLM calls |
| IV Degradation | Pass: output is static |
| V Accessibility | Not applicable |
| VI Minimal dependencies | Pass: standard library; pytest for tests |
| VII Tested behaviour | Pass: tests for tokenizer, stemmer, counts, positions, parser |

Re-checked after design: no violations.

## Project Structure

```text
indexer/
├── __init__.py
├── __main__.py      # CLI: build, then check
├── corpus.py        # volumes -> section documents
├── normalize.py     # folding, tokens, stopwords, terms
├── porter.py        # Porter stemmer
├── index.py         # postings, positions, suggestions
├── varint.py        # positions binary format
├── write.py         # sharding and files
├── check.py         # budgets and fixed queries
├── data/names.txt, data/stopwords.txt, data/queries.json
└── tests/
site/                # build output (ignored)
```

**Structure Decision**: one package per deliverable (`indexer/`, later `web/`, `worker/`).
