import { and, eq, gt } from 'drizzle-orm';
import type { MiddlewareHandler } from 'hono';
import { getDb } from '../db/client';
import { fatherSessions } from '../db/schema';
import type { AppEnv } from '../env';
import { toBase64Url } from '../lib/encoding';

export const SESSION_TTL_MS = 5 * 60_000;

export async function sha256Base64Url(text: string): Promise<string> {
  return toBase64Url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))));
}

/** Needs a live father session (X-Father-Token); each use slides its expiry by 5 minutes. */
export const requireFather: MiddlewareHandler<AppEnv> = async (c, next) => {
  const token = c.req.header('X-Father-Token');
  if (token) {
    const tokenHash = await sha256Base64Url(token);
    const now = c.get('now')();
    // One statement: only a live session of this family is extended.
    const [row] = await getDb(c.env)
      .update(fatherSessions)
      .set({ expiresAt: now + SESSION_TTL_MS })
      .where(
        and(
          eq(fatherSessions.tokenHash, tokenHash),
          eq(fatherSessions.familyId, c.env.FAMILY_ID),
          gt(fatherSessions.expiresAt, now),
        ),
      )
      .returning({ tokenHash: fatherSessions.tokenHash });
    if (row) {
      c.set('fatherTokenHash', tokenHash);
      return next();
    }
  }
  return c.json({ error: 'father_required' }, 401);
};
