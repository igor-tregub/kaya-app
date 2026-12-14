import { env } from 'cloudflare:workers';
import type { ActivityDto, AppState } from '../../shared/types';
import { api, CLIMBING, ENGLISH, fatherToken, json, jsonBody, postActivity, TODAY, useTestDay } from '../test/helpers';

useTestDay();

const state = async () => json<AppState>(await api(`/api/state?today=${TODAY}`));
type Page = { items: ActivityDto[]; nextCursor: string | null };
const list = async (token: string, query = '') => api(`/api/father/activities${query}`, { father: token });
const put = (token: string, id: string, body: unknown) => api(`/api/father/activities/${id}`, { ...jsonBody('PUT', body), father: token });
const climb = async (routes: { routeTypeId: string; count: number }[], date = TODAY) =>
  json<ActivityDto>(await postActivity({ activityTypeId: CLIMBING, routes, date }));

describe('father activities: access', () => {
  it('requires a father token', async () => {
    const a = await json<ActivityDto>(await postActivity({ activityTypeId: ENGLISH }));
    expect((await api('/api/father/activities')).status).toBe(401);
    expect((await api(`/api/father/activities/${a.id}`, jsonBody('PUT', { date: TODAY }))).status).toBe(401);
    expect((await api(`/api/father/activities/${a.id}`, { method: 'DELETE' })).status).toBe(401);
  });
});

describe('GET /api/father/activities', () => {
  it('pages 25 activities as 20 + 5, newest first, with no duplicates', async () => {
    for (let i = 0; i < 25; i++) await postActivity({ activityTypeId: ENGLISH, date: i < 10 ? TODAY : '2026-12-10' });
    const token = await fatherToken();
    const p1 = await json<Page>(await list(token));
    expect(p1.items).toHaveLength(20);
    expect(p1.nextCursor).toEqual(expect.any(String));
    const p2 = await json<Page>(await list(token, `?cursor=${encodeURIComponent(p1.nextCursor!)}`));
    expect(p2.items).toHaveLength(5);
    expect(p2.nextCursor).toBeNull();
    const ids = [...p1.items, ...p2.items].map((a) => a.id);
    expect(new Set(ids).size).toBe(25);
    expect(p1.items.slice(0, 10).every((a) => a.date === TODAY)).toBe(true);
  });

  it('pages correctly when many share date and created_at, with any limit', async () => {
    for (let i = 0; i < 7; i++) await postActivity({ activityTypeId: ENGLISH });
    const token = await fatherToken();
    const seen: string[] = [];
    let cursor: string | null = null;
    do {
      const page: Page = await json<Page>(await list(token, `?limit=2${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`));
      seen.push(...page.items.map((a) => a.id));
      cursor = page.nextCursor;
    } while (cursor);
    expect(seen).toHaveLength(7);
    expect(new Set(seen).size).toBe(7);
  });

  it('clamps limit to 1..50 and defaults to 20', async () => {
    for (let i = 0; i < 52; i++) await postActivity({ activityTypeId: ENGLISH });
    const token = await fatherToken();
    expect((await json<Page>(await list(token, '?limit=500'))).items).toHaveLength(50);
    expect((await json<Page>(await list(token, '?limit=0'))).items).toHaveLength(1);
    expect((await json<Page>(await list(token, '?limit=-5'))).items).toHaveLength(1);
    expect((await json<Page>(await list(token, '?limit=abc'))).items).toHaveLength(20);
    expect((await json<Page>(await list(token))).items).toHaveLength(20);
  });

  it('rejects a broken cursor with 400 invalid_cursor', async () => {
    const token = await fatherToken();
    for (const cursor of ['!!!', 'e30', btoa('[1,2]'), btoa('["x",1,"y"]'), btoa('not json')]) {
      const res = await list(token, `?cursor=${encodeURIComponent(cursor)}`);
      expect(res.status).toBe(400);
      expect(await json(res)).toEqual({ error: 'invalid_cursor' });
    }
  });
});

