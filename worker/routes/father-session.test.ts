import { env } from 'cloudflare:workers';
import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { setClockForTests, clockMiddleware } from '../lib/clock';
import { requireFather } from '../middleware/father';
import { api, fatherToken, json, jsonBody } from '../test/helpers';

// A father-only route that exists only in tests, wired to the real middleware and clock.
const probeApp = new Hono<AppEnv>();
probeApp.use('*', clockMiddleware);
probeApp.get('/probe', requireFather, (c) => c.json({ ok: true }));
const probe = (token?: string) =>
  probeApp.request('/probe', { headers: token ? { 'X-Father-Token': token } : {} }, env);

const postJson = (path: string, body: unknown) => api(path, jsonBody('POST', body));
const setup = (pin = '1234') => postJson('/api/father/pin/setup', { pin });
const login = (pin: string) => postJson('/api/father/session', { pin });
const status = async () => (await json<{ isSet: boolean }>(await api('/api/father/pin/status'))).isSet;

let clock = 1_000_000;
beforeEach(() => {
  clock = 1_000_000;
  setClockForTests(() => clock);
});

describe('pin status and setup', () => {
  it('is not set on a fresh database, then set after setup', async () => {
    expect(await status()).toBe(false);
    expect((await setup()).status).toBe(204);
    expect(await status()).toBe(true);
  });

  it('rejects a second setup with 409', async () => {
    await setup();
    const res = await setup('9999');
    expect(res.status).toBe(409);
    expect(await json(res)).toEqual({ error: 'pin_already_set' });
    expect((await login('1234')).status).toBe(200);
  });

  it('lets only one of two racing setups win', async () => {
    const results = await Promise.all([setup('1111'), setup('2222')]);
    expect(results.map((r) => r.status).sort()).toEqual([204, 409]);
  });

  it('rejects invalid bodies with 400 invalid_body', async () => {
    for (const body of [{ pin: '12' }, { pin: 1234 }, {}]) {
      const res = await postJson('/api/father/pin/setup', body);
      expect(res.status).toBe(400);
      expect(await json(res)).toEqual({ error: 'invalid_body' });
    }
    const notJson = await api('/api/father/pin/setup', { method: 'POST', body: 'nope' });
    expect(notJson.status).toBe(400);
  });
});

describe('INITIAL_FATHER_PIN', () => {
  const original = env.INITIAL_FATHER_PIN;
  afterEach(() => {
    env.INITIAL_FATHER_PIN = original;
  });

  it('counts as set, blocks setup, and is hashed on first login', async () => {
    env.INITIAL_FATHER_PIN = '4321';
    expect(await status()).toBe(true);
    expect((await setup('1111')).status).toBe(409);
    expect((await login('1111')).status).toBe(401);
    expect((await login('4321')).status).toBe(200);
    const row = await env.DB.prepare('SELECT pin_hash FROM families WHERE id = ?').bind(env.FAMILY_ID).first<{ pin_hash: string }>();
    expect(row?.pin_hash).toBeTruthy();
    expect(row?.pin_hash).not.toContain('4321');
  });

  it.each(['', '123', '12345', 'abcd'])('%j is treated as not set', async (value) => {
    env.INITIAL_FATHER_PIN = value;
    expect(await status()).toBe(false);
    expect((await login('1234')).status).toBe(409);
    expect((await setup()).status).toBe(204);
  });
});

describe('session', () => {
  it('answers 409 pin_not_set when no PIN exists', async () => {
    const res = await login('1234');
    expect(res.status).toBe(409);
    expect(await json(res)).toEqual({ error: 'pin_not_set' });
  });

  it('returns a token that opens father-only routes; without it 401 father_required', async () => {
    await setup();
    const res = await login('1234');
    expect(res.status).toBe(200);
    const { token, expiresAt } = await json<{ token: string; expiresAt: number }>(res);
    expect(expiresAt).toBe(clock + 5 * 60_000);
    expect((await probe(token)).status).toBe(200);
    const denied = await probe();
    expect(denied.status).toBe(401);
    expect(await json(denied)).toEqual({ error: 'father_required' });
    expect((await probe('garbage')).status).toBe(401);
  });

  it('stores only a hash of the token', async () => {
    const token = await fatherToken();
    const rows = await env.DB.prepare('SELECT token_hash FROM father_sessions').all<{ token_hash: string }>();
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token)));
    const expected = btoa(String.fromCharCode(...digest)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
    expect(rows.results.map((r) => r.token_hash)).toEqual([expected]);
  });

  it('expires after 5 min idle and slides on use', async () => {
    const token = await fatherToken();
    clock += 4 * 60_000;
    expect((await probe(token)).status).toBe(200);
    clock += 4 * 60_000; // 8 min after login, 4 after the last use
    expect((await probe(token)).status).toBe(200);
    clock += 5 * 60_000 + 1000;
    expect((await probe(token)).status).toBe(401);
  });

  it('DELETE ends only the callers session', async () => {
    const a = await fatherToken();
    const b = await fatherToken();
    expect((await api('/api/father/session', { method: 'DELETE', father: a })).status).toBe(204);
    expect((await probe(a)).status).toBe(401);
    expect((await probe(b)).status).toBe(200);
  });

  it('removes expired sessions when a new one is created', async () => {
    await fatherToken();
    clock += 6 * 60_000;
    await fatherToken();
    const rows = await env.DB.prepare('SELECT count(*) AS n FROM father_sessions').first<{ n: number }>();
    expect(rows?.n).toBe(1);
  });
});

