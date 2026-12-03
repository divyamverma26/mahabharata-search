# Feature Specification: Corpus Indexer

**Feature Branch**: `001-corpus-indexer`

**Created**: 2026-12-04

**Status**: Draft

**Input**: User description: "Corpus indexer (spec 1 of 7). Turn the raw public-domain Ganguli translation of the Mahabharata into a set of static search index files."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Searchable sections from the raw epic (Priority: P1)

The project owner runs one build over the raw translation and gets every section of all 18 books
as a separate searchable document, with the data needed to rank them.

**Why this priority**: Nothing can be searched without it.

**Independent Test**: Run the build and check that all 18 books appear, and that a known word
points to the sections that contain it with correct counts.

**Acceptance Scenarios**:

1. **Given** the four raw volumes, **When** the build runs, **Then** every section is a document
   with book number, book name and section number, and no licence text, title pages or footnotes
   are included.
2. **Given** the built index, **When** a word is looked up, **Then** it lists exactly the sections
   containing it, with how often it occurs and each section's length.
3. **Given** "Bhīshma", "Bhishma" and "BHISHMA'S", **When** normalised, **Then** all give the same
   term; "fights" and "fighting" share a term while "fought" stays separate; "Arjuna" is not
   shortened.

---

### User Story 2 - Files a browser can load cheaply (Priority: P2)

A reader's browser downloads only the small pieces needed for their query: word entries, section
text, word positions (for phrases), the suggestion list, the vocabulary and the metadata.

**Why this priority**: Speed on a phone over 4G depends on it.

**Independent Test**: For a fixed set of typical queries, add up the sizes of the files needed and
the total size of all files.

**Acceptance Scenarios**:

1. **Given** the built output, **When** a query's words are known, **Then** the metadata alone
   says which files hold them.
2. **Given** the positions data, **When** decoded, **Then** it reproduces every word position,
   counted with common words included.
3. **Given** the suggestion list, **Then** it holds the most widespread surface words up to 25,000
   entries, includes every listed character name, and excludes common words and numbers.

---

### User Story 3 - A build that can be trusted (Priority: P3)

The build reports real counts and sizes, produces identical output for identical input, and fails
loudly if something regresses.

**Why this priority**: Protects ranking and size budgets as the code changes.

**Independent Test**: Build twice and compare; break a size budget or a fixed query and see the
build fail.

**Acceptance Scenarios**:

1. **Given** unchanged input and code, **When** built twice, **Then** the output files and build
   version are identical.
2. **Given** a size budget is exceeded or a fixed query's top results change, **When** the check
   runs, **Then** it fails and names the cause.

### Edge Cases

- Headings that are indented, differently capitalised, or span two numbers ("XXXIV-XXXV").
- Skipped or repeated section numbers in the source: kept as distinct documents and reported.
- Footnote markers inside text and footnote blocks at the end of a book.
- Hyphenated words, possessives, quotes nested several deep.
- Words made only of digits or punctuation.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The build MUST split the translation into one document per section, recording book
  number (1-18), book name and section label.
- **FR-002**: The build MUST exclude publisher licence text, title pages and footnotes.
- **FR-003**: Text MUST be normalised by lowercasing, removing punctuation and diacritics, and
  dropping possessive endings.
- **FR-004**: Common words MUST be left out of the ranked word entries but MUST keep their places
  in the position data.
- **FR-005**: Words MUST be reduced to stems, except entries in a hand-maintained list of proper
  names.
- **FR-006**: The build MUST record, per term, the sections containing it and the count in each;
  per section, its length; and for the whole corpus, the number of sections and average length.
- **FR-007**: The build MUST write, split into small files: term entries, word positions, section
  text with headings, and single files for metadata, vocabulary and suggestions.
- **FR-008**: The suggestion list MUST contain surface words (not stems) with the number of
  sections each appears in, all listed character names, at most 25,000 entries, sorted
  alphabetically.
- **FR-009**: The metadata MUST include a build version that changes whenever any output changes,
  so readers pick up a new build.
- **FR-010**: Output MUST be deterministic.
- **FR-011**: The build MUST print counts and sizes and MUST fail when the total exceeds 15 MB, or
  when a fixed typical query needs more than 500 KB, or when fixed query expectations are not met.
- **FR-012**: Generated files MUST NOT be committed.

### Key Entities

- **Section document**: id, book number, book name, section label, title line, text, length.
- **Term entry**: term, list of (section, count).
- **Position entry**: term, per section, ordered word positions.
- **Suggestion**: surface word, number of sections.
- **Build metadata**: version, section count, average length, stopword list, file map.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: All 18 books are present and the number of documents matches the number of section
  headings in the source.
- **SC-002**: The ranked-search files and suggestion list total under 15 MB; section text is
  reported separately.
- **SC-003**: Each fixed typical query needs under 500 KB of compressed downloads.
- **SC-004**: A full build completes in under 5 minutes on an ordinary laptop.
- **SC-005**: Two builds of the same input are byte-identical.

## Assumptions

- Corpus: Project Gutenberg eBooks 15474-15477 (Ganguli, public domain), split by book and section.
- "Total index under 15 MB" covers the files used to search (terms, positions, suggestions,
  vocabulary, metadata). Section text is the corpus itself (about 15 MB raw) and is downloaded
  only for results shown.
- Download size is measured compressed, because the static host compresses text in transit.
- Section titles are not in the source; a title is taken from the section's opening words.
