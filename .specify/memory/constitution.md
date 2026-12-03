# Mahabharata Search Constitution

## Core Principles

### I. The Engine Is Written by Hand
No search libraries (no Lunr, Elasticsearch or similar). The tokenizer, stemmer, inverted
index, BM25 ranking, top-k min-heap, phrase matching and autocomplete MUST be hand-written
and unit-tested. Rationale: the project exists to demonstrate these fundamentals.

### II. Secrets Never Reach the Browser
The Claude API key MUST exist only as a Cloudflare Worker secret. It MUST NOT appear in the
repository, the static site, build logs or any browser request.

### III. Hard LLM Budget (NON-NEGOTIABLE)
Total Claude Haiku spend MUST NOT exceed US$2. The Worker MUST enforce this itself with a
persistent spend ledger that reserves the worst-case cost before each call and refuses the
call if the cap could be crossed. Daily (500) and per-IP hourly (20) call limits apply on
top. Automated tests and local development MUST use a fake model client and spend nothing.
Raising the cap requires an explicit decision by the project owner.

### IV. Graceful Degradation
Every feature MUST keep working when the Worker or Haiku is down, slow or over a cap. Plain
search runs entirely in the browser on static files, and synonyms never block first results.

### V. Accessible by Default
The UI MUST meet WCAG AA: contrast, full keyboard use, visible focus, screen-reader labels,
alt text on imagery, and a layout that works from 360 px wide.

### VI. Minimal Dependencies
Indexer: Python standard library only (pytest for tests). Web: plain HTML, CSS and
JavaScript, no framework and no build step. Worker: TypeScript with the Anthropic SDK; other
packages only as development tools. Every new runtime dependency MUST be justified in a plan.

### VII. Tested Behaviour
Tokenizer, counts, BM25, heap, phrase matching and vote/promotion rules MUST have unit tests.
A fixed query set MUST NOT regress. The deploy MUST fail if any test fails.

## Product Constraints

- Corpus: Kisari Mohan Ganguli's English Mahabharata (public domain), committed as raw text.
  The generated index is never committed.
- Design authority: the Figma desktop frame "Mahabharata Search - Desktop" takes priority
  over the HTML mock-up wherever they differ. No imagery of people.
- Performance: first results under 1.5 s cold on 4G, repeat queries under 50 ms, total index
  under 15 MB, a typical query downloads under 500 KB of shards.
- Privacy: no accounts; a random client UUID is stored only as a hash; query text is never
  logged with IP addresses.
- Hosting: GitHub Pages for the site and index, Cloudflare Worker and D1 for synonyms.

## Development Workflow

- Each spec follows specify, plan, tasks, implement, on its own Spec Kit feature branch.
- A spec is implemented, its tests pass, and it is committed with a meaningful message and
  pushed before the next spec starts.
- Each feature branch builds on the previous one and is merged into `main` once pushed.
- Work that cannot be verified locally (for example a live deployment) MUST be recorded as
  unverified in the spec's tasks, never marked done.

## Governance

This constitution supersedes other practices. Amendments are made in this file with a
version bump (MAJOR: principle removed or redefined; MINOR: principle added or expanded;
PATCH: wording). Every plan MUST include a constitution check, and violations MUST be
justified there or removed.

**Version**: 1.0.0 | **Ratified**: 2026-12-04 | **Last Amended**: 2026-12-04
