import { and, eq, isNull, ne } from 'drizzle-orm';
import { Hono } from 'hono';
import { pinSchema } from '../../shared/schemas';
import { constantTimeEqual, hashPin, verifyPin } from '../auth/pin';
import { getDb } from '../db/client';
import { families, fatherSessions } from '../db/schema';
import type { AppEnv } from '../env';
import { parseBody } from '../lib/body';
import { toBase64Url } from '../lib/encoding';
import { requireFather, sha256Base64Url, SESSION_TTL_MS } from '../middleware/father';

const MAX_ATTEMPTS = 5;
const LOCK_MS = 30_000;

export const fatherSession = new Hono<AppEnv>();

/** A usable INITIAL_FATHER_PIN is exactly 4 digits; anything else counts as not set. */
function initialPin(env: AppEnv['Bindings']): string | null {
  const parsed = pinSchema.safeParse({ pin: env.INITIAL_FATHER_PIN });
  return parsed.success ? parsed.data.pin : null;
}

async function readPin(env: AppEnv['Bindings']) {
  const [row] = await getDb(env)
    .select({ hash: families.pinHash, salt: families.pinSalt })
    .from(families)
    .where(eq(families.id, env.FAMILY_ID));
  return row ?? null;
}

/** Stores a hash only if none exists yet, so concurrent calls cannot both win. Returns the hash if this call stored it. */
async function storePinIfUnset(env: AppEnv['Bindings'], pin: string): Promise<{ hash: string; salt: string } | null> {
  const stored = await hashPin(pin);
  const rows = await getDb(env)
    .update(families)
    .set({ pinHash: stored.hash, pinSalt: stored.salt, failedPinCount: 0, lockedUntil: null })
    .where(and(eq(families.id, env.FAMILY_ID), isNull(families.pinHash)))
    .returning({ id: families.id });
  return rows.length > 0 ? stored : null;
}

fatherSession.get('/pin/status', async (c) => {
  const row = await readPin(c.env);
  return c.json({ isSet: Boolean(row?.hash) || initialPin(c.env) !== null });
});

fatherSession.post('/pin/setup', async (c) => {
  const body = await parseBody(c, pinSchema);
  if (!body.ok) return body.response;
  // A configured INITIAL_FATHER_PIN is the father's secret; setup must not override it.
  if (initialPin(c.env) !== null || !(await storePinIfUnset(c.env, body.data.pin))) {
    return c.json({ error: 'pin_already_set' }, 409);
  }
  return c.body(null, 204);
});

