import { env } from 'cloudflare:workers';

type Row = Record<string, unknown>;
type Snapshot = { table: string; rows: Row[] }[];

/** Reads every app table (everything except sqlite/cloudflare/migration bookkeeping). */
export async function snapshotDatabase(): Promise<Snapshot> {
  const { results } = await env.DB.prepare(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' AND name <> 'd1_migrations'",
  ).all<{ name: string }>();
  const snapshot: Snapshot = [];
  for (const { name } of results) {
    const { results: rows } = await env.DB.prepare(`SELECT * FROM "${name}"`).all<Row>();
    snapshot.push({ table: name, rows });
  }
  return snapshot;
}

/** Empties every snapshotted table and re-inserts its rows, in one atomic batch. */
export async function restoreDatabase(snapshot: Snapshot): Promise<void> {
  const statements = snapshot.map(({ table }) => env.DB.prepare(`DELETE FROM "${table}"`));
  for (const { table, rows } of snapshot) {
    for (const row of rows) {
      const cols = Object.keys(row);
      statements.push(
        env.DB.prepare(
          `INSERT INTO "${table}" (${cols.map((c) => `"${c}"`).join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`,
        ).bind(...Object.values(row)),
      );
    }
  }
  await env.DB.batch(statements);
}
