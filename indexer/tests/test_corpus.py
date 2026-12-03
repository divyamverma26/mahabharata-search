from pathlib import Path

import pytest

from indexer import corpus

VOLUME = """licence text
*** START OF THE PROJECT GUTENBERG EBOOK X ***
The Mahabharata
of
BOOK 1
ADI PARVA
 SECTION I

(Paushya Parva) Sauti said, 'The first[1] line
wraps here.'

Second paragraph.

Section II.

Text two.

SECTION IV-V

Text four.

FOOTNOTES

1. A note that must vanish.

The Mahabharata
of
BOOK 8
Karna-parva

1

Eighth book text.

2

More text.

*** END OF THE PROJECT GUTENBERG EBOOK X ***
licence again
"""

ROOT = Path(__file__).resolve().parents[2]


def test_sections_books_and_exclusions():
    found = list(corpus.parse_volume(VOLUME))
    assert [(b, l) for b, l, _ in found] == [
        (1, "I"), (1, "II"), (1, "IV-V"), (8, "I"), (8, "II")]
    everything = " ".join(t for _, _, t in found)
    for unwanted in ("licence", "note that must vanish", "[1]", "Mahabharata"):
        assert unwanted not in everything
    assert found[0][2] == (
        "(Paushya Parva) Sauti said, 'The first line wraps here.'\n\nSecond paragraph.")


def test_title_skips_notes_and_attribution():
    assert corpus.title_of("(Paushya Parva) Sauti said, 'The first line.'") == "The first line"
    assert corpus.title_of("[(Bhagavad Gita Chapter X)] \"The Holy One said, 'Once more.") == "The Holy One said, 'Once more"
    assert corpus.title_of("one two three four five six seven eight nine ten") == (
        "One two three four five six seven eight nine…")


def test_numbering_issues_reported():
    sections = [{"book": 1, "label": "I"}, {"book": 1, "label": "III"}]
    assert corpus.numbering_issues(sections) == ["book 1: section III where 2 expected"]


def test_missing_markers_fail():
    with pytest.raises(ValueError):
        list(corpus.parse_volume("no markers"))


def test_real_corpus_has_every_book_and_known_counts():
    sections, books = corpus.load(ROOT / "corpus")
    assert [b["n"] for b in books] == list(range(1, 19))
    assert len(sections) == 2108
    assert sum(b["count"] for b in books) == len(sections)
    assert (books[0]["count"], books[7]["count"], books[17]["count"]) == (236, 96, 6)
    assert not any("Project Gutenberg" in s["text"] for s in sections)
