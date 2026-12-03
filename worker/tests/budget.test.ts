import assert from "node:assert/strict";
import test from "node:test";
import { CEILING_NANO, RESERVE_NANO, capNano, costNano, reserve, settle, take } from "../src/budget.ts";
import { testDatabase } from "./d1.ts";

test("the cap can be lowered but never raised above $2", () => {
  assert.equal(CEILING_NANO, 2e9);
  assert.equal(capNano(undefined), 2e9);
  assert.equal(capNano("2"), 2e9);
  assert.equal(capNano("50"), 2e9);
  assert.equal(capNano("0.5"), 5e8);
  for (const bad of ["", "abc", "-1", "Infinity"]) assert.equal(capNano(bad), 0);
});

test("cost follows the Haiku price list", () => {
  assert.equal(costNano({ input_tokens: 1_000_000, output_tokens: 0 }), 1e8);
  assert.equal(costNano({ input_tokens: 0, output_tokens: 1_000_000 }), 5e8);
  assert.ok(RESERVE_NANO >= costNano({ input_tokens: 2000, output_tokens: 300 }));
});

test("reservations stop at the cap even when made together", async () => {
  const { db, spent } = testDatabase();
  const cap = RESERVE_NANO * 3 + 1;
  const results = await Promise.all(Array.from({ length: 20 }, () => reserve(db, cap)));
  assert.equal(results.filter(Boolean).length, 3);
  assert.equal(spent(), RESERVE_NANO * 3);
  await settle(db, 1000);
  assert.equal(spent(), RESERVE_NANO * 2 + 1000);
});

test("asking for a higher cap changes nothing", async () => {
  const { db, sqlite } = testDatabase();
  sqlite.exec(`UPDATE budget SET spent_nano = ${CEILING_NANO - RESERVE_NANO + 1}`);
  assert.equal(await reserve(db, CEILING_NANO * 100), false);
});

test("counters stop at their limit", async () => {
  const { db } = testDatabase();
  const got = [];
  for (let i = 0; i < 4; i++) got.push(await take(db, "k", 2, 10));
  assert.deepEqual(got, [true, true, false, false]);
});
