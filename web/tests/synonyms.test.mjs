import assert from "node:assert/strict";
import test from "node:test";
import { Synonyms } from "../js/synonyms.js";
import { realEngine } from "./helpers.mjs";

const memory = () => {
  const data = new Map();
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) };
};

const server = (routes, log = []) => async (url, init) => {
  const path = url.replace("http://w", "");
  log.push(path);
  const body = routes[path]?.(init && init.body && JSON.parse(init.body));
  return body ? Response.json(body) : new Response("no", { status: 503 });
};

test("confirmed pairs work both ways, are saved, and need no further request", async () => {
  const log = [];
  const storage = memory();
  const first = new Synonyms({ api: "http://w", storage, fetcher: server({ "/synonyms": () => ({ pairs: [["arjuna", "partha"], ["bad"]] }) }, log) });
  assert.equal(await first.refresh(true), true);
  assert.deepEqual(first.partners("partha"), ["arjuna"]);
  assert.deepEqual(first.partners("arjuna"), ["partha"]);
  assert.deepEqual(first.unresolved(["partha", "karna"]), ["karna"]);
  assert.equal(await first.refresh(), false);
  assert.deepEqual(log, ["/synonyms"]);
  const reopened = new Synonyms({ api: "http://w", storage });
  assert.deepEqual(reopened.partners("arjuna"), ["partha"]);
});

test("answers are remembered, filtered and deduplicated", async () => {
  const details = [{ word: "arjuna", source: "llm" }, { word: "<b>", source: "llm" }, { word: "partha", source: "llm" }];
  const service = new Synonyms({ api: "http://w", fetcher: server({ "/expand": () => ({ details }) }) });
  await service.ask("partha");
  assert.deepEqual(service.extras(["partha"]).map((e) => [e.word, e.weight]), [["arjuna", 0.6]]);
  assert.deepEqual(service.extras(["partha"], ["arjuna"]), []);
});

test("a missing or failing service means no extra names", async () => {
  const down = new Synonyms({ api: "http://w", fetcher: async () => { throw new Error("offline"); } });
  assert.deepEqual(await down.ask("partha"), []);
  assert.equal(await down.refresh(true), false);
  const off = new Synonyms({});
  assert.deepEqual(off.unresolved(["partha"]), []);
});

test("searching Partha with Arjuna widens to sections that only say Arjuna", async () => {
  const engine = await realEngine();
  const plain = await engine.search("partha");
  const wider = await engine.search("partha", { extra: [{ word: "arjuna", weight: 0.6 }], pageSize: 2000 });
  assert.ok(wider.total > plain.total);
  assert.ok(wider.results.some((r) => r.matched.every((m) => /arjuna/i.test(m))));
  assert.deepEqual(engine.names("the son partha \"bhishma vow\""), ["partha"]);
});
