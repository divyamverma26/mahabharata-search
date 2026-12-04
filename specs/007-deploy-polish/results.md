# Results: Caching, Deploy, Accessibility and README (checked 2026-12-04)

- GitHub Actions run for the main branch: tests, index build and Pages deploy all succeeded.
- Published site https://divyamverma26.github.io/mahabharata-search/ : `"son of Kunti"`
  returned 433 sections with the phrase highlighted; `gandiva khandava` paged correctly; no
  console errors; build version dc22a1c3, the same as the local Windows build.
- Cache: after a reload the Service Worker controlled the page and held the index files under
  `index-dc22a1c3`; the skip link focused the results without changing the search.
- Tests: 45 pytest, 48 web and 21 Worker tests passed.

Not verified: first-result time over a real 4G connection, a real screen reader, other
browsers, and a real Haiku call. No GIF in the README yet.

## Synonym Worker on Cloudflare (2026-12-04)

- Deployed with a D1 database (schema applied, spend ledger 0) at
  https://mahabharata-synonyms.mahabharata-search-worker.workers.dev and connected to the site
  through the `SYNONYM_API` repository variable.
- No secrets set: `/synonyms` returned an empty list, `/expand` returned no names, and another
  site's origin got 403.
- Until `HASH_SALT` is set, addresses are salted with a random in-memory value (22 Worker tests
  pass).
