import { Hono } from 'hono';
import { pinSchema } from '../../shared/schemas';
import { hashPin, verifyPin } from '../auth/pin';
import type { AppEnv } from '../env';
import { parseBody } from '../lib/body';
import { requireFather, sha256Base64Url, SESSION_TTL_MS } from '../middleware/father';

const MAX_ATTEMPTS = 5;
const LOCK_MS = 30_000;

export const fatherSession = new Hono<AppEnv>();

/** A usable INITIAL_FATHER_PIN is exactly 4 digits; anything else counts as not set. */
function initialPin(env: AppEnv['Bindings']): string | null {
  const pin = env.INITIAL_FATHER_PIN;
  return pin !== undefined && /^\d{4}$/.test(pin) ? pin : null;
}

interface PinRow {
  pin_hash: string | null;
  pin_salt: string | null;
}

async function readPin(env: AppEnv['Bindings']): Promise<PinRow | null> {
  return env.DB.prepare('SELECT pin_hash, pin_salt FROM families WHERE id = ?').bind(env.FAMILY_ID).first<PinRow>();
}

/** Stores a hash only if none exists yet, so concurrent calls cannot both win. True if this call stored it. */
async function storePinIfUnset(env: AppEnv['Bindings'], pin: string): Promise<boolean> {
  const { hash, salt } = await hashPin(pin);
  const row = await env.DB.prepare(
    'UPDATE families SET pin_hash = ?, pin_salt = ?, failed_pin_count = 0, locked_until = NULL WHERE id = ? AND pin_hash IS NULL RETURNING id',
  )
    .bind(hash, salt, env.FAMILY_ID)
    .first();
  return row !== null;
}

fatherSession.get('/pin/status', async (c) => {
  const row = await readPin(c.env);
  return c.json({ isSet: Boolean(row?.pin_hash) || initialPin(c.env) !== null });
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

  let stored = await readPin(c.env);
  if (!stored?.pin_hash) {
    const initial = initialPin(c.env);
    if (initial === null) return c.json({ error: 'pin_not_set' }, 409);
    await storePinIfUnset(c.env, initial);
    stored = await readPin(c.env);
  }
  if (!stored?.pin_hash || !stored.pin_salt) return c.json({ error: 'pin_not_set' }, 409);

  // Reserve the attempt before checking the PIN, in one statement, so parallel
  // guesses cannot exceed the limit. After a lock has passed, counting restarts.
  // (In SET, column references see the old row.)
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
    const lock = await c.env.DB.prepare('SELECT locked_until FROM families WHERE id = ?')
      .bind(c.env.FAMILY_ID)
      .first<{ locked_until: number | null }>();
    const retryAfterSec = Math.max(1, Math.ceil(((lock?.locked_until ?? now) - now) / 1000));
    return c.json({ error: 'locked', retryAfterSec }, 423);
  }

  if (!(await verifyPin(body.data.pin, stored.pin_hash, stored.pin_salt))) {
    const count = reserved.failed_pin_count;
    if (count >= MAX_ATTEMPTS) return c.json({ error: 'locked', retryAfterSec: LOCK_MS / 1000 }, 423);
    return c.json({ error: 'wrong_pin', attemptsLeft: MAX_ATTEMPTS - count }, 401);
  }

  const tokenBytes = crypto.getRandomValues(new Uint8Array(32));
  const token = btoa(String.fromCharCode(...tokenBytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
  const expiresAt = now + SESSION_TTL_MS;
  await c.env.DB.batch([
    c.env.DB.prepare('UPDATE families SET failed_pin_count = 0, locked_until = NULL WHERE id = ?').bind(c.env.FAMILY_ID),
    c.env.DB.prepare('DELETE FROM father_sessions WHERE family_id = ? AND expires_at <= ?').bind(c.env.FAMILY_ID, now),
    c.env.DB.prepare('INSERT INTO father_sessions (token_hash, family_id, expires_at) VALUES (?, ?, ?)').bind(
      await sha256Base64Url(token),
      c.env.FAMILY_ID,
      expiresAt,
    ),
  ]);
  return c.json({ token, expiresAt });
});

fatherSession.delete('/session', async (c) => {
  const token = c.req.header('X-Father-Token');
  if (token) {
    await c.env.DB.prepare('DELETE FROM father_sessions WHERE token_hash = ? AND family_id = ?')
      .bind(await sha256Base64Url(token), c.env.FAMILY_ID)
      .run();
  }
  return c.body(null, 204);
});

fatherSession.put('/pin', requireFather, async (c) => {
  const body = await parseBody(c, pinSchema);
  if (!body.ok) return body.response;
  const { hash, salt } = await hashPin(body.data.pin);
  await c.env.DB.batch([
    c.env.DB.prepare(
      'UPDATE families SET pin_hash = ?, pin_salt = ?, failed_pin_count = 0, locked_until = NULL WHERE id = ?',
    ).bind(hash, salt, c.env.FAMILY_ID),
    c.env.DB.prepare('DELETE FROM father_sessions WHERE family_id = ? AND token_hash <> ?').bind(
      c.env.FAMILY_ID,
      c.get('fatherTokenHash'),
    ),
  ]);
  return c.body(null, 204);
});
