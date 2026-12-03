// Votes on suggested pairs, and when a pair is confirmed or blocked.
import { take } from "./budget.ts";
import { readAnswer } from "./synonyms.ts";
import { MAX_NAMES, WORD, fold } from "./vocab.ts";

export const VOTES_PER_IP_HOUR = 30;
export const DEFAULT_THRESHOLD = 3;
const MAX_SYNONYMS = MAX_NAMES * 2;
const CLIENT = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const HOUR = 60 * 60 * 1000;

export interface Vote {
  term: string;
  synonyms: string[];
  vote: 1 | -1;
  client: string;
}

export interface PairState {
  a: string;
  b: string;
  status: "candidate" | "confirmed" | "blocked";
  likes: number;
  dislikes: number;
}

export function threshold(setting: string | undefined): number {
  const value = Number(setting);
  return Number.isInteger(value) && value >= 1 ? value : DEFAULT_THRESHOLD;
}

export function parseVote(body: Record<string, unknown> | null): Vote | null {
  if (!body || typeof body.term !== "string" || !Array.isArray(body.synonyms)) return null;
  if (body.vote !== 1 && body.vote !== -1) return null;
  if (typeof body.client !== "string" || !CLIENT.test(body.client)) return null;
  const term = fold(body.term);
  if (!WORD.test(term) || body.synonyms.length > MAX_SYNONYMS) return null;
  const synonyms = [...new Set(body.synonyms.map((s) => (typeof s === "string" ? fold(s) : "")))];
  if (!synonyms.length || synonyms.some((s) => !WORD.test(s) || s === term)) return null;
  return { term, synonyms, vote: body.vote, client: body.client.toLowerCase() };
}

/** Only pairs the engine itself has offered can be voted on. */
async function offered(db: D1Database, term: string, other: string, a: string, b: string): Promise<boolean> {
  if ((await readAnswer(db, term))?.names.includes(other)) return true;
  if ((await readAnswer(db, other))?.names.includes(term)) return true;
  return (await db.prepare("SELECT 1 AS found FROM pairs WHERE term_a = ?1 AND term_b = ?2").bind(a, b).first()) !== null;
}

export async function withinVoteLimit(db: D1Database, ipHash: string, now: number): Promise<boolean> {
  return take(db, `vote:${ipHash}:${Math.floor(now / HOUR)}`, VOTES_PER_IP_HOUR, now + HOUR);
}

export async function record(
  db: D1Database, vote: Vote, clientHash: string, needed: number, now: number,
): Promise<PairState[]> {
  const states: PairState[] = [];
  for (const other of vote.synonyms) {
    // One row per pair, names in order, so a confirmation works both ways.
    const [a, b] = [vote.term, other].sort();
    if (!(await offered(db, vote.term, other, a, b))) continue;
    const mine = "FROM votes WHERE term_a = ?1 AND term_b = ?2";
    // A batch is one transaction: the totals always include every vote.
    await db.batch([
      db.prepare("INSERT INTO pairs (term_a, term_b, updated_at) VALUES (?1, ?2, ?3) ON CONFLICT (term_a, term_b) DO NOTHING")
        .bind(a, b, now),
      db.prepare(
        "INSERT INTO votes (term_a, term_b, client_hash, vote, created_at) VALUES (?1, ?2, ?3, ?4, ?5) " +
        "ON CONFLICT (term_a, term_b, client_hash) DO UPDATE SET vote = ?4, created_at = ?5",
      ).bind(a, b, clientHash, vote.vote, now),
      db.prepare(
        `UPDATE pairs SET likes = (SELECT COUNT(*) ${mine} AND vote = 1), ` +
        `dislikes = (SELECT COUNT(*) ${mine} AND vote = -1), ` +
        `status = CASE WHEN (SELECT SUM(vote) ${mine}) >= ?3 THEN 'confirmed' ` +
        `WHEN (SELECT SUM(vote) ${mine}) <= -?3 THEN 'blocked' ELSE 'candidate' END, ` +
        "updated_at = ?4 WHERE term_a = ?1 AND term_b = ?2",
      ).bind(a, b, needed, now),
    ]);
    const row = await db
      .prepare("SELECT status, likes, dislikes FROM pairs WHERE term_a = ?1 AND term_b = ?2")
      .bind(a, b)
      .first<Omit<PairState, "a" | "b">>();
    if (row) states.push({ a, b, ...row });
  }
  return states;
}
