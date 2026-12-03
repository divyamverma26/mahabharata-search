# Results: Phrase Search and Autocomplete (checked 2026-12-04)

- `"son of Kunti"`: 433 sections, the same count as the build's phrase check; every shown
  result holds and highlights the phrase. First-time download 444 KB gzipped.
- Typing `son of dh` offered Dhritarashtra and Dhananjaya first; Down then Enter searched
  `son of Dhritarashtra`. No console errors.
- Completion of five common prefixes together took under 50 ms in the Node test.
- Tests: 36 node tests passed.
