# Feature Specification: Caching, Deploy, Accessibility and README

**Feature Branch**: `007-deploy-polish`

**Created**: 2026-12-04

**Status**: Draft

**Input**: User description: "Cache the index in the reader's browser, publish to GitHub Pages from CI, finish the accessibility pass (US6) and document the project."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A public site that stays fresh (Priority: P1)

**Acceptance Scenarios**:

1. **Given** a push to the main branch, **Then** tests run, the index is built and the site is
   published; any failure stops publication.
2. **Given** a new build, **Then** readers pick it up on their next visit.

### User Story 2 - Fast repeat visits (Priority: P2)

**Acceptance Scenarios**:

1. **Given** a file already fetched, **Then** it comes from the browser's own cache, even after a
   restart, under a cache named for the build; older builds' caches are deleted.
2. **Given** the cache passes 20 MB, **Then** the least recently used files are dropped.

### User Story 3 - Accessible and documented (Priority: P3)

**Acceptance Scenarios**:

1. **Given** the palette, **Then** every text colour pair meets WCAG AA.
2. **Given** the skip link, **Then** it moves to the results without losing the search.
3. **Given** the README, **Then** it shows the architecture, measured speed and size, how to run,
   and the remaining steps to deploy the synonym service within the $2 limit.

## Requirements *(mandatory)*

- **FR-001**: The generated index MUST NOT be committed.
- **FR-002**: Metadata MUST be revalidated on every visit.
- **FR-003**: The site MUST work when the browser cannot register a cache.

## Success Criteria *(mandatory)*

- **SC-001**: A repeat search downloads nothing but metadata.
- **SC-002**: The published site returns ranked results.

## Assumptions

- The synonym service is deployed by the owner, who holds the Cloudflare account and API key.
- A GIF recording for the README is left to the owner.
