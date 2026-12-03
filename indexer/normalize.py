"""Text normalisation. The browser mirrors these rules (web/js/text.js)."""

import re
import unicodedata
from functools import lru_cache
from pathlib import Path

from .porter import stem

DATA = Path(__file__).parent / "data"
TOKEN = re.compile(r"[a-z0-9]+")
POSSESSIVE = re.compile(r"(?<=[a-z0-9])['’]s(?![a-z0-9])")


def load_words(name):
    return frozenset((DATA / name).read_text(encoding="utf-8").split())


STOPWORDS = load_words("stopwords.txt")
NAMES = load_words("names.txt")


def fold(text):
    decomposed = unicodedata.normalize("NFD", text)
    plain = "".join(c for c in decomposed if not unicodedata.combining(c))
    return POSSESSIVE.sub("", plain.lower())


def tokenize(text):
    """All words in order, stopwords included; list index is the position."""
    return TOKEN.findall(fold(text))


@lru_cache(maxsize=None)
def term(token):
    if token in STOPWORDS or token in NAMES or len(token) < 3 or not token.isalpha():
        return token
    return stem(token)


def prefix(word):
    return word[:2] if len(word) > 1 else word + "_"
