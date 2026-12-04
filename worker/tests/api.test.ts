import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { CEILING_NANO, RESERVE_NANO, costNano } from "../src/budget.ts";
import { handle, type Env, type Overrides } from "../src/app.ts";
import { ModelError, fakeModel, haikuModel, type Model } from "../src/model.ts";
import { CALLS_PER_DAY } from "../src/synonyms.ts";
import { testDatabase } from "./d1.ts";

const VOCAB = new Set(["partha", "arjuna", "dhananjaya", "savyasachin", "kaunteya", "bhishma", "gangeya", "bow",
  ...Array.from({ length: 30 }, (_, i) => "word" + "abcdefghijklmnopqrstuvwxyzABCD"[i].toLowerCase() + "x".repeat(1 + Math.floor(i / 26)))]);

function setup(overrides: Overrides = {}, env: Partial<Env> = {}) {
  const database = testDatabase();
  const calls: string[] = [];
  const counting: Model = async (term) => {
    calls.push(term);
    return (overrides.model ?? fakeModel)(term);
  };
  let now = Date.UTC(2026, 11, 4);
  const full: Env = { DB: database.db, SITE_URL: "https://site.test", ALLOWED_ORIGIN: "https://me.github.io", ...env };
  const options: Overrides = {
    vocab: async () => VOCAB,
    now: () => now,
    ...overrides,
    model: overrides.model === null ? null : counting,
  };
  const call = (path: string, init: RequestInit = {}) => handle(new Request("https://w.test" + path, init), full, options);
  const expand = async (term: string, ip = "1.1.1.1") =>
    (await call("/expand", { method: "POST", body: JSON.stringify({ term }), headers: { "CF-Connecting-IP": ip } })).json() as Promise<any>;
  const pair = (a: string, b: string, status: string) =>
    database.sqlite.prepare("INSERT INTO pairs (term_a, term_b, status, updated_at) VALUES (?, ?, ?, 0)").run(a, b, status);
  return { ...database, calls, call, expand, pair, advance: (ms: number) => { now += ms; } };
}

test("a new name asks the model once, then uses the stored answer", async () => {
  const s = setup();
  const first = await s.expand("Partha");
  assert.equal(first.source, "llm");
  assert.deepEqual(first.synonyms, ["arjuna", "dhananjaya", "savyasachin", "kaunteya"]); // "zorblax" is not in the epic
  const second = await s.expand("partha");
  assert.equal(second.source, "cache");
  assert.deepEqual(s.calls, ["partha"]);
  assert.equal(s.spent(), costNano({ input_tokens: 150, output_tokens: 30 }));
  s.advance(31 * 86_400_000);
  assert.equal((await s.expand("partha")).source, "llm");
});

test("confirmed pairs answer both ways without the model; blocked pairs never appear", async () => {
  const s = setup();
  s.pair("arjuna", "partha", "confirmed");
  assert.deepEqual((await s.expand("partha")).synonyms, ["arjuna"]);
  assert.deepEqual((await s.expand("arjuna")).synonyms, ["partha"]);
  assert.deepEqual(s.calls, []);
  s.pair("bhishma", "gangeya", "blocked");
  assert.deepEqual((await s.expand("bhishma")).synonyms, []);
});

test("words outside the epic and bad requests never reach the model", async () => {
  const s = setup();
  assert.deepEqual((await s.expand("xylophone")).synonyms, []);
  for (const body of ["{", "[]", '{"term":"two words"}', '{"term":"' + "a".repeat(3000) + '"}']) {
    assert.equal((await s.call("/expand", { method: "POST", body })).status, 400);
  }
  assert.deepEqual(s.calls, []);
});

test("the $2 cap stops calls", async () => {
  const s = setup();
  s.sqlite.exec(`UPDATE budget SET spent_nano = ${CEILING_NANO - RESERVE_NANO + 1}`);
  const result = await s.expand("partha");
  assert.equal(result.limited, "budget");
  assert.deepEqual(s.calls, []);
});

