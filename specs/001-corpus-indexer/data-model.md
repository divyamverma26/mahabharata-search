# Data Model

- **Section**: `id` (0-based, in reading order), `book` (1-18), `label` (roman, for example
  `XII` or `XXXIV-XXXV`), `title`, `text` (paragraphs separated by a blank line).
- **Length**: number of non-stopword tokens in a section.
- **Posting**: `[sectionId, termFrequency]`, sorted by section id.
- **Positions**: per term, per section, ascending token positions (all tokens counted).
- **Suggestion**: `[word, sectionsContainingIt]`, unstemmed, sorted by word.
- **Book**: `n`, `name`, `start` (first section id), `count`.
- **Metadata**: see [contracts/index-format.md](contracts/index-format.md).