describe('PUT /api/father/activities/:id', () => {
  it('keeps old points when rates change, and recomputes with the snapshot rates and name', async () => {
    const a = await climb([{ routeTypeId: 'rt-squirrel', count: 3 }]);
    expect(a.points).toBe(1);
    await env.DB.prepare("UPDATE route_types SET name = 'Bunny', points = 1, per_routes = 2 WHERE id = 'rt-squirrel'").run();
    expect((await state()).recent[0]!.points).toBe(1);
    const token = await fatherToken();
    const res = await put(token, a.id, { routes: [{ routeTypeId: 'rt-squirrel', count: 6 }] });
    expect(res.status).toBe(200);
    const edited = await json<ActivityDto>(res);
    expect(edited.points).toBe(2); // old 1/3 rate, not 1/2 (which would give 3)
    expect(edited.details).toEqual({
      kind: 'routes',
      routes: [{ routeTypeId: 'rt-squirrel', name: 'Squirrel', points: 1, perRoutes: 3, count: 6 }],
    });
    expect((await state()).balance).toBe(2);
  });

  it('treats a missing snapshot route as zero, drops zero lines, and adds new routes at current rates', async () => {
    const a = await climb([
      { routeTypeId: 'rt-frog', count: 2 },
      { routeTypeId: 'rt-4a', count: 1 },
    ]);
    const token = await fatherToken();
    const edited = await json<ActivityDto>(await put(token, a.id, { routes: [{ routeTypeId: 'rt-4a', count: 3 }, { routeTypeId: 'rt-4b', count: 1 }] }));
    expect(edited.details).toMatchObject({
      routes: [
        { routeTypeId: 'rt-4a', count: 3 },
        { routeTypeId: 'rt-4b', name: '4b', points: 2, perRoutes: 1, count: 1 },
      ],
    });
    expect(edited.points).toBe(5);
  });

  it('rejects all-zero routes, and unknown, archived or foreign new routes', async () => {
    const a = await climb([{ routeTypeId: 'rt-frog', count: 2 }]);
    const token = await fatherToken();
    const empty = await put(token, a.id, { routes: [{ routeTypeId: 'rt-frog', count: 0 }] });
    expect(empty.status).toBe(400);
    expect(await json(empty)).toEqual({ error: 'empty_activity' });
    await env.DB.prepare("UPDATE route_types SET archived = 1 WHERE id = 'rt-4a'").run();
    for (const id of ['rt-nope', 'rt-4a']) {
      const res = await put(token, a.id, { routes: [{ routeTypeId: id, count: 1 }] });
      expect(res.status).toBe(400);
      expect(await json(res)).toEqual({ error: 'invalid_route' });
    }
  });

  it('rejects a route type that belongs to another activity type', async () => {
    await env.DB.batch([
      env.DB.prepare(
        "INSERT INTO activity_types (id, family_id, key, name, kind, emoji, sort) VALUES ('at-swim','family-1','swim','Swim','routes','🏊',3)",
      ),
      env.DB.prepare(
        "INSERT INTO route_types (id, family_id, activity_type_id, name, points, per_routes, sort) VALUES ('rt-lap','family-1','at-swim','Lap',1,1,1)",
      ),
    ]);
    const a = await climb([{ routeTypeId: 'rt-frog', count: 2 }]);
    const res = await put(await fatherToken(), a.id, { routes: [{ routeTypeId: 'rt-lap', count: 1 }] });
    expect(res.status).toBe(400);
    expect(await json(res)).toEqual({ error: 'invalid_route' });
  });

  it('keeps an archived route that is already in the snapshot', async () => {
    const a = await climb([{ routeTypeId: 'rt-frog', count: 2 }]);
    await env.DB.prepare("UPDATE route_types SET archived = 1 WHERE id = 'rt-frog'").run();
    const edited = await put(await fatherToken(), a.id, { routes: [{ routeTypeId: 'rt-frog', count: 5 }] });
    expect(edited.status).toBe(200);
    expect((await json<ActivityDto>(edited)).points).toBe(5);
  });

  it('changes only the date when routes are not sent, keeping points', async () => {
    const a = await climb([{ routeTypeId: 'rt-4b', count: 2 }]);
    const edited = await json<ActivityDto>(await put(await fatherToken(), a.id, { date: '2026-12-09' }));
    expect(edited).toMatchObject({ date: '2026-12-09', points: 4, createdAt: a.createdAt });
  });

  it('does not rewrite points or details on a date-only edit', async () => {
    const a = await climb([{ routeTypeId: 'rt-4b', count: 2 }]);
    await env.DB.prepare("UPDATE activities SET points = 99, details_json = '{\"kind\":\"routes\",\"routes\":[]}'").run();
    await put(await fatherToken(), a.id, { date: '2026-12-09' });
    const row = await env.DB.prepare('SELECT date, points, details_json AS d FROM activities').first();
    expect(row).toEqual({ date: '2026-12-09', points: 99, d: '{"kind":"routes","routes":[]}' });
  });

  it('allows any past date up to tomorrow, rejects later or impossible dates', async () => {
    const a = await json<ActivityDto>(await postActivity({ activityTypeId: ENGLISH }));
    const token = await fatherToken();
    expect((await put(token, a.id, { date: '2020-01-01' })).status).toBe(200);
    expect((await put(token, a.id, { date: '2026-12-12' })).status).toBe(200);
    for (const date of ['2026-12-13', '2026-02-30']) {
      const res = await put(token, a.id, { date });
      expect(res.status).toBe(400);
      expect(await json(res)).toEqual({ error: 'invalid_date' });
    }
  });

  it('ignores routes sent for a flat activity', async () => {
    const a = await json<ActivityDto>(await postActivity({ activityTypeId: ENGLISH }));
    const edited = await json<ActivityDto>(await put(await fatherToken(), a.id, { routes: [{ routeTypeId: 'rt-4b', count: 3 }] }));
    expect(edited).toMatchObject({ points: 2, details: { kind: 'flat', points: 2 } });
  });

  it('answers 404 for an unknown id and 400 for a bad body', async () => {
    const token = await fatherToken();
    const res = await put(token, 'nope', { date: TODAY });
    expect(res.status).toBe(404);
    expect(await json(res)).toEqual({ error: 'not_found' });
    const a = await json<ActivityDto>(await postActivity({ activityTypeId: ENGLISH }));
    expect((await put(token, a.id, { date: 5 })).status).toBe(400);
  });
});

