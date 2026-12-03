# Results: Open Book Interface (checked 2026-12-04)

Checked in a browser against the locally built site:

- 1440 px: layout matches the Figma desktop frame (header, two pages, labels, drop cap,
  search field, numbered results with badges, shelf of all 18 books). No console errors.
- 1280 px: reading view with highlighted matches and "Back to results"; browser back restores
  the results; a spine filters to its book and the filter is announced.
- 360 px: single page, search above results, shelf as a row of book chips, document width 360
  (no sideways scrolling).

Not checked: a real screen reader, and browsers other than the built-in Chromium pane.
Tests: 26 node tests and 45 pytest tests passed.
