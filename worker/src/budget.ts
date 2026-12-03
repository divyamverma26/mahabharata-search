// The Haiku spend ledger and the call counters. All checks are single SQL
// statements, so concurrent requests cannot slip past a limit together.

/** US$2 in nano-dollars. Configuration can lower the cap, never raise it. */
export const CEILING_NANO = 2_000_000_000;

// claude-haiku-5-5, prompts up to 100K tokens: $0.10 in, $0.50 out per million.
const INPUT_NANO = 100;
const OUTPUT_NANO = 500;
const CACHE_WRITE_NANO = 125;
const CACHE_READ_NANO = 10;

export const MAX_OUTPUT_TOKENS = 300;
const INPUT_TOKEN_ALLOWANCE = 2_000;

/** Worst case for one call, set aside before it is made. */
export const RESERVE_NANO = INPUT_TOKEN_ALLOWANCE * INPUT_NANO + MAX_OUTPUT_TOKENS * OUTPUT_NANO;

export interface Usage {
  input_tokens: number;
  output_tokens: number;
  cache_creation_input_tokens?: number | null;
  cache_read_input_tokens?: number | null;
}

export function costNano(usage: Usage): number {
  return usage.input_tokens * INPUT_NANO +
    usage.output_tokens * OUTPUT_NANO +
    (usage.cache_creation_input_tokens ?? 0) * CACHE_WRITE_NANO +
    (usage.cache_read_input_tokens ?? 0) * CACHE_READ_NANO;
}

/** An unreadable setting means no spending at all. */
export function capNano(budgetUsd: string | undefined): number {
  if (budgetUsd === undefined) return CEILING_NANO;
  const dollars = Number(budgetUsd);
  if (budgetUsd.trim() === "" || !Number.isFinite(dollars) || dollars < 0) return 0;
  return Math.min(CEILING_NANO, Math.floor(dollars * 1_000_000_000));
}

export async function reserve(db: D1Database, cap: number): Promise<boolean> {
  const done = await db
    .prepare("UPDATE budget SET spent_nano = spent_nano + ?1 WHERE id = 1 AND spent_nano + ?1 <= ?2")
    .bind(RESERVE_NANO, Math.min(cap, CEILING_NANO))
    .run();
  return done.meta.changes === 1;
}

/** Replace a reservation with what the call really cost (0 if not billed). */
export async function settle(db: D1Database, actualNano: number): Promise<void> {
  await db
    .prepare("UPDATE budget SET spent_nano = spent_nano - ?1 + ?2 WHERE id = 1")
    .bind(RESERVE_NANO, actualNano)
    .run();
}

/** Count one use of `key`; false once `limit` has been reached. */
export async function take(db: D1Database, key: string, limit: number, expiresAt: number): Promise<boolean> {
  const done = await db
    .prepare(
      "INSERT INTO counters (key, count, expires_at) VALUES (?1, 1, ?3) " +
      "ON CONFLICT (key) DO UPDATE SET count = count + 1 WHERE count < ?2",
    )
    .bind(key, limit, expiresAt)
    .run();
  return done.meta.changes === 1;
}
