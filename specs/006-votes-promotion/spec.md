# Feature Specification: Votes and Promotion

**Feature Branch**: `006-votes-promotion`

**Created**: 2026-12-04

**Status**: Draft

**Input**: User description: "Tell the engine whether the extra names helped (US4) so that other readers benefit (US5)."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Say whether the names helped (Priority: P1)

**Acceptance Scenarios**:

1. **Given** extra names that are suggested and unconfirmed, **Then** "Did the extra names help?
   Yes / No" appears; with only confirmed names, or none, it does not.
2. **Given** some chips were removed, **When** the reader votes, **Then** only names still showing
   receive the vote.
3. **Given** a reader votes again, **Then** their vote changes and is not counted twice.
4. **Given** a reader says No, **Then** those names are not added again in their browser.

### User Story 2 - Everyone benefits (Priority: P1)

**Acceptance Scenarios**:

1. **Given** net likes from different browsers reach the threshold, **Then** the pair is confirmed
   and served both ways with no model call.
2. **Given** net dislikes reach the threshold, **Then** the pair is blocked and never offered.

### Edge Cases

- Votes for pairs the engine never suggested are refused.
- Many votes from one address are limited.
- Two votes arriving together both count.
- The server is unreachable: the reader is told and can retry.

## Requirements *(mandatory)*

- **FR-001**: One vote per browser per pair.
- **FR-002**: The threshold MUST be a setting (default 3; 1 for the demo).
- **FR-003**: Counts and status MUST be updated together, so concurrent votes are all counted.
- **FR-004**: Browser identity MUST be a random value stored only as a hash.
- **FR-005**: At most 30 feedback requests per address per hour.

## Success Criteria *(mandatory)*

- **SC-001**: After enough likes, searching either name includes the other without a model call.
- **SC-002**: Repeated votes by one browser never move a pair by more than one.

## Assumptions

- The deployed demo uses a threshold of 1, as the design document sets for the demo.
