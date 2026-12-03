# Feature Specification: Browser Search Engine

**Feature Branch**: `002-search-engine`

**Created**: 2026-12-04

**Status**: Draft

**Input**: User description: "Search the epic in the reader's browser: BM25 ranking, top 10 with a hand-written min-heap, snippets with highlighted terms (US1)."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Ranked passages for a query (Priority: P1)

A reader types words and gets the 10 most relevant sections, each with book, section and a
snippet with the matched words highlighted.

**Why this priority**: It is the product.

**Independent Test**: Run fixed queries against the built index and inspect the ranked results.

**Acceptance Scenarios**:

1. **Given** a loaded index, **When** the reader searches "arjuna bow", **Then** the top 10
   sections appear in relevance order with book name, section label, title and highlighted
   snippet.
2. **Given** more than 10 matches, **When** page 2 is requested, **Then** the next 10 appear with
   no overlap.
3. **Given** a book filter, **When** searching, **Then** only sections of that book appear.
4. **Given** extra related words, **When** searching, **Then** they count at 0.6 of the weight of
   the reader's own words and are reported as matched.

---

### User Story 2 - Helpful answers to difficult queries (Priority: P2)

**Independent Test**: Try each edge query.

**Acceptance Scenarios**:

1. **Given** an empty query, **Then** nothing is searched and no error appears.
2. **Given** only common words, **Then** the reader is told to add a more specific word.
3. **Given** no matches, **Then** the reader is told which word could be dropped.
4. **Given** one unknown word among known ones, **Then** results appear and the unknown word is
   named.

### Edge Cases

- Diacritics, capitals, possessives and punctuation in queries.
- The same word typed twice counts once.
- Words that clash with built-in object names ("constructor").
- A file that fails to download: a clear error, and a retry works.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Queries MUST be normalised exactly as the indexed text.
- **FR-002**: Sections MUST be ranked by BM25 (repeat-saturation 1.2, length penalty 0.75).
- **FR-003**: The best results MUST be selected with a hand-written bounded min-heap; equal
  scores order by reading order.
- **FR-004**: Only the files needed for the query MUST be downloaded; recently used ones MUST be
  kept in memory.
- **FR-005**: Each result MUST carry book, section, title, snippet segments marking matches, and
  the list of matched words.
- **FR-006**: Paging, book filtering and weighted extra terms MUST be supported.
- **FR-007**: Edge queries MUST return a stated reason instead of an error.

### Key Entities

- **Query**: reader words, optional extra weighted words, page, book filter.
- **Result page**: total matches, results, missing words, reason when empty.

## Success Criteria *(mandatory)*

- **SC-001**: After the needed files are loaded, a repeat query completes in under 50 ms.
- **SC-002**: The browser and the build agree on the term for 100% of corpus words.
- **SC-003**: The top 5 results of every fixed query stay unchanged unless deliberately updated.

## Assumptions

- Multi-word queries match sections containing any of the words; more and rarer words rank higher.
- Quoted phrases and suggestions arrive in spec 004; the interface arrives in spec 003.
