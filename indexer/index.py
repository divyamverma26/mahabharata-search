"""Build postings, positions, lengths and word lists from sections."""

from collections import Counter

from .normalize import NAMES, STOPWORDS, term, tokenize

SUGGESTION_LIMIT = 25_000


def build(sections):
    """Return the in-memory index for sections numbered from 0."""
    postings, positions, lengths, document_frequency = {}, {}, [], Counter()
    for section in sections:
        section_id = section["id"]
        tokens = tokenize(section["text"])
        counts, length = Counter(), 0
        for position, token in enumerate(tokens):
            key = term(token)
            positions.setdefault(key, {}).setdefault(section_id, []).append(position)
            if token not in STOPWORDS:
                counts[key] += 1
                length += 1
        for key, frequency in counts.items():
            postings.setdefault(key, []).append([section_id, frequency])
        lengths.append(length)
        document_frequency.update(set(tokens) - STOPWORDS)
    return {
        "postings": postings,
        "positions": positions,
        "lengths": lengths,
        "df": document_frequency,
    }


def suggestions(document_frequency, names=NAMES, limit=SUGGESTION_LIMIT):
    """Listed names first, then the most widespread words, sorted by word."""
    chosen = {n: document_frequency[n] for n in names if document_frequency.get(n)}
    others = sorted(
        (w for w in document_frequency
         if w not in chosen and w not in STOPWORDS and len(w) > 1 and w.isalpha()),
        key=lambda w: (-document_frequency[w], w),
    )
    for word in others[: max(0, limit - len(chosen))]:
        chosen[word] = document_frequency[word]
    return [[w, chosen[w]] for w in sorted(chosen)]
