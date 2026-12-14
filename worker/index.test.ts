import { exports } from 'cloudflare:workers';

it('GET /api/health returns ok', async () => {
  const res = await exports.default.fetch('https://kaya.test/api/health');
  expect(res.status).toBe(200);
  expect(await res.json()).toEqual({ ok: true });
});
