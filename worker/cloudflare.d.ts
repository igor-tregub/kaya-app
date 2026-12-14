// Types the main-module exports (`exports.default.fetch` in tests) and the `env` binding.
import type * as MainModule from './index';
import type { Env as WorkerEnv } from './env';

declare global {
  namespace Cloudflare {
    interface GlobalProps {
      mainModule: typeof MainModule;
    }
    interface Env extends WorkerEnv {}
  }
}
