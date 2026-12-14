import { env } from 'cloudflare:workers';
import type { AppState, GoalDto } from '../../shared/types';
import { api, ENGLISH, fatherToken, json, jsonBody, postActivity, TODAY, useTestDay } from '../test/helpers';

useTestDay();

const state = async () => json<AppState>(await api(`/api/state?today=${TODAY}`));
const putGoal = (token: string, body: unknown) => api('/api/father/goal', { ...jsonBody('PUT', body), father: token });
const redeem = (token: string, goal: unknown = { name: 'Lego', cost: 30 }) =>
  api('/api/father/goal/redeem', { ...jsonBody('POST', goal), father: token });
const earn = async (points: number) => {
  await env.DB.prepare(
    `INSERT INTO activities (id, family_id, child_id, client_id, activity_type_id, date, points, details_json, created_at, updated_at)
     VALUES ('earned', 'family-1', 'child-1', 'earned', 'at-english', ?, ?, '{"kind":"flat","points":2}', 1, 1)`,
  )
    .bind(TODAY, points)
    .run();
};

describe('goal routes: access', () => {
  it('require a father token', async () => {
    expect((await api('/api/father/goal', jsonBody('PUT', { name: 'Lego', cost: 30 }))).status).toBe(401);
    expect((await api('/api/father/goal/redeem', jsonBody('POST', { name: 'Lego', cost: 30 }))).status).toBe(401);
  });
});

describe('PUT /api/father/goal', () => {
  it('sets the goal, then replaces it so only one exists', async () => {
    const token = await fatherToken();
    const first = await putGoal(token, { name: 'Lego', cost: 30 });
    expect(first.status).toBe(200);
    expect(await json<GoalDto>(first)).toEqual({ name: 'Lego', cost: 30 });
    expect((await state()).goal).toEqual({ name: 'Lego', cost: 30 });
    expect(await json<GoalDto>(await putGoal(token, { name: ' Bike ', cost: 50 }))).toEqual({ name: 'Bike', cost: 50 });
    expect((await state()).goal).toEqual({ name: 'Bike', cost: 50 });
    const count = await env.DB.prepare('SELECT count(*) AS n FROM goals').first<{ n: number }>();
    expect(count?.n).toBe(1);
  });

  it('rejects an invalid body with 400', async () => {
    const token = await fatherToken();
    for (const body of [{ name: '', cost: 30 }, { name: 'Lego', cost: 0 }, { name: 'Lego' }, { name: 'Lego', cost: 1.5 }]) {
      expect((await putGoal(token, body)).status).toBe(400);
    }
  });
});

describe('POST /api/father/goal/redeem', () => {
  it('answers 409 goal_not_ready without a goal', async () => {
    const res = await redeem(await fatherToken());
    expect(res.status).toBe(409);
    expect(await json(res)).toEqual({ error: 'goal_not_ready' });
  });

  it('answers 409 when the balance is below the cost, changing nothing', async () => {
    const token = await fatherToken();
    await putGoal(token, { name: 'Lego', cost: 30 });
    await earn(29);
    const res = await redeem(token);
    expect(res.status).toBe(409);
    expect(await json(res)).toEqual({ error: 'goal_not_ready' });
    const s = await state();
    expect(s.balance).toBe(29);
    expect(s.goal).toEqual({ name: 'Lego', cost: 30 });
  });

  it('subtracts the cost and removes the goal', async () => {
    const token = await fatherToken();
    await putGoal(token, { name: 'Lego', cost: 30 });
    await earn(35);
    const res = await redeem(token);
    expect(res.status).toBe(200);
    expect(await json(res)).toEqual({ balance: 5 });
    const s = await state();
    expect(s.goal).toBeNull();
    expect(s.balance).toBe(5);
  });

  it('redeems exactly at the cost', async () => {
    const token = await fatherToken();
    await putGoal(token, { name: 'Lego', cost: 30 });
    await earn(30);
    expect(await json(await redeem(token))).toEqual({ balance: 0 });
  });

  it('subtracts the cost only once when two redeems race', async () => {
    const token = await fatherToken();
    await putGoal(token, { name: 'Lego', cost: 30 });
    await earn(70);
    const results = await Promise.all([redeem(token), redeem(token), redeem(token)]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409, 409]);
    const spent = await env.DB.prepare('SELECT spent_points AS n FROM children').first<{ n: number }>();
    expect(spent?.n).toBe(30);
    expect((await state()).balance).toBe(40);
  });

  it('answers 400 for a body that is not a goal', async () => {
    const token = await fatherToken();
    for (const body of [{}, { name: 'Lego' }, { name: '', cost: 30 }]) expect((await redeem(token, body)).status).toBe(400);
  });

  it('answers 409 goal_changed and spends nothing when another goal is active, even an affordable one', async () => {
    const token = await fatherToken();
    await earn(100);
    await putGoal(token, { name: 'Bike', cost: 50 });
    for (const shown of [{ name: 'Lego', cost: 30 }, { name: 'Bike', cost: 30 }, { name: 'Lego', cost: 50 }]) {
      const res = await redeem(token, shown);
      expect(res.status).toBe(409);
      expect(await json(res)).toEqual({ error: 'goal_changed' });
    }
    const s = await state();
    expect(s.balance).toBe(100);
    expect(s.goal).toEqual({ name: 'Bike', cost: 50 });
  });

  it('a retry after a success whose answer was lost spends nothing again, and not a goal set meanwhile', async () => {
    const token = await fatherToken();
    await earn(100);
    await putGoal(token, { name: 'Lego', cost: 30 });
    expect((await redeem(token)).status).toBe(200);
    const retry = await redeem(token);
    expect(retry.status).toBe(409);
    expect(await json(retry)).toEqual({ error: 'goal_not_ready' });
    await putGoal(token, { name: 'Bike', cost: 50 });
    expect(await json(await redeem(token))).toEqual({ error: 'goal_changed' });
    expect((await state()).balance).toBe(70);
  });

  it('ignores a goal of another family or child', async () => {
    await env.DB.batch([
      env.DB.prepare("INSERT INTO goals (id, family_id, child_id, name, cost) VALUES ('g-f2', 'family-2', 'child-1', 'X', 1)"),
      env.DB.prepare("INSERT INTO goals (id, family_id, child_id, name, cost) VALUES ('g-c2', 'family-1', 'child-2', 'Y', 1)"),
    ]);
    await earn(10);
    expect((await redeem(await fatherToken())).status).toBe(409);
    expect((await state()).goal).toBeNull();
    const count = await env.DB.prepare('SELECT count(*) AS n FROM goals').first<{ n: number }>();
    expect(count?.n).toBe(2);
  });

  it('pays off a goal with real activities', async () => {
    const token = await fatherToken();
    await putGoal(token, { name: 'Sticker', cost: 4 });
    const sticker = { name: 'Sticker', cost: 4 };
    await postActivity({ activityTypeId: ENGLISH });
    expect((await redeem(token, sticker)).status).toBe(409);
    await postActivity({ activityTypeId: ENGLISH });
    expect(await json(await redeem(token, sticker))).toEqual({ balance: 0 });
  });
});
