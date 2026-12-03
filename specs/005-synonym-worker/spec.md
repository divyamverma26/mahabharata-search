# Feature Specification: Learned Synonyms and the $2 Cap

**Feature Branch**: `005-synonym-worker`

**Created**: 2026-12-04

**Status**: Draft

**Input**: User description: "Find a character by any of their names (US3) and benefit from confirmed names (US5), with Claude Haiku asked at most once per new name and total spend capped at $2."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Any name finds the character (Priority: P1)

**Acceptance Scenarios**:

1. **Given** a search for a name, **When** other names are known or suggested, **Then** results
   widen to sections using only those names, and the extra names appear as removable chips; an
   unconfirmed one has a dashed border.
2. **Given** a chip is removed, **Then** the search runs without that name.
3. **Given** suggestions are slow or unavailable, **Then** plain results show immediately and
   nothing breaks.

### User Story 2 - Confirmed names are free and two-way (Priority: P1)

**Acceptance Scenarios**:

1. **Given** a confirmed pair, **When** either name is searched, **Then** the other is included at
   once with no language model call.
2. **Given** a typed prefix of a name with confirmed partners, **Then** the dropdown lists them.

### User Story 3 - Spend can never run away (Priority: P1)

**Acceptance Scenarios**:

1. **Given** total spend would exceed $2, **Then** no call is made and only stored names are returned.
2. **Given** 500 calls today or 20 requests from one address this hour, **Then** the same.
3. **Given** a name asked about in the last 30 days, **Then** the stored answer is used.
4. **Given** two readers ask about a new name together, **Then** only one call is made.

### Edge Cases

- Words not in the epic never reach the model.
- The model refuses, errors, times out or returns junk: nothing extra, no crash.
- Blocked pairs are never returned.
- Oversized or malformed requests are rejected.

## Requirements *(mandatory)*

- **FR-001**: The key MUST stay inside the server component.
- **FR-002**: Lookup order MUST be: confirmed pairs, stored answer, model.
- **FR-003**: Suggestions MUST be limited to 5 single words that occur in the epic, one hop only.
- **FR-004**: Extra names MUST score at 0.6 of the reader's words and never delay first results.
- **FR-005**: Spend MUST be reserved at worst-case cost before each call and settled afterwards;
  the $2 lifetime total MUST hold under concurrent requests. Configuration may lower it, not raise it.
- **FR-006**: No query text MUST be logged with addresses; addresses are stored only hashed.
- **FR-007**: Confirmed pairs MUST be served in one cacheable list, refreshed every 5 minutes.
- **FR-008**: Tests and local development MUST not spend money.

### Key Entities

- **Stored answer**: name, suggested names, model, time.
- **Pair**: two names in sorted order, likes, dislikes, status.
- **Spend ledger**: total reserved and spent.
- **Counter**: calls per day, requests per address per hour.

## Success Criteria *(mandatory)*

- **SC-001**: Searching "Partha" with the pair Arjuna–Partha confirmed returns sections that say only "Arjuna".
- **SC-002**: No sequence of requests makes total spend exceed $2.
- **SC-003**: With the server component off, every earlier feature still works.

## Assumptions

- Only words recognised as names trigger a lookup.
- Votes arrive in spec 006; deployment in spec 007 or by the owner.
