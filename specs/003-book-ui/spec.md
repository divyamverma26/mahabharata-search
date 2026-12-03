# Feature Specification: Open Book Interface

**Feature Branch**: `003-book-ui`

**Created**: 2026-12-04

**Status**: Draft

**Input**: User description: "The open-book interface from the Figma frame: search on the left page, ranked results on the right, shelf of books, reading view (US2), usable on a phone and by keyboard and screen reader (US6)."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Search from the open book (Priority: P1)

**Independent Test**: Open the site, search, and compare with the Figma desktop frame.

**Acceptance Scenarios**:

1. **Given** the page is open, **When** the reader searches, **Then** the right page shows
   "Results for ...", numbered results with a book badge, title, highlighted snippet, matched
   words and "Read section", with pages and a sort choice (relevance or reading order).
2. **Given** results, **When** a book spine is chosen, **Then** results are limited to that book,
   and choosing it again clears the filter.
3. **Given** past searches, **Then** up to three recent ones are offered under the search box.
4. **Given** an empty, common-words-only or fruitless query, **Then** a plain explanation appears.

### User Story 2 - Read a passage (Priority: P2)

**Acceptance Scenarios**:

1. **Given** results, **When** "Read section" is chosen, **Then** the full section appears with
   matches highlighted, with previous and next section links.
2. **Given** the reading view, **When** the reader goes back (link or browser button), **Then**
   the same results page returns.
3. **Given** a copied address, **Then** it reopens the same search or section.

### User Story 3 - Phone, keyboard and screen reader (Priority: P3)

**Acceptance Scenarios**:

1. **Given** a 360 px wide screen, **Then** search sits above results, the shelf becomes a row of
   book chips, and nothing scrolls sideways.
2. **Given** a keyboard only, **Then** every control is reachable with visible focus.
3. **Given** a screen reader, **Then** the search box is labelled and result changes are announced.

### Edge Cases

- Index files fail to load: an error with a retry.
- A slower earlier search must not overwrite a newer one.
- Very long sections.
- Text from the address bar is shown as text, never interpreted as markup.
- Saved searches unavailable (private window).

## Requirements *(mandatory)*

- **FR-001**: The layout and styling MUST follow the Figma desktop frame; the HTML mock-up is
  secondary.
- **FR-002**: Colour contrast MUST meet WCAG AA.
- **FR-003**: The shelf MUST offer all 18 books.
- **FR-004**: Books, Characters and About links MUST each show their content on the right page.
- **FR-005**: No imagery of people.
- **FR-006**: Areas for extra-name chips and the helpfulness question MUST exist, hidden until
  there is something to show (specs 005 and 006).

## Success Criteria *(mandatory)*

- **SC-001**: A first-time reader can search and open a passage without instructions.
- **SC-002**: No horizontal scrolling from 360 px to 1440 px.
- **SC-003**: Every action is possible with the keyboard alone.

## Assumptions

- Figma shows four spines; all 18 are arranged on three shelves in the same style.
- The Figma snippet text is placeholder text and is not reproduced.
