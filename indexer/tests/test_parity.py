"""The browser must turn every corpus word into the same term as the build."""

import json
import shutil
import subprocess
from pathlib import Path

import pytest

from indexer import corpus
from indexer.normalize import NAMES, STOPWORDS, term, tokenize

ROOT = Path(__file__).resolve().parents[2]

SCRIPT = """
import { createTerms, tokenize } from "./web/js/text.js";
let input = "";
for await (const chunk of process.stdin) input += chunk;
const { meta, words, texts } = JSON.parse(input);
const terms = createTerms(meta);
process.stdout.write(JSON.stringify({
  terms: words.map((w) => terms.term(w)),
  tokens: texts.map(tokenize),
}));
"""


@pytest.mark.skipif(shutil.which("node") is None, reason="node is not installed")
def test_javascript_matches_python():
    sections, _ = corpus.load(ROOT / "corpus")
    words = sorted({w for s in sections for w in tokenize(s["text"])})
    texts = [s["text"] for s in sections[::20]]
    texts.append("Bhīshma's KRISHNA’S o'er 'tis Æra naïve[12]")
    payload = {"meta": {"stopwords": sorted(STOPWORDS), "names": sorted(NAMES)},
               "words": words, "texts": texts}
    done = subprocess.run(
        ["node", "--input-type=module", "-e", SCRIPT], cwd=ROOT, check=True,
        input=json.dumps(payload).encode(), capture_output=True)
    result = json.loads(done.stdout)
    differing = [(w, term(w), js) for w, js in zip(words, result["terms"]) if term(w) != js]
    assert differing == []
    assert result["tokens"] == [tokenize(t) for t in texts]
