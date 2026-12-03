from indexer.normalize import STOPWORDS, prefix, term, tokenize


def test_diacritics_case_and_possessive_fold_together():
    assert tokenize("Bhīshma Bhishma BHISHMA'S Bhishma’s") == ["bhishma"] * 4


def test_punctuation_and_hyphens_split_words():
    assert tokenize("'\"'Krishna-Dwaipayana,' said he.[1]") == [
        "krishna", "dwaipayana", "said", "he", "1"]


def test_names_stopwords_and_numbers_are_not_stemmed():
    assert term("arjuna") == "arjuna"
    assert term("pandavas") == "pandavas"
    assert term("this") == "this"
    assert term("100th") == "100th"
    assert term("fighting") == "fight"


def test_stopwords_include_the_spec_examples():
    assert {"the", "of", "and"} <= STOPWORDS


def test_prefix():
    assert prefix("arjuna") == "ar"
    assert prefix("a") == "a_"
