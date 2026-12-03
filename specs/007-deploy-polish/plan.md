# Implementation Plan: Caching, Deploy, Accessibility and README

**Branch**: `007-deploy-polish` | **Date**: 2026-12-04 | **Spec**: [spec.md](spec.md)

## Summary

A Service Worker (`web/sw.js`) caches versioned index files. A GitHub Actions workflow tests,
builds and deploys Pages. Tests pin the palette's contrast.

## Technical Context

GitHub Actions, Python 3.12, Node 24, GitHub Pages. No new dependencies.

## Constitution Check

Pass: no secrets in CI (II), deploy fails on any test failure (VII), AA contrast tested (V),
site works without the cache or the synonym service (IV).

## Decisions

- Cache name `index-<version>`; only URLs carrying `?v=` are stored.
- `meta.json` goes to the network first and falls back to the cached copy when offline.
- Least recently used: a hit re-inserts its entry, so the oldest entry is evicted first.
- The Worker address comes from the repository variable `SYNONYM_API`.

## Project Structure

```text
web/sw.js, web/tests/sw.test.mjs, web/tests/a11y.test.mjs
.github/workflows/deploy.yml
README.md
```
