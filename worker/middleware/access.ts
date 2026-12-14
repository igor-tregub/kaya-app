import { createRemoteJWKSet, errors, jwtVerify, type JWTVerifyGetKey } from 'jose';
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

/** A tiny self-contained page for a full-page visit to /api/signin, so there is a way back from a refusal. */
function signinPage(status: 403 | 503): Response {
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Kaya</title><style>body{margin:0;min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:24px;padding:24px;box-sizing:border-box;font:20px/1.4 system-ui,sans-serif;text-align:center;color:#1d2b3a;background:#eaf3fb}a{display:inline-block;padding:14px 32px;border-radius:999px;background:#2d6cdf;color:#fff;text-decoration:none;font-weight:600}</style></head><body><p>Please ask Dad to check the login.</p><a href="/">Back</a></body></html>`;
  return new Response(html, { status, headers: { 'Content-Type': 'text/html; charset=UTF-8', 'Cache-Control': 'no-store' } });
}

/**
 * Checks the Cloudflare Access JWT. Fails closed: anything other than a valid
 * token (including missing config or a key fetch error) is refused: 403 for a bad
 * or missing token, 503 login_check_failed when the keys could not be fetched (the
 * client then says "Something went wrong" instead of "Ask Dad to sign in").
 * A refused /api/signin (a full-page visit) answers a small HTML page instead of JSON.
 * ACCESS_BYPASS must be exactly '1' to skip the check (local dev and tests).
 */
export function accessMiddleware(opts: { jwks?: JWTVerifyGetKey } = {}): MiddlewareHandler<{ Bindings: Env }> {
  return async (c, next) => {
    if (c.env.ACCESS_BYPASS === '1') return next();

    const refuse = (status: 403 | 503) => {
      if (c.req.path === '/api/signin') return signinPage(status);
      return status === 403 ? c.json({ error: 'access_denied' }, 403) : c.json({ error: 'login_check_failed' }, 503);
    };
    let keyFetchFailed = false;
    try {
      const teamDomain = c.env.ACCESS_TEAM_DOMAIN;
      const audience = c.env.ACCESS_AUD;
      const token = c.req.header('Cf-Access-Jwt-Assertion');
      if (!teamDomain || !audience || !token) return refuse(403);

      const keys = opts.jwks ?? remoteKeySet(teamDomain);
      await jwtVerify(
        token,
        // Tells a failed key fetch (network, timeout) from a token problem.
        async (header, input) => {
          try {
            return await keys(header, input);
          } catch (error) {
            if (!(error instanceof errors.JWKSNoMatchingKey || error instanceof errors.JWKSMultipleMatchingKeys)) {
              keyFetchFailed = true;
            }
            throw error;
          }
        },
        { issuer: `https://${teamDomain}`, audience, algorithms: ['RS256'], requiredClaims: ['exp'] },
      );
    } catch {
      return refuse(keyFetchFailed ? 503 : 403);
    }
    return next();
  };
}