describe('DELETE /api/father/activities/:id', () => {
  it('deletes, lowering the balance, and is repeatable', async () => {
    const a = await json<ActivityDto>(await postActivity({ activityTypeId: ENGLISH }));
    const token = await fatherToken();
    expect((await state()).balance).toBe(2);
    const del = () => api(`/api/father/activities/${a.id}`, { method: 'DELETE', father: token });
    expect((await del()).status).toBe(204);
    expect((await state()).balance).toBe(0);
    expect((await del()).status).toBe(204);
  });
});

describe('rows of another family or child', () => {
  const details = '{"kind":"flat","points":2}';
  const foreign = [
    ['other-family', 'family-2', 'child-1'],
    ['other-child', 'family-1', 'child-2'],
  ] as const;

  async function insertForeign() {
    await env.DB.batch(
      foreign.map(([id, family, child]) =>
        env.DB.prepare(
          `INSERT INTO activities (id, family_id, child_id, client_id, activity_type_id, date, points, details_json, created_at, updated_at)
           VALUES (?, ?, ?, ?, 'at-english', ?, 2, ?, 1, 1)`,
        ).bind(id, family, child, `c-${id}`, TODAY, details),
      ),
    );
  }

  it('are ignored by state and list', async () => {
    await insertForeign();
    const own = await json<ActivityDto>(await postActivity({ activityTypeId: ENGLISH }));
    const s = await state();
    expect(s.balance).toBe(2);
    expect(s.recent.map((a) => a.id)).toEqual([own.id]);
    const page = await json<Page>(await list(await fatherToken()));
    expect(page.items.map((a) => a.id)).toEqual([own.id]);
  });

  it('cannot be edited or deleted', async () => {
    await insertForeign();
    const token = await fatherToken();
    for (const [id] of foreign) {
      expect((await put(token, id, { date: '2026-12-09' })).status).toBe(404);
      expect((await api(`/api/father/activities/${id}`, { method: 'DELETE', father: token })).status).toBe(204);
    }
    const rows = await env.DB.prepare('SELECT id, date FROM activities ORDER BY id').all<{ id: string; date: string }>();
    expect(rows.results).toEqual([
      { id: 'other-child', date: TODAY },
      { id: 'other-family', date: TODAY },
    ]);
  });
});
