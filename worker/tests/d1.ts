// The parts of the D1 interface the Worker uses, over node:sqlite, so the real
// SQL and migrations are what get tested.
import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { join } from "node:path";

export function testDatabase() {
  const sqlite = new DatabaseSync(":memory:");
  const folder = join(import.meta.dirname, "..", "migrations");
  for (const name of readdirSync(folder).sort()) {
    sqlite.exec(readFileSync(join(folder, name), "utf8"));
  }
  // D1 accepts numbered parameters (?1); node:sqlite is given them in order.
  const prepared = (sql: string, values: SQLInputValue[]) => {
    const ordered: SQLInputValue[] = [];
    const plain = sql.replace(/\?(\d+)/g, (_, n) => {
      ordered.push(values[Number(n) - 1]);
      return "?";
    });
    return { query: sqlite.prepare(plain), args: ordered.length ? ordered : values };
  };
  const statement = (sql: string, values: SQLInputValue[] = []) => ({
    bind: (...next: SQLInputValue[]) => statement(sql, next),
    async run() {
      const { query, args } = prepared(sql, values);
      const done = query.run(...args);
      return { meta: { changes: Number(done.changes) } };
    },
    async first() {
      const { query, args } = prepared(sql, values);
      return query.get(...args) ?? null;
    },
    async all() {
      const { query, args } = prepared(sql, values);
      return { results: query.all(...args) };
    },
  });
  const db = {
    prepare: (sql: string) => statement(sql),
    async batch(list: ReturnType<typeof statement>[]) {
      const results = [];
      sqlite.exec("BEGIN");
      try {
        for (const item of list) results.push(await item.run());
        sqlite.exec("COMMIT");
      } catch (error) {
        sqlite.exec("ROLLBACK");
        throw error;
      }
      return results;
    },
  };
  const spent = () => Number((sqlite.prepare("SELECT spent_nano FROM budget").get() as { spent_nano: number }).spent_nano);
  return { db: db as unknown as D1Database, sqlite, spent };
}
