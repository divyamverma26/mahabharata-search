"""Size budgets and fixed query expectations. A failure stops the deploy."""

import gzip
import json
from pathlib import Path

from . import varint
from .normalize import STOPWORDS, prefix, term, tokenize

SEARCH_BUDGET = 15 * 1024 * 1024
QUERY_BUDGET = 500 * 1024
QUERIES = Path(__file__).parent / "data" / "queries.json"


def load_queries():
    return json.loads(QUERIES.read_text(encoding="utf-8"))


def _compressed(data):
    return len(gzip.compress(data, mtime=0))


def evaluate(files, query):
    """Return (matching section ids, gzipped bytes needed) for one query."""
    meta = json.loads(files["index/meta.json"])
    phrase = query.startswith('"') and query.endswith('"')
    tokens = tokenize(query)
    keys = [term(t) for t in tokens if phrase or t not in STOPWORDS]
    needed = {"index/meta.json"}
    per_key = []
    for key in keys:
        shard = meta["shards"].get(prefix(key))
        if shard is None:
            return [], 0
        if phrase:
            path = f"index/pos/{shard}.bin"
            entry = varint.unpack(files[path]).get(key, {})
        else:
            path = f"index/terms/{shard}.json"
            entry = dict(json.loads(files[path]).get(key, []))
        needed.add(path)
        per_key.append(entry)
    if not per_key:
        return [], 0
    matches = set(per_key[0]).intersection(*per_key[1:])
    if phrase:
        matches = {
            d for d in matches
            if any(all(p + i in set(e[d]) for i, e in enumerate(per_key))
                   for p in per_key[0][d])
        }
        weight = lambda d: sum(len(e[d]) for e in per_key)
    else:
        weight = lambda d: sum(e[d] for e in per_key)
    top = sorted(matches, key=lambda d: (-weight(d), d))[:10]
    needed |= {f"docs/{d // meta['docShardSize']}.json" for d in top}
    return sorted(matches), sum(_compressed(files[p]) for p in needed)


def sizes(files):
    search = sum(len(v) for k, v in files.items() if k.startswith("index/"))
    docs = sum(len(v) for k, v in files.items() if k.startswith("docs/"))
    return search, docs


def check(files, queries, search_budget=SEARCH_BUDGET, query_budget=QUERY_BUDGET):
    """Return (report lines, failures)."""
    meta = json.loads(files["index/meta.json"])
    search, docs = sizes(files)
    report = [f"search files: {search / 1048576:.2f} MB",
              f"section text: {docs / 1048576:.2f} MB"]
    failures = []
    if search > search_budget:
        failures.append(f"search files are {search} bytes, budget {search_budget}")
    for expected in queries:
        query = expected["q"]
        matches, downloaded = evaluate(files, query)
        report.append(f"query {query!r}: {len(matches)} sections, "
                      f"{downloaded / 1024:.0f} KB compressed")
        if downloaded > query_budget:
            failures.append(f"query {query!r} downloads {downloaded} bytes, "
                            f"budget {query_budget}")
        if "matches" in expected and len(matches) != expected["matches"]:
            failures.append(f"query {query!r} matched {len(matches)} sections, "
                            f"expected {expected['matches']}")
        found = set()
        for section_id in matches:
            book = next(b for b in meta["books"]
                        if b["start"] <= section_id < b["start"] + b["count"])
            found.add(book["n"])
        for book in expected.get("books", []):
            if book not in found:
                failures.append(f"query {query!r} no longer matches book {book}")
    return report, failures