test("daily and per-address caps stop calls", async () => {
  const s = setup();
  s.sqlite.prepare("INSERT INTO counters VALUES (?, ?, ?)").run(`llm:${Math.floor(Date.UTC(2026, 11, 4) / 86_400_000)}`, CALLS_PER_DAY, 9e15);
  assert.equal((await s.expand("partha")).limited, "day");
  const t = setup();
  for (let i = 0; i < 20; i++) await t.expand("bow", "2.2.2.2");
  assert.equal((await t.expand("partha", "2.2.2.2")).limited, "ip");
  assert.equal((await t.expand("partha", "3.3.3.3")).source, "llm");
});

test("without HASH_SALT an address is still never stored as a guessable hash", async () => {
  const s = setup();
  await s.expand("bow", "4.4.4.4");
  const { key } = s.sqlite.prepare("SELECT key FROM counters WHERE key LIKE 'ip:%'").get() as { key: string };
  const unsalted = createHash("sha256").update("|4.4.4.4").digest("hex").slice(0, 32);
  assert.ok(!key.includes(unsalted));
});

test("two readers asking together cause one call", async () => {
  const s = setup();
  await Promise.all([s.expand("partha"), s.expand("partha", "9.9.9.9")]);
  assert.deepEqual(s.calls, ["partha"]);
});

test("a rejected request is refunded; an unanswered one stays counted", async () => {
  const rejected = setup({ model: async () => { throw new ModelError("401", false); } });
  assert.deepEqual((await rejected.expand("partha")).synonyms, []);
  assert.equal(rejected.spent(), 0);
  const silent = setup({ model: async () => { throw new ModelError("timeout", true); } });
  await silent.expand("partha");
  assert.equal(silent.spent(), RESERVE_NANO);
});

test("without a key nothing is called or spent", async () => {
  const s = setup({ model: null });
  assert.deepEqual((await s.expand("partha")).synonyms, []);
  assert.equal(s.spent(), 0);
});

test("the request sent to Haiku is bounded, and odd answers are harmless", async () => {
  const sent: any[] = [];
  const answers = [
    { stop_reason: "end_turn", content: [{ type: "text", text: '{"names":["Arjuna"]}' }] },
    { stop_reason: "refusal", content: [] },
    { stop_reason: "end_turn", content: [{ type: "text", text: "not json" }] },
  ];
  const fetcher = (async (_url: unknown, init: any) => {
    sent.push(JSON.parse(init.body));
    return Response.json({ id: "m", type: "message", role: "assistant", model: "claude-haiku-5-5",
      usage: { input_tokens: 100, output_tokens: 10 }, ...answers[sent.length - 1] });
  }) as typeof fetch;
  const model = haikuModel("test-key", fetcher);
  assert.deepEqual((await model("partha")).names, ["Arjuna"]);
  assert.deepEqual((await model("partha")).names, []);
  assert.deepEqual((await model("partha")).names, []);
  assert.equal(sent[0].model, "claude-haiku-5-5");
  assert.equal(sent[0].max_tokens, 300);
  assert.equal(sent[0].output_config.effort, "low");
  const failing = haikuModel("k", (async () => new Response("{}", { status: 529 })) as typeof fetch);
  await assert.rejects(failing("partha"), (e: ModelError) => e.billed === false);
});

test("confirmed pairs are listed with an ETag, and only for allowed sites", async () => {
  const s = setup();
  s.pair("arjuna", "partha", "confirmed");
  s.pair("bhishma", "gangeya", "candidate");
  const first = await s.call("/synonyms", { headers: { Origin: "https://me.github.io" } });
  assert.deepEqual(await first.json(), { pairs: [["arjuna", "partha"]] });
  assert.equal(first.headers.get("Access-Control-Allow-Origin"), "https://me.github.io");
  assert.match(first.headers.get("Cache-Control")!, /max-age=300/);
  const again = await s.call("/synonyms", { headers: { "If-None-Match": first.headers.get("ETag")! } });
  assert.equal(again.status, 304);
  assert.equal((await s.call("/synonyms", { headers: { Origin: "https://evil.example" } })).status, 403);
  assert.equal((await s.call("/nothing")).status, 404);
});
