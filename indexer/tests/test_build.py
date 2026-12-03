import json
from pathlib import Path

import pytest

from indexer import check, corpus, index, varint, write
from indexer.normalize import prefix

ROOT = Path(__file__).resolve().parents[2]


@pytest.fixture(scope="module")
def built():
    sections, books = corpus.load(ROOT / "corpus")
    data = index.build(sections)
    return sections, books, data, write.render(sections, books, data)


def test_build_is_deterministic(built):
    sections, books, _, files = built
    again = write.render(sections, books, index.build(sections))
    assert again == files


def test_meta_maps_terms_to_files(built):
    _, _, data, files = built
    meta = json.loads(files["index/meta.json"])
    shard = meta["shards"][prefix("arjuna")]
    terms = json.loads(files[f"index/terms/{shard}.json"])
    assert terms["arjuna"] == data["postings"]["arjuna"]
    positions = varint.unpack(files[f"index/pos/{shard}.bin"])
    assert positions["arjuna"] == data["positions"]["arjuna"]
    assert meta["N"] == len(meta["lengths"])
    assert len(meta["version"]) == 8


def test_version_changes_with_content(built):
    sections, books, _, files = built
    changed = [dict(s) for s in sections]
    changed[0]["text"] += " zyzzyva"
    other = write.render(changed, books, index.build(changed))
    version = lambda f: json.loads(f["index/meta.json"])["version"]
    assert version(other) != version(files)


def test_suggestions_and_vocabulary(built):
    files = built[3]
    suggest = json.loads(files["index/suggest.json"])
    words = [w for w, _ in suggest]
    assert len(words) <= 25_000 and words == sorted(words)
    assert {"arjuna", "dhritarashtra", "partha"} <= set(words)
    assert "the" not in words
    assert set(words) <= set(files["index/vocab.txt"].decode().split())


def test_budgets_and_fixed_queries_pass(built):
    _, failures = check.check(built[3], check.load_queries())
    assert failures == []


def test_check_reports_causes(built):
    files = built[3]
    _, failures = check.check(files, [{"q": "arjuna", "matches": 1}],
                              search_budget=10, query_budget=10)
    text = " ".join(failures)
    assert "search files" in text and "downloads" in text and "expected 1" in text


def test_write_replaces_old_output(built, tmp_path):
    stale = tmp_path / "index" / "old.json"
    stale.parent.mkdir(parents=True)
    stale.write_text("x")
    write.write(built[3], tmp_path)
    assert not stale.exists()
    assert (tmp_path / "index" / "meta.json").read_bytes() == built[3]["index/meta.json"]
