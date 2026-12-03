import assert from "node:assert/strict";
import test from "node:test";
import { handle, type Env } from "../src/app.ts";
import { VOTES_PER_IP_HOUR, threshold } from "../src/feedback.ts";
import { fakeModel } from "../src/model.ts";
import { testDatabase } from "./d1.ts";

const VOCAB = new Set(["partha", "arjuna", "dhananjaya"]);
const client = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

function setup(needed = "2") {
  const database = testDatabase();
  const env: Env = { DB: database.db, SITE_URL: "https://s", ALLOWED_ORIGIN: "https://me.github.io", CONFIRM_THRESHOLD: needed };
  const calls: string[] = [];
  const options = {
    vocab: async () => VOCAB,
    model: async (term: string) => (calls.push(term), fakeModel(term)),
  };
  const post = async (path: string, body: unknown, ip = "1.1.1.1") => {
    const response = await handle(new Request("https://w.test" + path, {
      method: "POST", body: JSON.stringify(body), headers: { "CF-Connecting-IP": ip },
    }), env, options);
    return { status: response.status, body: await response.json() as any };
  };
  const vote = (value: number, who: number, synonyms = ["arjuna"], term = "partha", ip?: string) =>
    post("/feedback", { term, synonyms, vote: value, client: client(who) }, ip);
  return { ...database, calls, post, vote };
}

test("the threshold is a setting with a safe default", () => {
  assert.equal(threshold("1"), 1);
  for (const bad of [undefined, "", "0", "-2", "1.5", "x"]) assert.equal(threshold(bad), 3);
});

test("only offered pairs can be voted on, and bad bodies are refused", async () => {
  const s = setup();
  assert.equal((await s.vote(1, 1)).status, 404);
  assert.equal((await s.post("/feedback", { term: "partha", synonyms: ["arjuna"], vote: 5, client: client(1) })).status, 400);
  assert.equal((await s.post("/feedback", { term: "partha", synonyms: [], vote: 1, client: client(1) })).status, 400);
  assert.equal((await s.post("/feedback", { term: "partha", synonyms: ["arjuna"], vote: 1, client: "me" })).status, 400);
});

test("one vote per browser; changing it moves the pair by one", async () => {
  const s = setup("2");
  await s.post("/expand", { term: "partha" });
  await s.vote(1, 1);
  const again = await s.vote(1, 1);
  assert.deepEqual(again.body.pairs, [{ a: "arjuna", b: "partha", status: "candidate", likes: 1, dislikes: 0 }]);
  const changed = await s.vote(-1, 1);
  assert.deepEqual([changed.body.pairs[0].likes, changed.body.pairs[0].dislikes], [0, 1]);
});

test("enough likes confirm both ways with no model call", async () => {
  const s = setup("2");
  await s.post("/expand", { term: "partha" });
  await s.vote(1, 1);
  const [a, b] = await Promise.all([s.vote(1, 2), s.vote(1, 3)]);
  assert.equal(Math.max(a.body.pairs[0].likes, b.body.pairs[0].likes), 3);
  const reverse = await s.post("/expand", { term: "arjuna" });
  assert.deepEqual(reverse.body, { synonyms: ["partha"], source: "confirmed", details: [{ word: "partha", source: "confirmed" }] });
  assert.deepEqual(s.calls, ["partha"]);
});

test("enough dislikes block the pair for everyone", async () => {
  const s = setup("1");
  await s.post("/expand", { term: "partha" });
  const done = await s.vote(-1, 1, ["arjuna", "dhananjaya"]);
  assert.deepEqual(done.body.pairs.map((p: any) => p.status), ["blocked", "blocked"]);
  assert.deepEqual((await s.post("/expand", { term: "partha" })).body.synonyms, []);
});

test("votes from one address are limited and the client id is stored only hashed", async () => {
  const s = setup("3");
  await s.post("/expand", { term: "partha" });
  for (let i = 0; i < VOTES_PER_IP_HOUR; i++) assert.equal((await s.vote(1, i)).status, 200);
  assert.equal((await s.vote(1, 999)).status, 429);
  assert.equal((await s.vote(1, 999, ["arjuna"], "partha", "8.8.8.8")).status, 200);
  const stored = s.sqlite.prepare("SELECT client_hash FROM votes LIMIT 1").get() as { client_hash: string };
  assert.match(stored.client_hash, /^[0-9a-f]{64}$/);
});
