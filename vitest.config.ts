import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-plugin';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

const migrations = await readD1Migrations('migrations');

export default defineConfig({
  test: {
    projects: [
      {
        plugins: [
          cloudflareTest({
            wrangler: { configPath: './wrangler.jsonc' },
            miniflare: { bindings: { ACCESS_BYPASS: '1', INITIAL_FATHER_PIN: '', TEST_MIGRATIONS: migrations } },
          }),
        ],
        test: {
          name: 'worker',
          globals: true,
          include: ['worker/**/*.test.ts', 'shared/**/*.test.ts'],
          setupFiles: ['./worker/test/setup.ts'],
        },
      },
      {
        plugins: [react()],
        test: {
          name: 'web',
          globals: true,
          environment: 'jsdom',
          // Dates also where the clocks change: the worker project runs in UTC.
          include: ['src/**/*.test.{ts,tsx}', 'shared/dates.test.ts'],
          env: { TZ: 'Europe/Madrid' },
          setupFiles: ['./src/test-setup.ts'],
        },
      },
    ],
  },
});
