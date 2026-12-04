// Routes. Nothing here logs requests, queries or addresses.
import { capNano } from "./budget.ts";
import { parseVote, record, threshold, withinVoteLimit } from "./feedback.ts";
import { fakeModel, haikuModel, type Model } from "./model.ts";
import { confirmedPairs, expand } from "./synonyms.ts";
import { WORD, fold, loadVocab } from "./vocab.ts";

export interface Env {
  DB: D1Database;
  SITE_URL: string;
  ALLOWED_ORIGIN: string;
  BUDGET_USD?: string;
  CONFIRM_THRESHOLD?: string;
  ANTHROPIC_API_KEY?: string;
  HASH_SALT?: string;
  FAKE_MODEL?: string;
}

export interface Overrides {
  model?: Model | null;
  vocab?: () => Promise<Set<string>>;
  now?: () => number;
}

const LOCAL = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
const MAX_BODY = 2_000;
const EDGE_SECONDS = 300;

// Until HASH_SALT is set, addresses are salted with a random value that is only
// held in memory: an unsalted hash of an address is easy to reverse. Per-address
// limits then reset whenever the Worker restarts.
let spare = "";
const spareSalt = () => (spare ||= crypto.randomUUID());

function chooseModel(env: Env): Model | null {
  if (env.FAKE_MODEL === "1") return fakeModel;
  return env.ANTHROPIC_API_KEY ? haikuModel(env.ANTHROPIC_API_KEY) : null;
}

async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

export const allowedOrigin = (origin: string, env: Env) => origin === env.ALLOWED_ORIGIN || LOCAL.test(origin);

export function reply(body: unknown, status: number, headers: Record<string, string>): Response {
  return new Response(body === null ? null : JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

async function readBody(request: Request): Promise<Record<string, unknown> | null> {
  const text = await request.text();
  if (text.length > MAX_BODY) return null;
  try {
    const value: unknown = JSON.parse(text);
    return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
  } catch {
    return null;
  }
}

// The list is the same for everyone, so Cloudflare's edge keeps it for five
// minutes and D1 is read at most that often. (No-op where there is no cache.)
async function pairsBody(db: D1Database, url: URL): Promise<string> {
  const cache = (globalThis as { caches?: { default?: Cache } }).caches?.default;
  const key = `${url.origin}/synonyms`;
  const hit = await cache?.match(key);
  if (hit) return hit.text();
  const body = JSON.stringify({ pairs: await confirmedPairs(db) });
  await cache?.put(key, new Response(body, { headers: { "Cache-Control": `public, max-age=${EDGE_SECONDS}` } }) as never);
  return body;
}

async function forgetPairs(url: URL): Promise<void> {
  const cache = (globalThis as { caches?: { default?: Cache } }).caches?.default;
  await cache?.delete(`${url.origin}/synonyms`);
}

export async function handle(request: Request, env: Env, overrides: Overrides = {}): Promise<Response> {
  const origin = request.headers.get("Origin");
  if (origin && !allowedOrigin(origin, env)) return reply({ error: "origin not allowed" }, 403, {});
  const cors: Record<string, string> = origin
    ? { "Access-Control-Allow-Origin": origin, "Access-Control-Expose-Headers": "ETag", Vary: "Origin" }
    : {};
  if (request.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        ...cors,
        "Access-Control-Allow-Methods": "GET, POST",
        "Access-Control-Allow-Headers": "Content-Type, If-None-Match",
        "Access-Control-Max-Age": "86400",
      },
    });
  }

  const now = (overrides.now ?? Date.now)();
  const path = new URL(request.url).pathname;

  if (request.method === "GET" && path === "/synonyms") {
    const body = await pairsBody(env.DB, new URL(request.url));
    const etag = `"${(await sha256(body)).slice(0, 16)}"`;
    const headers = { ...cors, ETag: etag, "Cache-Control": `public, max-age=${EDGE_SECONDS}` };
    if (request.headers.get("If-None-Match") === etag) return reply(null, 304, headers);
    return new Response(body, { status: 200, headers: { "Content-Type": "application/json", ...headers } });
  }

  const ipHash = async () => {
    const address = request.headers.get("CF-Connecting-IP") ?? "local";
    return (await sha256(`${env.HASH_SALT || spareSalt()}|${address}`)).slice(0, 32);
  };

  if (request.method === "POST" && path === "/feedback") {
    const vote = parseVote(await readBody(request));
    if (!vote) return reply({ error: "bad feedback" }, 400, cors);
    if (!(await withinVoteLimit(env.DB, await ipHash(), now))) return reply({ error: "too many votes" }, 429, cors);
    const client = await sha256(`${env.HASH_SALT ?? ""}|client|${vote.client}`);
    const pairs = await record(env.DB, vote, client, threshold(env.CONFIRM_THRESHOLD), now);
    if (!pairs.length) return reply({ error: "no such suggestion" }, 404, cors);
    await forgetPairs(new URL(request.url));
    return reply({ pairs }, 200, { ...cors, "Cache-Control": "no-store" });
  }

  if (request.method === "POST" && path === "/expand") {
    const body = await readBody(request);
    const term = typeof body?.term === "string" ? fold(body.term) : "";
    if (!WORD.test(term)) return reply({ error: "term must be 2 to 30 letters" }, 400, cors);
    const result = await expand({
      db: env.DB,
      model: overrides.model === undefined ? chooseModel(env) : overrides.model,
      vocab: overrides.vocab ?? (() => loadVocab(env.SITE_URL)),
      cap: capNano(env.BUDGET_USD),
      now,
      ipHash: await ipHash(),
    }, term);
    return reply(result, 200, { ...cors, "Cache-Control": "no-store" });
  }

  return reply({ error: "not found" }, 404, cors);
}
