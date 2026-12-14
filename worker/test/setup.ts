import { applyD1Migrations } from 'cloudflare:test';
import { env } from 'cloudflare:workers';

await applyD1Migrations(env.DB, env.TEST_MIGRATIONS);

// This pool isolates D1 storage per test file, not per test. Restore the seeded
// state before every test: empty all app tables, then replay the INSERT
// statements of the migrations (the seed).
const stripComments = (q: string) => q.replace(/^(\s*--.*\n)+/, '').trim();
const seedStatements = env.TEST_MIGRATIONS.flatMap((m) => m.queries)
  .map(stripComments)
  .filter((q) => /^INSERT\b/i.test(q));

beforeEach(async () => {
  const { results } = await env.DB.prepare(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' AND name <> 'd1_migrations'",
  ).all<{ name: string }>();
  await env.DB.batch([
    ...results.map((t) => env.DB.prepare(`DELETE FROM "${t.name}"`)),
    ...seedStatements.map((q) => env.DB.prepare(q)),
  ]);
});
