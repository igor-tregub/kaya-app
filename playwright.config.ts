import { defineConfig, devices } from '@playwright/test';

const iPad = devices['iPad (gen 7)'];
const iPadLandscape = devices['iPad (gen 7) landscape'];

/** Every project has a server and an empty database of its own. Run with `npm run e2e`, which builds the app first. */
const projects = [
  { name: 'ipad-portrait', port: 4410, testMatch: 'first-day.spec.ts', use: iPad },
  { name: 'ipad-landscape', port: 4411, testMatch: 'first-day.spec.ts', use: iPadLandscape },
  // Playwright can switch off the internet for a service worker only in Chromium.
  {
    name: 'offline',
    port: 4412,
    testMatch: 'offline.spec.ts',
    use: { ...devices['Desktop Chrome'], viewport: { width: 1180, height: 820 }, hasTouch: true },
  },
];

export default defineConfig({
  testDir: 'e2e',
  outputDir: 'tmp/e2e',
  reporter: 'list',
  timeout: 90_000,
  // A server has one database, and a first day can be played only once on it.
  retries: 0,
  projects: projects.map(({ name, port, testMatch, use }) => ({
    name,
    testMatch,
    use: { ...use, baseURL: `http://127.0.0.1:${port}`, trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  })),
  webServer: projects.map(({ name, port }) => ({
    name,
    command: `npx tsx scripts/e2e-server.ts ${port}`,
    url: `http://127.0.0.1:${port}/api/health`,
    gracefulShutdown: { signal: 'SIGTERM', timeout: 5000 },
    reuseExistingServer: false,
  })),
});
