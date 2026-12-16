/**
 * The built app with an empty database of its own, for the end-to-end tests:
 *
 *   npx tsx scripts/e2e-server.ts <port>
 *
 * The local database of `npm run dev` is never touched.
 */
import { execFileSync, spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const port = process.argv[2];
if (!port) throw new Error('Which port?');
const bin = (name: string) => path.join(root, 'node_modules/.bin', name);

const state = mkdtempSync(path.join(tmpdir(), 'kaya-e2e-'));
execFileSync(bin('wrangler'), ['d1', 'migrations', 'apply', 'kaya', '--local', '--persist-to', state], {
  cwd: root,
  stdio: ['ignore', 'ignore', 'inherit'],
  env: { ...process.env, CI: '1', WRANGLER_SEND_METRICS: 'false', WRANGLER_HIDE_BANNER: 'true' },
});
// In place of the copy of the developer's own settings: there may be a PIN in it.
writeFileSync(path.join(root, 'dist/kaya/.dev.vars'), 'ACCESS_BYPASS=1\nINITIAL_FATHER_PIN=\n');

// Three of them run side by side, each with its own port and database: Vite's one-at-a-time lock is not for us.
const server = spawn(bin('vite'), ['preview', '--host', '127.0.0.1', '--port', port, '--strictPort', '--bypass-lock'], {
  cwd: root,
  stdio: 'inherit',
  env: { ...process.env, KAYA_E2E_STATE: state },
});
server.on('exit', (code) => {
  rmSync(state, { recursive: true, force: true });
  process.exit(code ?? 0);
});
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.on(signal, () => server.kill(signal));
