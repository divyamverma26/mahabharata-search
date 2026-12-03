# Results: Caching, Deploy, Accessibility and README (checked 2026-12-04)

- GitHub Actions run for the main branch: tests, index build and Pages deploy all succeeded.
- Published site https://divyamverma26.github.io/mahabharata-search/ : `"son of Kunti"`
  returned 433 sections with the phrase highlighted; `gandiva khandava` paged correctly; no
  console errors; build version dc22a1c3, the same as the local Windows build.
- Cache: after a reload the Service Worker controlled the page and held the index files under
  `index-dc22a1c3`; the skip link focused the results without changing the search.
- Tests: 45 pytest, 48 web and 21 Worker tests passed.

Not verified: first-result time over a real 4G connection, a real screen reader, other
browsers, and the synonym Worker on Cloudflare (not deployed). No GIF in the README yet.
