# Quickstart: validate the indexer

```powershell
.\.venv\Scripts\python -m pytest indexer -q
```

```powershell
.\.venv\Scripts\python -m indexer --corpus corpus --out site
```

Expected: the report lists 18 books, section and term counts, file sizes and the typical query
downloads; the command exits 0. Running it twice gives byte-identical files.
