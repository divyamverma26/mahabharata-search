# Contract: Worker API

All bodies are JSON. Cross-origin requests are allowed from the configured site origin and from
local development hosts.

## `GET /synonyms`
`200 {"pairs":[["arjuna","partha"]]}` with `ETag` and `Cache-Control: public, max-age=300`;
`304` when `If-None-Match` matches.

## `POST /expand`
Request `{"term":"partha"}` (2-30 letters a-z).
```json
{"synonyms":["arjuna"],"source":"llm","details":[{"word":"arjuna","source":"llm"}]}
```
`source` is `confirmed`, `cache` or `llm`. `limited` is added (`"ip"`, `"day"` or `"budget"`)
when a cap prevented a call. `400` for a bad body.

## Tables
`candidates(term PK, synonyms_json, model, created_at)`,
`pairs(term_a, term_b, likes, dislikes, status, updated_at, PK(term_a,term_b), term_a<term_b)`,
`votes(term_a, term_b, client_hash, vote, created_at, PK(term_a,term_b,client_hash))`,
`budget(id=1, spent_nano)`, `counters(key PK, count, expires_at)`, `inflight(term PK, started_at)`.
