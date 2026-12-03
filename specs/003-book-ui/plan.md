# Implementation Plan: Open Book Interface

**Branch**: `003-book-ui` | **Date**: 2026-12-04 | **Spec**: [spec.md](spec.md)

## Summary

Static `web/index.html` and `web/css/style.css` reproduce the Figma frame; small ES modules
drive state from the address hash and render with DOM methods only.

## Technical Context

**Language/Version**: HTML, CSS, ES2022

**Primary Dependencies**: none; Lora and Inter from Google Fonts with Georgia and system
fallbacks (matches the Figma typography; the page works if the fonts do not load)

**Testing**: `node --test` for state logic; browser checks at 1440 px and 360 px

## Constitution Check

Pass: no framework or build step (VI); fonts are the one external asset, optional at run time;
WCAG AA (V); static search keeps working without any server (IV).

## Project Structure

```text
web/index.html
web/css/style.css
web/js/state.js     # address hash <-> view state, recent searches
web/js/dom.js       # element helper (text only, no markup injection)
web/js/views.js     # results, reading view, panels, shelf
web/js/app.js       # wiring
web/tests/state.test.mjs
indexer/__main__.py # --web copies the site files into the output
.claude/launch.json # local preview server for site/
```

## Design measurements (from Figma)

Desk `#E9E6DF`; pages `#FBF6EA` / `#F6EEDB`; brown cover edge; saffron `#B5530A` headings and
buttons, `#F08A24` accents; section labels in tracked sans-serif behind a short saffron rule;
result numbers in thin circles; matches underlined in saffron; folio "01 / The search" at the
foot of the left page; spines standing on a wooden ledge.
