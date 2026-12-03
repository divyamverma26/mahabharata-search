"""Shard the index and write the static files."""

import hashlib
import json
import shutil
from pathlib import Path

from . import varint
from .index import suggestions
from .normalize import NAMES, STOPWORDS, prefix

SHARD_TARGET = 120_000
DOC_SHARD_SIZE = 4


def dumps(value):
    return json.dumps(value, ensure_ascii=False, separators=(",", ":"), sort_keys=True)


def group_by_prefix(index):
    groups = {}
    for key in index["positions"]:
        groups.setdefault(prefix(key), []).append(key)
    return {p: sorted(keys) for p, keys in sorted(groups.items())}


def assign_shards(index, groups, target=SHARD_TARGET):
    """Merge neighbouring prefixes until a shard reaches the target size.

    A prefix that is large on its own (such as "th") never drags its
    neighbours into the same download.
    """
    shards, current, size = {}, None, 0
    for name, keys in groups.items():
        postings = {k: index["postings"][k] for k in keys if k in index["postings"]}
        own = len(dumps(postings)) + len(
            varint.pack({k: index["positions"][k] for k in keys})
        )
        if current is None or size >= target or size + own > 2 * target:
            current, size = name, 0
        shards[name] = current
        size += own
    return shards


def render(sections, books, index, shard_target=SHARD_TARGET):
    """Return {relative path: bytes} for every output file."""
    groups = group_by_prefix(index)
    shards = assign_shards(index, groups, shard_target)
    members = {}
    for name, shard in shards.items():
        members.setdefault(shard, []).extend(groups[name])

    files = {}
    for shard, keys in members.items():
        postings = {k: index["postings"][k] for k in keys if k in index["postings"]}
        files[f"index/terms/{shard}.json"] = dumps(postings).encode()
        files[f"index/pos/{shard}.bin"] = varint.pack(
            {k: index["positions"][k] for k in keys}
        )
    for start in range(0, len(sections), DOC_SHARD_SIZE):
        chunk = sections[start : start + DOC_SHARD_SIZE]
        files[f"docs/{start // DOC_SHARD_SIZE}.json"] = dumps(chunk).encode()
    files["index/vocab.txt"] = ("\n".join(sorted(index["df"])) + "\n").encode()
    files["index/suggest.json"] = dumps(suggestions(index["df"])).encode()

    lengths = index["lengths"]
    meta = {
        "N": len(sections),
        "avgdl": round(sum(lengths) / len(lengths), 3),
        "lengths": lengths,
        "books": books,
        "stopwords": sorted(STOPWORDS),
        "names": sorted(NAMES),
        "shards": shards,
        "docShardSize": DOC_SHARD_SIZE,
    }
    digest = hashlib.sha256()
    for path in sorted(files):
        digest.update(path.encode() + b"\0" + files[path] + b"\0")
    digest.update(dumps(meta).encode())
    meta["version"] = digest.hexdigest()[:8]
    files["index/meta.json"] = dumps(meta).encode()
    return files


def write(files, out_dir):
    """Replace the generated folders; meta.json is written last."""
    out = Path(out_dir)
    for generated in ("index", "docs"):
        shutil.rmtree(out / generated, ignore_errors=True)
    for path in sorted(files, key=lambda p: (p == "index/meta.json", p)):
        target = out / path
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(files[path])