describe('lockout', () => {
  beforeEach(async () => {
    await setup();
  });

  it('counts down 4,3,2,1 then locks for 30 s', async () => {
    for (const left of [4, 3, 2, 1]) {
      const res = await login('0000');
      expect(res.status).toBe(401);
      expect(await json(res)).toEqual({ error: 'wrong_pin', attemptsLeft: left });
    }
    const fifth = await login('0000');
    expect(fifth.status).toBe(423);
    expect(await json(fifth)).toEqual({ error: 'locked', retryAfterSec: 30 });
  });

  it('refuses the right PIN while locked, then accepts it after 31 s', async () => {
    for (let i = 0; i < 5; i++) await login('0000');
    clock += 10_000;
    const locked = await login('1234');
    expect(locked.status).toBe(423);
    expect(await json(locked)).toEqual({ error: 'locked', retryAfterSec: 20 });
    clock += 21_000;
    expect((await login('1234')).status).toBe(200);
  });

  it('starts counting from zero after the lock has passed', async () => {
    for (let i = 0; i < 5; i++) await login('0000');
    clock += 31_000;
    const res = await login('0000');
    expect(res.status).toBe(401);
    expect(await json(res)).toEqual({ error: 'wrong_pin', attemptsLeft: 4 });
  });

  it('resets the counter on success', async () => {
    await login('0000');
    await login('0000');
    expect((await login('1234')).status).toBe(200);
    const res = await login('0000');
    expect(await json(res)).toEqual({ error: 'wrong_pin', attemptsLeft: 4 });
  });

  it('lets at most 5 of many parallel guesses reach the PIN check', async () => {
    const results = await Promise.all(Array.from({ length: 12 }, () => login('0000')));
    const statuses = results.map((r) => r.status);
    expect(statuses.filter((s) => s === 401)).toHaveLength(4);
    expect(statuses.filter((s) => s === 423)).toHaveLength(8);
    // The right PIN cannot sneak in once the budget is spent.
    expect((await login('1234')).status).toBe(423);
  });
});

describe('CPU budget', () => {
  const derivations = () => vi.spyOn(crypto.subtle, 'deriveBits');
  afterEach(() => vi.restoreAllMocks());

  it('derives once per login with a stored PIN, wrong or right', async () => {
    await setup();
    const spy = derivations();
    await login('0000');
    await login('1234');
    expect(spy).toHaveBeenCalledTimes(2);
  });

  it('derives only once on the first INITIAL_FATHER_PIN login, and never on a wrong guess', async () => {
    env.INITIAL_FATHER_PIN = '4321';
    try {
      const spy = derivations();
      expect((await login('1111')).status).toBe(401);
      expect(spy).toHaveBeenCalledTimes(0);
      expect((await login('4321')).status).toBe(200);
      expect(spy).toHaveBeenCalledTimes(1);
    } finally {
      env.INITIAL_FATHER_PIN = '';
    }
  });
});

describe('login racing a PIN change', () => {
  afterEach(() => vi.restoreAllMocks());

  it('does not create a session or reset the counter when the PIN changed during verification', async () => {
    const mine = await fatherToken();
    await login('0000'); // counter = 1
    const original = crypto.subtle.deriveBits.bind(crypto.subtle);
    let changed = false;
    vi.spyOn(crypto.subtle, 'deriveBits').mockImplementation(async (...args: Parameters<SubtleCrypto['deriveBits']>) => {
      const bits = await original(...args);
      if (!changed) {
        changed = true; // Dad changes the PIN while this login is verifying the old one.
        await env.DB.prepare("UPDATE families SET pin_hash = 'other', pin_salt = 'other'").run();
      }
      return bits;
    });
    const res = await login('1234');
    expect(res.status).toBe(401);
    const body = await json<{ error: string; attemptsLeft: number }>(res);
    expect(body.error).toBe('wrong_pin');
    expect(body.attemptsLeft).toBeGreaterThanOrEqual(1);
    const sessions = await env.DB.prepare('SELECT count(*) AS n FROM father_sessions').first<{ n: number }>();
    expect(sessions?.n).toBe(1); // only the one from before
    const family = await env.DB.prepare('SELECT failed_pin_count AS n FROM families').first<{ n: number }>();
    expect(family?.n).toBe(2); // not reset
    expect(mine).toBeTruthy();
  });
});

describe('change PIN', () => {
  it('needs a father session', async () => {
    await setup();
    const res = await api('/api/father/pin', jsonBody('PUT', { pin: '5555' }));
    expect(res.status).toBe(401);
  });

  it('switches to the new PIN and ends other sessions but keeps the callers', async () => {
    const mine = await fatherToken();
    const other = await fatherToken();
    const res = await api('/api/father/pin', { ...jsonBody('PUT', { pin: '5555' }), father: mine });
    expect(res.status).toBe(204);
    expect((await login('1234')).status).toBe(401);
    expect((await login('5555')).status).toBe(200);
    expect((await probe(mine)).status).toBe(200);
    expect((await probe(other)).status).toBe(401);
  });

  it('rejects an invalid new PIN', async () => {
    const token = await fatherToken();
    const res = await api('/api/father/pin', { ...jsonBody('PUT', { pin: 'abcd' }), father: token });
    expect(res.status).toBe(400);
    expect(await json(res)).toEqual({ error: 'invalid_body' });
  });
});
