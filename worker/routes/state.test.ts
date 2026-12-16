import { env } from 'cloudflare:workers';
import type { AppState } from '../../shared/types';
import { api, ENGLISH, fatherToken, json, postActivity, TODAY, useTestDay } from '../test/helpers';

useTestDay();

const state = async (today: string | null = TODAY) =>
  json<AppState>(await api(today === null ? '/api/state' : `/api/state?today=${today}`));

describe('GET /api/state', () => {
  it('returns the seeded defaults on a fresh database', async () => {
    const s = await state();
    expect(s.child).toEqual({ id: 'child-1', name: '' });
    expect(s.balance).toBe(0);
    expect(s.goal).toBeNull();
    expect(s.recent).toEqual([]);
    expect(s.needsDailyQuiz).toBe(true);
    expect(s.wordsMastered).toBe(0);
    expect(s.pinIsSet).toBe(false);
    expect(s.character).toEqual({ hat: 'santa-hat', glasses: null, dress: 'winter-coat', shoes: 'fluffy-boots' });
    expect(s.tree).toEqual({ star: null, hanging: [], tinsel: [null, null, null], garland: [null, null, null] });
    expect(s.activityTypes.map((t) => t.key)).toEqual(['english', 'climbing']);
    const climbing = s.activityTypes[1]!;
    expect(climbing).toMatchObject({ kind: 'routes', points: null });
    expect(climbing.routes.map((r) => r.name)).toEqual(['Squirrel', 'Frog', '4a', '4b']);
    expect(s.activityTypes[0]).toMatchObject({ kind: 'flat', points: 2, routes: [] });
  });

  it('rejects a missing, impossible or far-off today with 400 invalid_date', async () => {
    for (const today of [null, 'garbage', '2026-02-30', '2026-12-09', '2026-12-13']) {
      const res = await api(today === null ? '/api/state' : `/api/state?today=${today}`);
      expect(res.status).toBe(400);
      expect(await json(res)).toEqual({ error: 'invalid_date' });
    }
    for (const today of ['2026-12-10', '2026-12-12']) expect((await api(`/api/state?today=${today}`)).status).toBe(200);
  });

  it('sums balance, minus spent points, and may go negative', async () => {
    await postActivity({ activityTypeId: ENGLISH });
    await postActivity({ activityTypeId: ENGLISH });
    expect((await state()).balance).toBe(4);
    await env.DB.prepare('UPDATE children SET spent_points = 10').run();
    expect((await state()).balance).toBe(-6);
  });

  it('lists the 15 newest activities, newest first, and breaks ties by id', async () => {
    for (let i = 0; i < 20; i++) {
      const day = new Date(Date.parse(`${TODAY}T00:00:00Z`) - (i % 5) * 86_400_000).toISOString().slice(0, 10);
      await postActivity({ activityTypeId: ENGLISH, date: day });
    }
    const s = await state();
    expect(s.recent).toHaveLength(15);
    const keys = s.recent.map((a) => [a.date, a.createdAt, a.id] as const);
    const sorted = [...keys].sort((a, b) => (a[0] !== b[0] ? (a[0] < b[0] ? 1 : -1) : a[1] !== b[1] ? b[1] - a[1] : a[2] < b[2] ? 1 : -1));
    expect(keys).toEqual(sorted);
    expect(s.recent[0]!.date).toBe(TODAY);
    expect(s.recent[0]).toMatchObject({ name: 'English', key: 'english', emoji: '📚' });
  });

  it('omits archived routes from activity types', async () => {
    await env.DB.prepare("UPDATE route_types SET archived = 1 WHERE id = 'rt-frog'").run();
    const climbing = (await state()).activityTypes.find((t) => t.key === 'climbing')!;
    expect(climbing.routes.map((r) => r.id)).toEqual(['rt-squirrel', 'rt-4a', 'rt-4b']);
  });

  it('reports the goal, daily quiz, words mastered and pin status', async () => {
    await env.DB.batch([
      env.DB.prepare("INSERT INTO goals (id, family_id, child_id, name, cost) VALUES ('g1', 'family-1', 'child-1', 'Lego', 30)"),
      env.DB.prepare("UPDATE children SET last_daily_quiz_date = ?").bind(TODAY),
      env.DB.prepare("INSERT INTO word_progress (family_id, child_id, word_id, mastered_at, updated_at) VALUES ('family-1','child-1','a',5,5),('family-1','child-1','b',NULL,5)"),
    ]);
    await fatherToken();
    const s = await state();
    expect(s.goal).toEqual({ name: 'Lego', cost: 30 });
    expect(s.needsDailyQuiz).toBe(false);
    expect(s.wordsMastered).toBe(1);
    expect(s.pinIsSet).toBe(true);
    expect((await state('2026-12-12')).needsDailyQuiz).toBe(true);
  });

  it('counts a usable INITIAL_FATHER_PIN as set', async () => {
    const original = env.INITIAL_FATHER_PIN;
    try {
      env.INITIAL_FATHER_PIN = '4321';
      expect((await state()).pinIsSet).toBe(true);
      env.INITIAL_FATHER_PIN = 'abc';
      expect((await state()).pinIsSet).toBe(false);
    } finally {
      env.INITIAL_FATHER_PIN = original;
    }
  });
});

