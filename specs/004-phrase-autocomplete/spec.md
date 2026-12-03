# Feature Specification: Phrase Search and Autocomplete

**Feature Branch**: `004-phrase-autocomplete`

**Created**: 2026-12-04

**Status**: Draft

**Input**: User description: "Search an exact phrase in quotes (US8) and get suggestions while typing (US7)."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Exact phrase (Priority: P1)

**Acceptance Scenarios**:

1. **Given** the query `"son of Kunti"`, **Then** only sections where those words appear in that
   order, side by side, are returned, with the whole phrase highlighted in snippet and reading view.
2. **Given** a phrase plus unquoted words, **Then** every result holds the phrase and the other
   words still influence ranking.
3. **Given** a phrase that occurs nowhere, **Then** the reader is offered the search without quotes.

### User Story 2 - Suggestions while typing (Priority: P2)

**Acceptance Scenarios**:

1. **Given** two letters of the last word, **Then** up to 8 completions appear, most widespread
   first, within 50 ms; earlier words stay as typed.
2. **Given** the list, **When** arrow keys and Enter are used, **Then** the choice is searched;
   Escape closes it; pointer selection works too.
3. **Given** any character name in the list of names, **Then** it can be completed.

### Edge Cases

- Unbalanced quotes are treated as ordinary text; curly quotes work.
- A phrase made only of common words.
- Two phrases: both must be present.
- The suggestion file fails to load: searching still works.

## Requirements *(mandatory)*

- **FR-001**: Word positions MUST be downloaded only for quoted queries.
- **FR-002**: Phrase checking MUST start from the rarest word and walk position lists together.
- **FR-003**: Phrases MUST be ranked using their occurrence count.
- **FR-004**: Suggestions MUST be found by binary search of the sorted list and the best 8 kept
  with the bounded heap, after a pause of about 80 ms.
- **FR-005**: The suggestion list MUST be operable by keyboard and announced to screen readers.
- **FR-006**: A suggestion MUST be able to show confirmed other names beneath it (data arrives in
  spec 005).

## Success Criteria *(mandatory)*

- **SC-001**: Every returned section of a phrase query contains the phrase.
- **SC-002**: A completion takes under 50 ms.

## Assumptions

- Phrase words are compared the same way as ordinary words, so "sons of Kunti" also matches
  "son of Kunti".
