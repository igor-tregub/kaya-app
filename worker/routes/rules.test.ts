import { env } from 'cloudflare:workers';
import type { ActivityDto, ActivityTypeDto, AppState, RouteTypeDto } from '../../shared/types';
import { api, CLIMBING, ENGLISH, fatherToken, json, jsonBody, postActivity, TODAY, useTestDay } from '../test/helpers';

useTestDay();

const state = async () => json<AppState>(await api(`/api/state?today=${TODAY}`));
const send = (token: string, method: string, path: string, body?: unknown) =>
  api(`/api/father${path}`, { ...(body === undefined ? { method } : jsonBody(method, body)), father: token });
const routeNames = async () => (await state()).activityTypes.find((t) => t.id === CLIMBING)!.routes.map((r) => r.name);

describe('rules routes: access', () => {
  it('require a father token', async () => {
    expect((await api(`/api/father/activity-types/${ENGLISH}`, jsonBody('PUT', { points: 3 }))).status).toBe(401);
    expect((await api('/api/father/route-types', jsonBody('POST', { activityTypeId: CLIMBING, name: 'x', points: 1, perRoutes: 1 }))).status).toBe(401);
    expect((await api('/api/father/route-types/rt-frog', jsonBody('PUT', { activityTypeId: CLIMBING, name: 'x', points: 1, perRoutes: 1 }))).status).toBe(401);
    expect((await api('/api/father/route-types/rt-frog', { method: 'DELETE' })).status).toBe(401);
  });
});

describe('PUT /api/father/activity-types/:id', () => {
  it('changes flat points for new activities only, and returns the type', async () => {
    const old = await json<ActivityDto>(await postActivity({ activityTypeId: ENGLISH }));
    const res = await send(await fatherToken(), 'PUT', `/activity-types/${ENGLISH}`, { points: 3 });
    expect(res.status).toBe(200);
    const dto = await json<ActivityTypeDto>(res);
    expect(dto).toMatchObject({ id: ENGLISH, key: 'english', kind: 'flat', points: 3, routes: [] });
    const fresh = await json<ActivityDto>(await postActivity({ activityTypeId: ENGLISH }));
    expect(fresh.points).toBe(3);
    const s = await state();
    expect(s.activityTypes.find((t) => t.id === ENGLISH)!.points).toBe(3);
    expect(s.recent.find((a) => a.id === old.id)!.points).toBe(2);
    expect(s.balance).toBe(5);
  });

  it('allows 0 and rejects out-of-range or missing points', async () => {
    const token = await fatherToken();
    expect((await send(token, 'PUT', `/activity-types/${ENGLISH}`, { points: 0 })).status).toBe(200);
    for (const body of [{ points: 21 }, { points: -1 }, { points: 1.5 }, {}]) {
      expect((await send(token, 'PUT', `/activity-types/${ENGLISH}`, body)).status).toBe(400);
    }
  });

  it('rejects a routes type with 400 not_flat', async () => {
    const res = await send(await fatherToken(), 'PUT', `/activity-types/${CLIMBING}`, { points: 3 });
    expect(res.status).toBe(400);
    expect(await json(res)).toEqual({ error: 'not_flat' });
  });

  it('answers 404 for an unknown type or one of another family', async () => {
    await env.DB.prepare(
      "INSERT INTO activity_types (id, family_id, key, name, kind, emoji, points, sort) VALUES ('at-f2','family-2','x','X','flat','x',1,1)",
    ).run();
    const token = await fatherToken();
    for (const id of ['at-nope', 'at-f2']) {
      const res = await send(token, 'PUT', `/activity-types/${id}`, { points: 3 });
      expect(res.status).toBe(404);
      expect(await json(res)).toEqual({ error: 'not_found' });
    }
  });
});

describe('POST /api/father/route-types', () => {
  const body = { activityTypeId: CLIMBING, name: '4c', points: 3, perRoutes: 1 };

  it('adds a route at the end, visible in state', async () => {
    const res = await send(await fatherToken(), 'POST', '/route-types', body);
    expect(res.status).toBe(201);
    expect(await json<RouteTypeDto>(res)).toEqual({ id: expect.any(String), name: '4c', points: 3, perRoutes: 1, archived: false });
    expect(await routeNames()).toEqual(['Squirrel', 'Frog', '4a', '4b', '4c']);
  });

  it('continues the sort after archived routes', async () => {
    const token = await fatherToken();
    await env.DB.prepare("UPDATE route_types SET archived = 1 WHERE id = 'rt-4b'").run();
    await send(token, 'POST', '/route-types', body);
    await send(token, 'POST', '/route-types', { ...body, name: '4d' });
    const rows = await env.DB.prepare('SELECT name, sort FROM route_types WHERE sort > 4 ORDER BY sort').all();
    expect(rows.results).toEqual([
      { name: '4c', sort: 5 },
      { name: '4d', sort: 6 },
    ]);
  });

  it('answers 404 for an unknown activity type and 400 not_routes for a flat one', async () => {
    const token = await fatherToken();
    const missing = await send(token, 'POST', '/route-types', { ...body, activityTypeId: 'at-nope' });
    expect(missing.status).toBe(404);
    expect(await json(missing)).toEqual({ error: 'not_found' });
    const flat = await send(token, 'POST', '/route-types', { ...body, activityTypeId: ENGLISH });
    expect(flat.status).toBe(400);
    expect(await json(flat)).toEqual({ error: 'not_routes' });
  });

  it('rejects an invalid body', async () => {
    const token = await fatherToken();
    for (const bad of [{ ...body, name: '  ' }, { ...body, points: 0 }, { ...body, perRoutes: 11 }, { name: 'x', points: 1, perRoutes: 1 }]) {
      expect((await send(token, 'POST', '/route-types', bad)).status).toBe(400);
    }
  });
});

