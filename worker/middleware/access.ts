import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose';
import type { MiddlewareHandler } from 'hono';
import type { Env } from '../env';

// One remote key set per team domain, kept for the life of the isolate.
const remoteKeySets = new Map<string, JWTVerifyGetKey>();

function remoteKeySet(teamDomain: string): JWTVerifyGetKey {
  let keys = remoteKeySets.get(teamDomain);
  if (!keys) {
    keys = createRemoteJWKSet(new URL(`https://${teamDomain}/cdn-cgi/access/certs`));
    remoteKeySets.set(teamDomain, keys);
  }
  return keys;
}

/**
 * Checks the Cloudflare Access JWT. Fails closed: anything other than a valid
 * token (including missing config or a key fetch error) answers 403.
 * ACCESS_BYPASS must be exactly '1' to skip the check (local dev and tests).
 */
export function accessMiddleware(opts: { jwks?: JWTVerifyGetKey } = {}): MiddlewareHandler<{ Bindings: Env }> {
  return async (c, next) => {
    if (c.env.ACCESS_BYPASS === '1') return next();

    const denied = () => c.json({ error: 'access_denied' }, 403);
    try {
      const teamDomain = c.env.ACCESS_TEAM_DOMAIN;
      const audience = c.env.ACCESS_AUD;
      const token = c.req.header('Cf-Access-Jwt-Assertion');
      if (!teamDomain || !audience || !token) return denied();

      await jwtVerify(token, opts.jwks ?? remoteKeySet(teamDomain), {
        issuer: `https://${teamDomain}`,
        audience,
        algorithms: ['RS256'],
      });
    } catch {
      return denied();
    }
    return next();
  };
}
