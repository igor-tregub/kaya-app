import type { MiddlewareHandler } from 'hono';
import type { AppEnv } from '../env';

let override: (() => number) | null = null;

/**
 * Test-only: replaces the clock for the whole isolate (pass null to restore).
 * Nothing in the request path calls this, so a request cannot move the clock.
 */
export function setClockForTests(fn: (() => number) | null): void {
  override = fn;
}

/** Puts the clock on the context as c.get('now'). Register before all routes. */
export const clockMiddleware: MiddlewareHandler<AppEnv> = async (c, next) => {
  c.set('now', () => (override ? override() : Date.now()));
  await next();
};
