# Implementation Plan: Learned Synonyms and the $2 Cap

**Branch**: `005-synonym-worker` | **Date**: 2026-12-04 | **Spec**: [spec.md](spec.md)

## Summary

A Cloudflare Worker in TypeScript with a D1 database serves confirmed pairs and expands new
names with Claude Haiku 5.5. The browser asks after showing plain results.

## Technical Context

**Language/Version**: TypeScript (erasable syntax only), Node 24 for tests

**Primary Dependencies**: `@anthropic-ai/sdk` (runtime); `wrangler`, `typescript`,
`@cloudflare/workers-types` (development)

**Storage**: Cloudflare D1 (SQLite)

**Testing**: `node --test` against the real SQL through `node:sqlite`, with a fake model

## Constitution Check

| Principle | Status |
|---|---|
| II Secrets | `ANTHROPIC_API_KEY` is a Worker secret only |
| III Budget | ledger with atomic reservation; hard-coded ceiling of $2; no retries |
| IV Degradation | browser treats every Worker failure as "no extra names" |
| VI Dependencies | one runtime package, the official SDK |
| VII Tests | ladder, caps, concurrency, filtering and promotion reading |

## Research decisions

- **Model**: `claude-haiku-5-5`, thinking disabled, effort low, `max_tokens` 300, structured
  output. Price $0.10 input and $0.50 output per million tokens (prompts up to 100K).
- **Money in integers**: nano-dollars; 100 per input token, 500 per output token.
- **Reservation**: 2,000 input and 300 output tokens (350,000 nano-dollars) taken with one
  conditional `UPDATE`; settled to actual usage on success. Released only when the API rejected
  the request with an HTTP status (not billed); kept on timeouts and dropped connections.
- **No SDK retries**, so one reservation covers at most one billed request.
- **Input gate**: only words in `index/vocab.txt` (read from the published site) can trigger a
  call, so the set of possible calls is finite.
- **In-flight lock** per name stops duplicate calls.
- **Refusals**: Haiku has no server-side fallback; a refusal is treated as no names.

## Project Structure

```text
worker/
├── package.json, tsconfig.json, wrangler.toml, .dev.vars.example
├── migrations/0001_init.sql
├── src/index.ts      # routes, CORS
├── src/synonyms.ts   # lookup ladder
├── src/budget.ts     # ledger and counters
├── src/model.ts      # Haiku and fake client
├── src/vocab.ts
└── tests/*.test.ts, tests/d1.ts
web/js/config.js, web/js/synonyms.js   # browser side
```
