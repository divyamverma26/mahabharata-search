"""Split the Project Gutenberg volumes into one document per section."""

import re
from pathlib import Path

BOOK_NAMES = (
    "Adi Parva", "Sabha Parva", "Vana Parva", "Virata Parva", "Udyoga Parva",
    "Bhishma Parva", "Drona Parva", "Karna Parva", "Shalya Parva", "Sauptika Parva",
    "Stri Parva", "Santi Parva", "Anusasana Parva", "Aswamedha Parva",
    "Asramavasika Parva", "Mausala Parva", "Mahaprasthanika Parva",
    "Svargarohanika Parva",
)

START = re.compile(r"^\*\*\* START OF .*\*\*\*\s*$", re.M)
END = re.compile(r"^\*\*\* END OF .*\*\*\*\s*$", re.M)
BOOK = re.compile(r"^BOOK\s+(\d+)$")
SECTION = re.compile(r"^section\s+([ivxlc]+(?:-[ivxlc]+)?)\s*\.?$", re.I)
NUMBER = re.compile(r"^\d{1,3}$")
# These books number their sections with a bare figure on its own line.
NUMBERED_BOOKS = frozenset({8, 9, 10, 11, 16, 17, 18})
STOP = re.compile(r"^(footnotes:?|the mahabharata)$", re.I)
FOOTNOTE_MARK = re.compile(r"\[\d+\]")
ATTRIBUTION = re.compile(
    r"^[\"'\s]*(?:\([^)]*\)\s*)?(?:Om!\s*)?[\"'\s]*"
    r"[A-Z][\w-]*(?: [A-Z][\w-]*)?\s+(?:said|continued|replied|answered)"
    r"(?:\s+(?:unto|to)\s+[A-Z][\w-]*)?\s*[,.:;]\s*[\"'\s-]*"
)
TITLE_WORDS = 9


def body_of(raw):
    start, end = START.search(raw), END.search(raw)
    if not start or not end:
        raise ValueError("missing Project Gutenberg start or end marker")
    return raw[start.end() : end.start()]


def paragraphs(lines):
    """Re-join hard-wrapped lines; blank lines separate paragraphs."""
    result, current = [], []
    for line in lines:
        if line.strip():
            current.append(line.strip())
        elif current:
            result.append(" ".join(current))
            current = []
    if current:
        result.append(" ".join(current))
    return result


LEADING_NOTE = re.compile(r"^[\"'\s]*(?:\[[^\]]*\]|\([^)]*\))\s*")


def title_of(text):
    rest = LEADING_NOTE.sub("", text)
    while True:
        match = ATTRIBUTION.match(rest)
        if not match or match.end() == 0:
            break
        rest = rest[match.end() :]
    words = rest.lstrip("\"'- ").split()
    if not words:
        words = text.split()
    title = " ".join(words[:TITLE_WORDS]).rstrip(" ,;:.\"'-")
    if len(words) > TITLE_WORDS:
        title += "…"
    return title[:1].upper() + title[1:]


def to_roman(value):
    result = ""
    for number, letters in ((100, "C"), (90, "XC"), (50, "L"), (40, "XL"),
                            (10, "X"), (9, "IX"), (5, "V"), (4, "IV"), (1, "I")):
        while value >= number:
            result += letters
            value -= number
    return result


def parse_volume(raw):
    """Yield (book number, section label, text) in reading order."""
    book, label, lines = None, None, []

    def finish():
        if label is None:
            return None
        text = "\n\n".join(paragraphs(lines))
        return (book, label, FOOTNOTE_MARK.sub("", text)) if text else None

    for line in body_of(raw).splitlines():
        stripped = line.strip()
        book_match = BOOK.match(stripped)
        section_match = SECTION.match(stripped)
        number_match = NUMBER.match(stripped) if book in NUMBERED_BOOKS else None
        if book_match or section_match or number_match or STOP.match(stripped):
            done = finish()
            if done:
                yield done
            label, lines = None, []
            if book_match:
                book = int(book_match.group(1))
            elif section_match:
                if book is None:
                    raise ValueError(f"section {stripped!r} before any book heading")
                label = section_match.group(1).upper()
            elif number_match:
                label = to_roman(int(stripped))
        elif label is not None:
            lines.append(line)
    done = finish()
    if done:
        yield done


def load(corpus_dir):
    """Return (sections, books) for every volume in the directory."""
    files = sorted(Path(corpus_dir).glob("*.txt"))
    if not files:
        raise ValueError(f"no .txt volumes in {corpus_dir}")
    sections = []
    for path in files:
        for book, label, text in parse_volume(path.read_text(encoding="utf-8-sig")):
            sections.append(
                {"id": len(sections), "book": book, "label": label,
                 "title": title_of(text), "text": text}
            )
    books = []
    for section in sections:
        if not books or books[-1]["n"] != section["book"]:
            books.append({"n": section["book"], "name": BOOK_NAMES[section["book"] - 1],
                          "start": section["id"], "count": 0})
        books[-1]["count"] += 1
    return sections, books


def roman(value):
    numbers = {"I": 1, "V": 5, "X": 10, "L": 50, "C": 100}
    total = 0
    for i, ch in enumerate(value):
        n = numbers[ch]
        total += -n if i + 1 < len(value) and numbers[value[i + 1]] > n else n
    return total


def numbering_issues(sections):
    """Gaps and repeats in the source's own section numbers."""
    issues, previous = [], {}
    for s in sections:
        parts = [roman(p) for p in s["label"].split("-")]
        expected = previous.get(s["book"], 0) + 1
        if parts[0] != expected:
            issues.append(f"book {s['book']}: section {s['label']} where {expected} expected")
        previous[s["book"]] = parts[-1]
    return issues
