// The lookup ladder: confirmed pairs, then a stored answer, then Haiku.
import { costNano, reserve, settle, take } from "./budget.ts";
import { MODEL, ModelError, type Model } from "./model.ts";
import { filterNames } from "./vocab.ts";

export const CALLS_PER_DAY = 500;
export const REQUESTS_PER_IP_HOUR = 20;
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
export const ANSWER_LIFETIME = 30 * DAY;
const LOCK_LIFETIME = 60 * 1000;

export type Source = "confirmed" | "cache" | "llm";
export type Limit = "ip" | "day" | "budget";

export interface Expansion {
  synonyms: string[];
  source: Source;
  details: { word: string; source: Source }[];
  limited?: Limit;
}

export interface Context {
  db: D1Database;
  model: Model | null;
  vocab: () => Promise<Set<string>>;
  cap: number;
  now: number;
  ipHash: string;
}

const answer = (words: string[], source: Source, limited?: Limit): Expansion => ({
  synonyms: words,
  source,
  details: words.map((word) => ({ word, source })),
  ...(limited ? { limited } : {}),
});

interface PairRow { term_a: string; term_b: string; status: string }

export async function expand(context: Context, term: string): Promise<Expansion> {
  const { db, now } = context;
  const withinIpLimit = await take(
    db, `ip:${context.ipHash}:${Math.floor(now / HOUR)}`, REQUESTS_PER_IP_HOUR, now + HOUR,
  );

  const rows = (await db
    .prepare("SELECT term_a, term_b, status FROM pairs WHERE (term_a = ?1 OR term_b = ?1) AND status != 'candidate' ORDER BY term_a, term_b")
    .bind(term)
    .all<PairRow>()).results;
  const partner = (row: PairRow) => (row.term_a === term ? row.term_b : row.term_a);
  const confirmed = rows.filter((r) => r.status === "confirmed").map(partner);
  if (confirmed.length) return answer(confirmed, "confirmed");
  const blocked = new Set(rows.filter((r) => r.status === "blocked").map(partner));
  const allowed = (words: string[]) => words.filter((w) => !blocked.has(w));

  const stored = await readAnswer(db, term);
  if (stored && now - stored.at < ANSWER_LIFETIME) return answer(allowed(stored.names), "cache");
  const fallback = (limited?: Limit) => answer(allowed(stored?.names ?? []), "cache", limited);

  if (!context.model) return fallback();
  if (!withinIpLimit) return fallback("ip");
  let vocab: Set<string>;
  try {
    vocab = await context.vocab();
  } catch {
    return fallback(); // without the vocabulary an answer could not be checked
  }
  if (!vocab.has(term)) return fallback();

  if (!(await lock(db, term, now))) return fallback();
  try {
    // Someone may have stored the answer just before we took the lock.
    const fresh = await readAnswer(db, term);
    if (fresh && now - fresh.at < ANSWER_LIFETIME) return answer(allowed(fresh.names), "cache");

    await db.prepare("DELETE FROM counters WHERE expires_at < ?1").bind(now).run();
    if (!(await take(db, `llm:${Math.floor(now / DAY)}`, CALLS_PER_DAY, now + DAY))) return fallback("day");
    if (!(await reserve(db, context.cap))) return fallback("budget");

    let result;
    try {
      result = await context.model(term);
    } catch (error) {
      // Unless we know it was not billed, the reservation stays spent.
      if (error instanceof ModelError && !error.billed) await settle(db, 0);
      return fallback();
    }
    await settle(db, costNano(result.usage));
    const names = filterNames(result.names, term, vocab);
    await db
      .prepare(
        "INSERT INTO candidates (term, synonyms_json, model, created_at) VALUES (?1, ?2, ?3, ?4) " +
        "ON CONFLICT (term) DO UPDATE SET synonyms_json = ?2, model = ?3, created_at = ?4",
      )
      .bind(term, JSON.stringify(names), MODEL, now)
      .run();
    return answer(allowed(names), "llm");
  } finally {
    await db.prepare("DELETE FROM inflight WHERE term = ?1").bind(term).run();
  }
}

export async function readAnswer(db: D1Database, term: string): Promise<{ names: string[]; at: number } | null> {
  const row = await db
    .prepare("SELECT synonyms_json, created_at FROM candidates WHERE term = ?1")
    .bind(term)
    .first<{ synonyms_json: string; created_at: number }>();
  return row ? { names: JSON.parse(row.synonyms_json) as string[], at: row.created_at } : null;
}

async function lock(db: D1Database, term: string, now: number): Promise<boolean> {
  const done = await db
    .prepare(
      "INSERT INTO inflight (term, started_at) VALUES (?1, ?2) " +
      "ON CONFLICT (term) DO UPDATE SET started_at = ?2 WHERE started_at < ?3",
    )
    .bind(term, now, now - LOCK_LIFETIME)
    .run();
  return done.meta.changes === 1;
}

export async function confirmedPairs(db: D1Database): Promise<[string, string][]> {
  const rows = await db
    .prepare("SELECT term_a, term_b FROM pairs WHERE status = 'confirmed' ORDER BY term_a, term_b")
    .all<{ term_a: string; term_b: string }>();
  return rows.results.map((r) => [r.term_a, r.term_b]);
}
