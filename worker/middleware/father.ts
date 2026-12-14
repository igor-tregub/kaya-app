import type { MiddlewareHandler } from 'hono';
import type { AppEnv } from '../env';

export const SESSION_TTL_MS = 5 * 60_000;

export async function sha256Base64Url(text: string): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
  return btoa(String.fromCharCode(...digest)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}

/** Needs a live father session (X-Father-Token); each use slides its expiry by 5 minutes. */
export const requireFather: MiddlewareHandler<AppEnv> = async (c, next) => {
  const token = c.req.header('X-Father-Token');
  if (token) {
    const tokenHash = await sha256Base64Url(token);
    const now = c.get('now')();
    // One statement: only a live session of this family is extended.
    const row = await c.env.DB.prepare(
      'UPDATE father_sessions SET expires_at = ? WHERE token_hash = ? AND family_id = ? AND expires_at > ? RETURNING token_hash',
    )
      .bind(now + SESSION_TTL_MS, tokenHash, c.env.FAMILY_ID, now)
      .first();
    if (row) {
      c.set('fatherTokenHash', tokenHash);
      return next();
    }
  }
  return c.json({ error: 'father_required' }, 401);
};
