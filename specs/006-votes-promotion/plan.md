# Implementation Plan: Votes and Promotion

**Branch**: `006-votes-promotion` | **Date**: 2026-12-04 | **Spec**: [spec.md](spec.md)

## Summary

`POST /feedback` records votes in D1 and recomputes the pair inside one batch (a transaction).
The browser shows the Figma "Did the extra names help?" box for unconfirmed names.

## Technical Context

TypeScript Worker and plain JavaScript; no new dependencies.

## Constitution Check

Pass: no model calls, no secrets, failures are reported and harmless (IV), buttons are labelled
and report their state (V), vote and promotion rules unit-tested (VII).

## Contract

`POST /feedback` `{"term":"partha","synonyms":["arjuna"],"vote":1,"client":"<uuid>"}`
returns `{"pairs":[{"a":"arjuna","b":"partha","status":"confirmed","likes":1,"dislikes":0}]}`.
`400` bad body, `404` none of the pairs was ever suggested, `429` too many votes.

## Project Structure

```text
worker/src/feedback.ts, worker/tests/feedback.test.ts
web/js/synonyms.js, web/js/views.js, web/js/app.js
```
