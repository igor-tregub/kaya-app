import { env } from 'cloudflare:workers';
import type { ActivityDto, AppState } from '../../shared/types';
import { api, CLIMBING, ENGLISH, json, jsonBody, postActivity, TODAY, useTestDay } from '../test/helpers';

useTestDay();

const state = async () => json<AppState>(await api(`/api/state?today=${TODAY}`));
const count = async () => (await env.DB.prepare('SELECT COUNT(*) AS n FROM activities').first<{ n: number }>())!.n;

describe('POST /api/activities', () => {
  it('records a flat activity', async () => {
    const res = await postActivity({ activityTypeId: ENGLISH });
    expect(res.status).toBe(201);
    const a = await json<ActivityDto>(res);
    expect(a).toMatchObject({ points: 2, name: 'English', key: 'english', date: TODAY, details: { kind: 'flat', points: 2 } });
    const s = await state();
    expect(s.balance).toBe(2);
    expect(s.recent[0]!.name).toBe('English');
  });

  it('ignores routes sent for a flat activity', async () => {
    const a = await json<ActivityDto>(await postActivity({ activityTypeId: ENGLISH, routes: [{ routeTypeId: 'rt-4b', count: 3 }] }));
    expect(a.details).toEqual({ kind: 'flat', points: 2 });
  });

  it('snapshots route rates and computes points', async () => {
    const res = await postActivity({
      activityTypeId: CLIMBING,
      routes: [
        { routeTypeId: 'rt-squirrel', count: 4 },
        { routeTypeId: 'rt-frog', count: 0 },
        { routeTypeId: 'rt-4b', count: 1 },
      ],
    });
    expect(res.status).toBe(201);
    const a = await json<ActivityDto>(res);
    expect(a.points).toBe(3);
    expect(a.details).toEqual({
      kind: 'routes',
      routes: [
        { routeTypeId: 'rt-squirrel', name: 'Squirrel', points: 1, perRoutes: 3, count: 4 },
        { routeTypeId: 'rt-4b', name: '4b', points: 2, perRoutes: 1, count: 1 },
      ],
    });
  });

  it('saves a session worth 0 points', async () => {
    const res = await postActivity({ activityTypeId: CLIMBING, routes: [{ routeTypeId: 'rt-squirrel', count: 2 }] });
    expect(res.status).toBe(201);
    expect((await json<ActivityDto>(res)).points).toBe(0);
  });

  it('is idempotent per clientId, also when racing', async () => {
    const body = { clientId: crypto.randomUUID(), activityTypeId: ENGLISH, date: TODAY };
    const first = await api('/api/activities', jsonBody('POST', body));
    const second = await api('/api/activities', jsonBody('POST', body));
    expect(first.status).toBe(201);
    expect(second.status).toBe(200);
    expect((await json<ActivityDto>(second)).id).toBe((await json<ActivityDto>(first)).id);
    expect(await count()).toBe(1);

    const race = { ...body, clientId: crypto.randomUUID() };
    const results = await Promise.all([1, 2, 3].map(() => api('/api/activities', jsonBody('POST', race))));
    expect(results.map((r) => r.status).sort()).toEqual([200, 200, 201]);
    expect(await count()).toBe(2);
  });

  it('returns the stored activity for a repeat even after the window passed or the route was archived', async () => {
    const body = { clientId: crypto.randomUUID(), activityTypeId: CLIMBING, date: TODAY, routes: [{ routeTypeId: 'rt-4a', count: 1 }] };
    const first = await json<ActivityDto>(await api('/api/activities', jsonBody('POST', body)));
    await env.DB.prepare("UPDATE route_types SET archived = 1 WHERE id = 'rt-4a'").run();
    const { setClockForTests } = await import('../lib/clock');
    setClockForTests(() => Date.parse('2027-02-01T00:00:00Z'));
    const again = await api('/api/activities', jsonBody('POST', body));
    expect(again.status).toBe(200);
    expect((await json<ActivityDto>(again)).id).toBe(first.id);
  });

  it('accepts the window edges and rejects outside it', async () => {
    expect((await postActivity({ activityTypeId: ENGLISH, date: '2026-12-03' })).status).toBe(201);
    expect((await postActivity({ activityTypeId: ENGLISH, date: '2026-12-12' })).status).toBe(201);
    for (const date of ['2026-12-02', '2026-12-13', '2026-02-30']) {
      const res = await postActivity({ activityTypeId: ENGLISH, date });
      expect(res.status).toBe(400);
      expect(await json(res)).toEqual({ error: 'invalid_date' });
    }
  });

  it('rejects an empty routes activity', async () => {
    for (const routes of [undefined, [], [{ routeTypeId: 'rt-frog', count: 0 }]]) {
      const res = await postActivity({ activityTypeId: CLIMBING, routes });
      expect(res.status).toBe(400);
      expect(await json(res)).toEqual({ error: 'empty_activity' });
    }
    expect(await count()).toBe(0);
  });

  it('rejects unknown or archived routes, and routes of another activity type', async () => {
    await env.DB.prepare("UPDATE route_types SET archived = 1 WHERE id = 'rt-frog'").run();
    for (const id of ['rt-nope', 'rt-frog']) {
      const res = await postActivity({ activityTypeId: CLIMBING, routes: [{ routeTypeId: id, count: 1 }] });
      expect(res.status).toBe(400);
      expect(await json(res)).toEqual({ error: 'invalid_route' });
    }
    await env.DB.prepare(
      "INSERT INTO activity_types (id, family_id, key, name, kind, emoji, sort) VALUES ('at-swim','family-1','swim','Swim','routes','🏊',3)",
    ).run();
    await env.DB.prepare(
      "INSERT INTO route_types (id, family_id, activity_type_id, name, points, per_routes, sort) VALUES ('rt-lap','family-1','at-swim','Lap',1,1,1)",
    ).run();
    const res = await postActivity({ activityTypeId: CLIMBING, routes: [{ routeTypeId: 'rt-lap', count: 1 }] });
    expect(await json(res)).toEqual({ error: 'invalid_route' });
  });

  it('rejects an unknown activity type and bad bodies', async () => {
    const res = await postActivity({ activityTypeId: 'at-nope' });
    expect(res.status).toBe(400);
    expect(await json(res)).toEqual({ error: 'invalid_activity_type' });
    const bad = await api('/api/activities', jsonBody('POST', { clientId: 'x', activityTypeId: ENGLISH, date: TODAY }));
    expect(bad.status).toBe(400);
    expect(await json(bad)).toEqual({ error: 'invalid_body' });
  });

  it('keeps old points when the father changes the rates later', async () => {
    const a = await json<ActivityDto>(await postActivity({ activityTypeId: CLIMBING, routes: [{ routeTypeId: 'rt-squirrel', count: 3 }] }));
    await env.DB.prepare("UPDATE route_types SET points = 1, per_routes = 2 WHERE id = 'rt-squirrel'").run();
    expect(a.points).toBe(1);
    expect((await state()).balance).toBe(1);
  });
});
