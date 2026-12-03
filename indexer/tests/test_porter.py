import pytest

from indexer.porter import stem


@pytest.mark.parametrize("word,expected", [
    ("caresses", "caress"), ("ponies", "poni"), ("cats", "cat"), ("agreed", "agre"),
    ("plastered", "plaster"), ("motoring", "motor"), ("sing", "sing"),
    ("hopping", "hop"), ("falling", "fall"), ("filing", "file"), ("happy", "happi"),
    ("sky", "sky"), ("relational", "relat"), ("generalizations", "gener"),
    ("hopefulness", "hope"), ("adoption", "adopt"), ("controll", "control"),
    ("rate", "rate"), ("cease", "ceas"), ("is", "is"),
])
def test_published_examples(word, expected):
    assert stem(word) == expected


def test_spec_examples():
    assert stem("fights") == stem("fighting") == "fight"
    assert stem("fought") == "fought"
