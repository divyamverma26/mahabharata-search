"""python -m indexer --corpus corpus --out site"""

import argparse
import shutil
import sys
import time
from pathlib import Path

from . import check, corpus, index, write


def copy_web(web, out):
    """Copy the static site (pages, styles, scripts) next to the index."""
    web, out = Path(web), Path(out)
    out.mkdir(parents=True, exist_ok=True)
    for entry in web.iterdir():
        if entry.is_file() and entry.name != "package.json":
            shutil.copy2(entry, out / entry.name)
        elif entry.name in ("js", "css"):
            shutil.copytree(entry, out / entry.name, dirs_exist_ok=True)


def main(argv=None):
    parser = argparse.ArgumentParser(prog="indexer")
    parser.add_argument("--corpus", default="corpus")
    parser.add_argument("--out", default="site")
    parser.add_argument("--web", help="copy this static site into the output")
    parser.add_argument("--no-check", action="store_true",
                        help="skip budgets and fixed queries")
    args = parser.parse_args(argv)

    started = time.perf_counter()
    sections, books = corpus.load(args.corpus)
    built = index.build(sections)
    files = write.render(sections, books, built)
    write.write(files, args.out)
    if args.web:
        copy_web(args.web, args.out)

    print(f"books: {len(books)}  sections: {len(sections)}")
    print(f"words: {sum(len(p) for d in built['positions'].values() for p in d.values())}  "
          f"terms: {len(built['postings'])}  surface words: {len(built['df'])}")
    print(f"suggestions: {len(index.suggestions(built['df']))}  files: {len(files)}")
    for issue in corpus.numbering_issues(sections):
        print(f"source numbering: {issue}")
    failures = []
    if not args.no_check:
        report, failures = check.check(files, check.load_queries())
        print("\n".join(report))
    print(f"built in {time.perf_counter() - started:.1f} s")
    for failure in failures:
        print(f"FAIL: {failure}", file=sys.stderr)
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
