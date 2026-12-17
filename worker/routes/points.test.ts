import { env } from 'cloudflare:workers';
import type { AppState } from '../../shared/types';
import { api, ENGLISH, fatherToken, json, jsonBody, postActivity, TODAY, useTestDay } from '../test/helpers';

useTestDay();

const state = async () => json<AppState>(await api(`/api/state?today=${TODAY}`));
const put = (token: string, body: unknown) => api('/api/father/points', { ...jsonBody('PUT', body), father: token });

it('needs the PIN', async () => {
  expect((await api('/api/father/points', jsonBody('PUT', { from: 0, to: 20 }))).status).toBe(401);
  expect((await state()).balance).toBe(0);
});

it('sets the total up and down; activities stay and later ones count on top', async () => {
  const token = await fatherToken();
  await postActivity({ activityTypeId: ENGLISH });
  const before = await state();
  const res = await put(token, { from: 2, to: 20 });
  expect(res.status).toBe(200);
  expect(await json(res)).toEqual({ balance: 20 });
  expect(await state()).toEqual({ ...before, balance: 20 });
  await postActivity({ activityTypeId: ENGLISH });
  expect((await state()).balance).toBe(22);
  expect(await json(await put(token, { from: 22, to: 0 }))).toEqual({ balance: 0 });
  expect((await state()).balance).toBe(0);
});

it('works from below zero', async () => {
  await env.DB.prepare('UPDATE children SET spent_points = 6').run();
  expect(await json(await put(await fatherToken(), { from: -6, to: 0 }))).toEqual({ balance: 0 });
});

it('a goal can be paid with points Dad has given', async () => {
  const token = await fatherToken();
  await api('/api/father/goal', { ...jsonBody('PUT', { name: 'Lego', cost: 30 }), father: token });
  await put(token, { from: 0, to: 31 });
  const res = await api('/api/father/goal/redeem', { ...jsonBody('POST', { name: 'Lego', cost: 30 }), father: token });
  expect(await json(res)).toEqual({ balance: 1 });
});

it('changes nothing when Kaya has other points by now; the same request twice is fine', async () => {
  const token = await fatherToken();
  await postActivity({ activityTypeId: ENGLISH });
  const res = await put(token, { from: 0, to: 20 });
  expect(res.status).toBe(409);
  expect(await json(res)).toEqual({ error: 'points_changed' });
  expect((await state()).balance).toBe(2);
  for (let i = 0; i < 2; i++) expect((await put(token, { from: 2, to: 20 })).status).toBe(200);
  expect((await state()).balance).toBe(20);
});

it('takes whole numbers from 0 to 10000 only', async () => {
  const token = await fatherToken();
  for (const to of [-1, 10001, 1.5, '5', null]) expect((await put(token, { from: 0, to })).status).toBe(400);
  expect((await put(token, { to: 5 })).status).toBe(400);
  expect((await put(token, { from: 0, to: 10000 })).status).toBe(200);
});
