# Mahabharata Search

A full-text search engine over Kisari Mohan Ganguli's English translation of the Mahabharata,
written from scratch: no search library. Ranking, phrase search and autocomplete run in your
browser on static files.

**Live:** https://divyamverma26.github.io/mahabharata-search/

The synonym Worker is deployed and connected, but its secrets are not set yet, so it asks
Claude nothing and costs nothing. To switch synonyms on, do steps 1 and 4 under
[Deploy the synonym Worker](#deploy-the-synonym-worker).

## What is hand-written

- Tokenizer and Porter stemmer (Python and JavaScript, checked word for word against each other)
- Inverted index with sharding, and gap-encoded variable-length word positions
- BM25 ranking with a bounded min-heap for the top 10
- Exact phrase search by walking position lists together
- Autocomplete over 25,000 words by binary search
- Synonyms suggested by Claude Haiku 5.5, confirmed or blocked by readers' votes

## Architecture

```mermaid
flowchart LR
  subgraph build["Build (GitHub Actions)"]
    corpus[Ganguli text] --> indexer[Python indexer] --> files[(index and section files)]
  end
  files --> pages[GitHub Pages]
  subgraph browser["Reader's browser"]
    sw[Service Worker cache] --> engine[BM25, top-k, phrases, autocomplete] --> ui[Open-book interface]
  end
  pages --> sw
  engine -. new names, votes .-> worker[Cloudflare Worker]
  worker --> d1[(D1: pairs, votes, spend ledger)]
  worker -. only a never-seen name .-> haiku[Claude Haiku 5.5]
```

Search keeps working if the Worker or Haiku is down.

## Measured (laptop, 2026-12-04)

| Measure | Value |
|---|---|
| Sections / words | 2,108 / 2,419,849 |
| Search files | 10.93 MB |
| Typical query download (gzipped) | 150-210 KB; a phrase query 444 KB |
| Query time with files loaded (Node) | 4-8 ms |
| Full index build | about 10 s |

## Run it locally

Needs Python 3.12+ and Node 24.

```bash
python -m indexer --corpus corpus --out site --web web
python -m http.server 8123 --bind 127.0.0.1 --directory site
```

Synonyms locally, with a fake model that costs nothing:

```bash
cd worker
npm ci
cp .dev.vars.example .dev.vars
npm run migrate:local
npm run dev
```

## Tests

```bash
python -m pip install pytest
python -m pytest indexer
cd web && npm test
cd ../worker && npm test && npm run typecheck
```

Web tests need the index built into `site/` first.

## Deploy the synonym Worker

Needs a free Cloudflare account and an Anthropic API key.

1. In the Anthropic Console, set the monthly spend limit to **$2** (the backstop).
2. In `worker/`: `npx wrangler login`, then `npx wrangler d1 create mahabharata-synonyms` and put
   the printed id into `wrangler.toml`.
3. `npm run migrate:remote`
4. `npx wrangler secret put ANTHROPIC_API_KEY` and `npx wrangler secret put HASH_SALT`
   (any long random text).
5. `npm run deploy`, then set the repository variable `SYNONYM_API` to the Worker's address
   (Settings, Secrets and variables, Actions, Variables) and re-run the workflow.

### Spending limits

The Worker keeps its own ledger and **never spends more than $2 in total**: each call's worst
case is reserved before it is made, and the code ignores any higher setting. It also allows at
most 500 calls a day and 20 lookups per address per hour, and only words that occur in the epic
can cause a call. `CONFIRM_THRESHOLD` in `wrangler.toml` is 1 for the demo; 3 is safer once public.

## How it was built

Spec-driven with [Spec Kit](https://github.com/github/spec-kit): each folder in [`specs/`](specs/)
has its specification, plan and tasks, and each was built on its own branch.

| Spec | Subject |
|---|---|
| 001 | Corpus indexer |
| 002 | Browser search engine |
| 003 | Open-book interface |
| 004 | Phrase search and autocomplete |
| 005 | Learned synonyms and the spend cap |
| 006 | Votes and promotion |
| 007 | Caching, deployment, accessibility |

## Text

The translation (1883-1896) is in the public domain; the files in `corpus/` come from
[Project Gutenberg](https://www.gutenberg.org/) (eBooks 15474-15477) with its licence text intact.
