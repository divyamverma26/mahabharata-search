from indexer import index

SECTIONS = [
    {"id": 0, "text": "Arjuna, the son of Kunti, fights. Arjuna fought."},
    {"id": 1, "text": "The bow of Kunti's son."},
]


def test_postings_counts_and_lengths():
    built = index.build(SECTIONS)
    assert built["postings"]["arjuna"] == [[0, 2]]
    assert built["postings"]["kunti"] == [[0, 1], [1, 1]]
    assert "the" not in built["postings"]
    assert built["lengths"] == [6, 3]


def test_positions_count_stopwords():
    positions = index.build(SECTIONS)["positions"]
    assert positions["son"] == {0: [2], 1: [4]}
    assert positions["of"] == {0: [3], 1: [2]}
    assert positions["kunti"] == {0: [4], 1: [3]}


def test_suggestions_keep_names_and_drop_stopwords_and_numbers():
    df = {"the": 9, "100": 8, "bow": 5, "arrow": 4, "arjuna": 1}
    assert index.suggestions(df, names={"arjuna", "nakula"}, limit=2) == [
        ["arjuna", 1], ["bow", 5]]
    words = [w for w, _ in index.suggestions(df, names={"arjuna"})]
    assert words == ["arjuna", "arrow", "bow"]