describe('PUT /api/father/route-types/:id', () => {
  const body = { activityTypeId: CLIMBING, name: 'Frog+', points: 2, perRoutes: 2 };

  it('edits a route; old activities keep their points', async () => {
    const old = await json<ActivityDto>(await postActivity({ activityTypeId: CLIMBING, routes: [{ routeTypeId: 'rt-frog', count: 2 }] }));
    const res = await send(await fatherToken(), 'PUT', '/route-types/rt-frog', body);
    expect(res.status).toBe(200);
    expect(await json<RouteTypeDto>(res)).toEqual({ id: 'rt-frog', name: 'Frog+', points: 2, perRoutes: 2, archived: false });
    expect(await routeNames()).toEqual(['Squirrel', 'Frog+', '4a', '4b']);
    const s = await state();
    expect(s.recent.find((a) => a.id === old.id)!.points).toBe(2);
    const fresh = await json<ActivityDto>(await postActivity({ activityTypeId: CLIMBING, routes: [{ routeTypeId: 'rt-frog', count: 2 }] }));
    expect(fresh.points).toBe(2);
  });

  it('answers 404 for an unknown, archived or foreign route type', async () => {
    await env.DB.batch([
      env.DB.prepare("UPDATE route_types SET archived = 1 WHERE id = 'rt-4a'"),
      env.DB.prepare(
        "INSERT INTO route_types (id, family_id, activity_type_id, name, points, per_routes, sort) VALUES ('rt-f2','family-2','at-climbing','Z',1,1,9)",
      ),
    ]);
    const token = await fatherToken();
    for (const id of ['rt-nope', 'rt-4a', 'rt-f2']) {
      const res = await send(token, 'PUT', `/route-types/${id}`, body);
      expect(res.status).toBe(404);
      expect(await json(res)).toEqual({ error: 'not_found' });
    }
    const row = await env.DB.prepare("SELECT name FROM route_types WHERE id = 'rt-4a'").first();
    expect(row).toEqual({ name: '4a' });
  });

  it('cannot move a route type to another activity (400 invalid_route)', async () => {
    const res = await send(await fatherToken(), 'PUT', '/route-types/rt-frog', { ...body, activityTypeId: ENGLISH });
    expect(res.status).toBe(400);
    expect(await json(res)).toEqual({ error: 'invalid_route' });
    const row = await env.DB.prepare("SELECT activity_type_id AS a, name FROM route_types WHERE id = 'rt-frog'").first();
    expect(row).toEqual({ a: CLIMBING, name: 'Frog' });
  });

  it('rejects an invalid body', async () => {
    expect((await send(await fatherToken(), 'PUT', '/route-types/rt-frog', { ...body, points: 11 })).status).toBe(400);
  });
});

describe('DELETE /api/father/route-types/:id', () => {
  it('archives: gone from state, old activity keeps its points; repeatable and idempotent for unknown ids', async () => {
    const a = await json<ActivityDto>(await postActivity({ activityTypeId: CLIMBING, routes: [{ routeTypeId: 'rt-4b', count: 1 }] }));
    const token = await fatherToken();
    expect((await send(token, 'DELETE', '/route-types/rt-4b')).status).toBe(204);
    expect((await send(token, 'DELETE', '/route-types/rt-4b')).status).toBe(204);
    expect((await send(token, 'DELETE', '/route-types/rt-nope')).status).toBe(204);
    expect(await routeNames()).toEqual(['Squirrel', 'Frog', '4a']);
    const s = await state();
    expect(s.recent.find((r) => r.id === a.id)!.points).toBe(2);
    const row = await env.DB.prepare("SELECT archived FROM route_types WHERE id = 'rt-4b'").first();
    expect(row).toEqual({ archived: 1 });
  });

  it('does not touch a route type of another family', async () => {
    await env.DB.prepare(
      "INSERT INTO route_types (id, family_id, activity_type_id, name, points, per_routes, sort) VALUES ('rt-f2','family-2','at-climbing','Z',1,1,9)",
    ).run();
    expect((await send(await fatherToken(), 'DELETE', '/route-types/rt-f2')).status).toBe(204);
    expect(await env.DB.prepare("SELECT archived FROM route_types WHERE id = 'rt-f2'").first()).toEqual({ archived: 0 });
  });
});
