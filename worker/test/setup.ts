import { setClockForTests } from '../lib/clock';
import { applyD1Migrations } from 'cloudflare:test';
import { env } from 'cloudflare:workers';
import { restoreDatabase, snapshotDatabase } from './reset';

await applyD1Migrations(env.DB, env.TEST_MIGRATIONS);

// This pool isolates D1 storage per test file, not per test. Snapshot the
// migrated (seeded) database once and restore it before every test.
const snapshot = await snapshotDatabase();

beforeEach(() => restoreDatabase(snapshot));

afterEach(() => setClockForTests(null));