fatherSession.post('/session', async (c) => {
  const body = await parseBody(c, pinSchema);
  if (!body.ok) return body.response;
  const now = c.get('now')();
  const { pin } = body.data;

  const stored = await readPin(c.env);
  const initial = initialPin(c.env);
  if (!stored?.hash && initial === null) return c.json({ error: 'pin_not_set' }, 409);

  // Reserve the attempt before checking the PIN, in one statement (not expressible
  // in Drizzle), so parallel guesses cannot exceed the limit. After a lock has
  // passed, counting restarts. (In SET, column references see the old row.)
  const reserved = await c.env.DB.prepare(
    `UPDATE families SET
       failed_pin_count = CASE WHEN locked_until IS NOT NULL THEN 1 ELSE failed_pin_count + 1 END,
       locked_until = CASE WHEN (CASE WHEN locked_until IS NOT NULL THEN 1 ELSE failed_pin_count + 1 END) >= ?1 THEN ?2 ELSE NULL END
     WHERE id = ?3 AND (locked_until IS NULL OR locked_until <= ?4)
     RETURNING failed_pin_count`,
  )
    .bind(MAX_ATTEMPTS, now + LOCK_MS, c.env.FAMILY_ID, now)
    .first<{ failed_pin_count: number }>();

  if (!reserved) {
    const [lock] = await getDb(c.env).select({ lockedUntil: families.lockedUntil }).from(families).where(eq(families.id, c.env.FAMILY_ID));
    const retryAfterSec = Math.max(1, Math.ceil(((lock?.lockedUntil ?? now) - now) / 1000));
    return c.json({ error: 'locked', retryAfterSec }, 423);
  }
  const count = reserved.failed_pin_count;
  const rejectWrong = () =>
    count >= MAX_ATTEMPTS
      ? c.json({ error: 'locked', retryAfterSec: LOCK_MS / 1000 }, 423)
      : c.json({ error: 'wrong_pin', attemptsLeft: MAX_ATTEMPTS - count }, 401);

  // Verify with at most one PBKDF2 derivation per request (CPU limit).
  let verifiedHash: string;
  if (stored?.hash && stored.salt) {
    if (!(await verifyPin(pin, stored.hash, stored.salt))) return rejectWrong();
    verifiedHash = stored.hash;
  } else {
    // First login with INITIAL_FATHER_PIN: compare with the secret directly, then store its hash.
    const enc = new TextEncoder();
    if (initial === null || !constantTimeEqual(enc.encode(pin), enc.encode(initial))) return rejectWrong();
    const created = await storePinIfUnset(c.env, pin);
    if (created) {
      verifiedHash = created.hash;
    } else {
      // Rare: a parallel first login stored the hash. Verify against it (a second derivation, only in this race).
      const winner = await readPin(c.env);
      if (!winner?.hash || !winner.salt || !(await verifyPin(pin, winner.hash, winner.salt))) return rejectWrong();
      verifiedHash = winner.hash;
    }
  }

  const token = toBase64Url(crypto.getRandomValues(new Uint8Array(32)));
  const expiresAt = now + SESSION_TTL_MS;
  // Both writes only apply if the verified hash is still the stored one, so a login
  // that raced with a PIN change cannot create a session or reset the counter.
  const [, , inserted] = await c.env.DB.batch([
    c.env.DB.prepare('DELETE FROM father_sessions WHERE family_id = ? AND expires_at <= ?').bind(c.env.FAMILY_ID, now),
    c.env.DB.prepare('UPDATE families SET failed_pin_count = 0, locked_until = NULL WHERE id = ? AND pin_hash = ?').bind(
      c.env.FAMILY_ID,
      verifiedHash,
    ),
    c.env.DB.prepare(
      'INSERT INTO father_sessions (token_hash, family_id, expires_at) SELECT ?, id, ? FROM families WHERE id = ? AND pin_hash = ?',
    ).bind(await sha256Base64Url(token), expiresAt, c.env.FAMILY_ID, verifiedHash),
  ]);
  if (!inserted || inserted.meta.changes === 0) {
    return c.json({ error: 'wrong_pin', attemptsLeft: Math.max(1, MAX_ATTEMPTS - count) }, 401);
  }
  return c.json({ token, expiresAt });
});

fatherSession.delete('/session', async (c) => {
  const token = c.req.header('X-Father-Token');
  if (token) {
    await getDb(c.env)
      .delete(fatherSessions)
      .where(and(eq(fatherSessions.tokenHash, await sha256Base64Url(token)), eq(fatherSessions.familyId, c.env.FAMILY_ID)));
  }
  return c.body(null, 204);
});

fatherSession.put('/pin', requireFather, async (c) => {
  const body = await parseBody(c, pinSchema);
  if (!body.ok) return body.response;
  const { hash, salt } = await hashPin(body.data.pin);
  const db = getDb(c.env);
  await db.batch([
    db
      .update(families)
      .set({ pinHash: hash, pinSalt: salt, failedPinCount: 0, lockedUntil: null })
      .where(eq(families.id, c.env.FAMILY_ID)),
    db
      .delete(fatherSessions)
      .where(and(eq(fatherSessions.familyId, c.env.FAMILY_ID), ne(fatherSessions.tokenHash, c.get('fatherTokenHash')))),
  ]);
  return c.body(null, 204);
});
