// Types the main-module exports (`exports.default.fetch` in tests) and the `env` binding.
import type * as MainModule from './index';
import type { D1Migration } from 'cloudflare:test';
import type { Env as WorkerEnv } from './env';

declare global {
  namespace Cloudflare {
    interface GlobalProps {
      mainModule: typeof MainModule;
    }
    // TEST_MIGRATIONS only exists in the test pool, so it stays out of the production Env.
    interface Env extends WorkerEnv {
      TEST_MIGRATIONS: D1Migration[];
    }
  }
}
