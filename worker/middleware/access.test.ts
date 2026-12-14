import { SignJWT, generateKeyPair, type JWTVerifyGetKey } from 'jose';
import { Hono } from 'hono';
import { accessMiddleware } from './access';
import { app as realApp } from '../index';
import type { Env } from '../env';

const TEAM = 'kaya.cloudflareaccess.test';
const AUD = 'test-aud';
const { publicKey, privateKey } = await generateKeyPair('RS256');
const other = await generateKeyPair('RS256');
const jwks: JWTVerifyGetKey = async () => publicKey;

type Claims = { aud?: string; iss?: string; exp?: string | number; alg?: string; key?: CryptoKey };
async function token({ aud = AUD, iss = `https://${TEAM}`, exp = '5m', alg = 'RS256', key = privateKey }: Claims = {}) {
  return new SignJWT({}).setProtectedHeader({ alg }).setAudience(aud).setIssuer(iss).setExpirationTime(exp).sign(key);
}

const baseEnv = { ACCESS_TEAM_DOMAIN: TEAM, ACCESS_AUD: AUD } as Partial<Env>;

function mini() {
  const app = new Hono<{ Bindings: Env }>();
  app.use('/api/*', accessMiddleware({ jwks }));
  app.get('/api/ping', (c) => c.json({ ok: true }));
  app.get('/api/signin', (c) => c.redirect('/', 302));
  return app;
}
const call = (path: string, env: Partial<Env>, jwt?: string) =>
  mini().request(path, { headers: jwt ? { 'Cf-Access-Jwt-Assertion': jwt } : {} }, env);

async function denied(res: Response) {
  expect(res.status).toBe(403);
  expect(await res.json()).toEqual({ error: 'access_denied' });
}

describe('accessMiddleware', () => {
  it('no header, no bypass -> 403', async () => denied(await call('/api/ping', baseEnv)));

  it('valid token with right aud -> 200', async () => {
    const res = await call('/api/ping', baseEnv, await token());
    expect(res.status).toBe(200);
  });

  it('wrong aud -> 403', async () => denied(await call('/api/ping', baseEnv, await token({ aud: 'nope' }))));
  it('wrong issuer -> 403', async () =>
    denied(await call('/api/ping', baseEnv, await token({ iss: 'https://evil.example' }))));
  it('expired token -> 403', async () =>
    denied(await call('/api/ping', baseEnv, await token({ exp: Math.floor(Date.now() / 1000) - 3600 }))));
  it('token signed by another key -> 403', async () =>
    denied(await call('/api/ping', baseEnv, await token({ key: other.privateKey }))));
  it('garbage token -> 403', async () => denied(await call('/api/ping', baseEnv, 'not.a.jwt')));

  it('rejects a non-RS256 algorithm', async () => {
    const hs = new TextEncoder().encode('secret-secret-secret-secret-secret!');
    const t = await new SignJWT({})
      .setProtectedHeader({ alg: 'HS256' })
      .setAudience(AUD)
      .setIssuer(`https://${TEAM}`)
      .setExpirationTime('5m')
      .sign(hs);
    await denied(await call('/api/ping', baseEnv, t));
  });

  it('key fetch failure -> 403, not 500', async () => {
    const failing = new Hono<{ Bindings: Env }>();
    failing.use('/api/*', accessMiddleware({ jwks: async () => { throw new Error('network'); } }));
    failing.get('/api/ping', (c) => c.json({ ok: true }));
    const res = await failing.request(
      '/api/ping',
      { headers: { 'Cf-Access-Jwt-Assertion': await token() } },
      baseEnv,
    );
    await denied(res);
  });

  it('no ACCESS_AUD configured -> 403 even with a valid token', async () =>
    denied(await call('/api/ping', { ACCESS_TEAM_DOMAIN: TEAM }, await token())));
  it('no ACCESS_TEAM_DOMAIN configured -> 403 even with a valid token', async () =>
    denied(await call('/api/ping', { ACCESS_AUD: AUD }, await token())));

  it('ACCESS_BYPASS=1 -> 200 without header', async () => {
    const res = await call('/api/ping', { ACCESS_BYPASS: '1' });
    expect(res.status).toBe(200);
  });

  it.each(['0', 'true', '', ' 1', '1 ', 'yes', '11'])('ACCESS_BYPASS=%j is not a bypass', async (v) =>
    denied(await call('/api/ping', { ACCESS_BYPASS: v })),
  );

  it('GET /api/signin with a valid token -> 302 to /', async () => {
    const res = await call('/api/signin', baseEnv, await token());
    expect(res.status).toBe(302);
    expect(res.headers.get('location')).toBe('/');
  });
});

describe('real app (worker/index.ts)', () => {
  const noBypass = { ...baseEnv } as Env;

  it('/api/health stays open without bypass', async () => {
    const res = await realApp.request('/api/health', {}, noBypass);
    expect(res.status).toBe(200);
  });

  it.each(['/api/signin', '/api/state', '/api/does-not-exist'])('%s without bypass -> 403', async (p) =>
    denied(await realApp.request(p, {}, noBypass)),
  );

  it('/api/signin with bypass -> 302 to /', async () => {
    const res = await realApp.request('/api/signin', {}, { ACCESS_BYPASS: '1' } as Env);
    expect(res.status).toBe(302);
    expect(res.headers.get('location')).toBe('/');
  });

  it('an unknown /api path with bypass is not blocked by access (404)', async () => {
    const res = await realApp.request('/api/does-not-exist', {}, { ACCESS_BYPASS: '1' } as Env);
    expect(res.status).toBe(404);
  });
});
