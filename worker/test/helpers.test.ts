import { api, json } from './helpers';

it('api() calls the worker with a path and json() parses the body', async () => {
  const res = await api('/api/health');
  expect(res.status).toBe(200);
  expect(await json<{ ok: boolean }>(res)).toEqual({ ok: true });
});
