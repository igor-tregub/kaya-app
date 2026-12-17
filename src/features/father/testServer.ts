import { vi } from 'vitest';
import { activityPoints } from '../../../shared/points';
import { type Character, STARTER_OUTFIT } from '../../../shared/character';
import { EMPTY_TREE, type Tree } from '../../../shared/tree';
import type { ActivityDto, ActivityTypeDto, GoalDto, RouteTypeDto } from '../../../shared/types';
import { makeActivity, makeState } from '../../test-fixtures';

/** A small stand-in for the real API, for tests of the whole app in father mode. */

const english: ActivityTypeDto = {
  id: 'at-english', key: 'english', name: 'English', emoji: '📚', kind: 'flat', points: 2, routes: [],
};
const route = (id: string, name: string, points = 1, perRoutes = 1): RouteTypeDto => ({ id, name, points, perRoutes, archived: false });

export interface Call {
  method: string;
  path: string;
  body: unknown;
  token: string | null;
}
type Answer = Response | Error | 'hold' | 'slow' | 'lost answer';

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
export const errorAnswer = (status: number, error: string, extra = {}) => json(status, { error, ...extra });
const noContent = () => new Response(null, { status: 204 });

const PAGE = 20;

export function createTestServer() {
  const climbing: ActivityTypeDto = {
    id: 'at-climbing', key: 'climbing', name: 'Climbing', emoji: '🧗', kind: 'routes', points: null,
    routes: [route('rt-squirrel', 'Squirrel', 1, 3), route('rt-frog', 'Frog')],
  };
  const server = {
    pin: '1234' as string | null,
    tokens: new Set<string>(),
    goal: null as GoalDto | null,
    spent: 0,
    activities: [] as ActivityDto[],
    types: [{ ...english }, climbing],
    wordsMastered: 0,
    needsDailyQuiz: false,
    tree: EMPTY_TREE,
    character: STARTER_OUTFIT,
    calls: [] as Call[],
    /** Answers to give instead of the normal ones, by "METHOD /path"; each is used once. */
    script: {} as Record<string, Answer[]>,
    release: (() => {}) as () => void,
    logins: 0,

    expireSessions: () => server.tokens.clear(),
    balance: () => server.activities.reduce((sum, a) => sum + a.points, 0) - server.spent,
    callsTo: (what: string) => server.calls.filter((c) => `${c.method} ${c.path.split('?')[0]}` === what),

    handle({ method, path, body, token }: Call): Response {
      const [route, query] = path.split('?');
      const b = (body ?? {}) as Record<string, never>;
      if (route === '/api/state') {
        return json(200, makeState({
          balance: server.balance(),
          goal: server.goal,
          recent: server.activities.slice(0, 15),
          activityTypes: server.types,
          wordsMastered: server.wordsMastered,
          needsDailyQuiz: server.needsDailyQuiz,
          tree: server.tree,
          character: server.character,
          pinIsSet: server.pin !== null,
        }));
      }
      if (route === '/api/father/pin/setup') {
        if (server.pin !== null) return errorAnswer(409, 'pin_already_set');
        server.pin = b.pin;
        return noContent();
      }
      if (route === '/api/father/session') {
        if (method === 'DELETE') {
          if (token) server.tokens.delete(token);
          return noContent();
        }
        if (server.pin === null) return errorAnswer(409, 'pin_not_set');
        if (b.pin !== server.pin) return errorAnswer(401, 'wrong_pin', { attemptsLeft: 3 });
        const fresh = `token-${++server.logins}`;
        server.tokens.add(fresh);
        return json(200, { token: fresh, expiresAt: 0 });
      }
      if (route === '/api/activities') {
        const activity = makeActivity({ id: `a-${server.activities.length + 1}` });
        server.activities.unshift(activity);
        return json(201, activity);
      }
      if (route === '/api/tree') {
        server.tree = body as Tree;
        return json(200, server.tree);
      }
      if (route === '/api/character') {
        server.character = body as Character;
        return json(200, server.character);
      }
      if (route === '/api/quiz/progress') return json(200, []);
      if (route === '/api/quiz/answers') return json(200, {});
      if (route === '/api/quiz/daily-complete') {
        server.needsDailyQuiz = false;
        return noContent();
      }
      if (!token || !server.tokens.has(token)) return errorAnswer(401, 'father_required');

      if (route === '/api/father/pin') {
        server.pin = b.pin;
        return noContent();
      }
      if (route === '/api/father/goal') {
        server.goal = { name: b.name, cost: b.cost };
        return json(200, server.goal);
      }
      if (route === '/api/father/points') {
        const { from, to } = body as { from: number; to: number };
        if (server.balance() !== from && server.balance() !== to) return errorAnswer(409, 'points_changed');
        server.spent += server.balance() - to;
        return json(200, { balance: to });
      }
      if (route === '/api/father/goal/redeem') {
        if (server.goal && (server.goal.name !== b.name || server.goal.cost !== b.cost)) return errorAnswer(409, 'goal_changed');
        if (!server.goal || server.balance() < server.goal.cost) return errorAnswer(409, 'goal_not_ready');
        server.spent += server.goal.cost;
        server.goal = null;
        return json(200, { balance: server.balance() });
      }
      const id = route!.split('/').pop()!;
      if (route!.startsWith('/api/father/activity-types/')) {
        const type = server.types.find((t) => t.id === id)!;
        type.points = b.points;
        return json(200, type);
      }
      if (route!.startsWith('/api/father/route-types')) {
        const routes = server.types[1]!.routes;
        if (method === 'POST') {
          const added = { id: `rt-${routes.length + 1}`, name: b.name, points: b.points, perRoutes: b.perRoutes, archived: false };
          routes.push(added);
          return json(201, added);
        }
        const index = routes.findIndex((r) => r.id === id);
        if (method === 'DELETE') {
          routes.splice(index, 1);
          return noContent();
        }
        Object.assign(routes[index]!, { name: b.name, points: b.points, perRoutes: b.perRoutes });
        return json(200, routes[index]);
      }
      if (route === '/api/father/activities') {
        // Like the real one, the cursor names the last row seen, so deletions before it cause no gaps.
        const after = new URLSearchParams(query).get('cursor');
        const rest = after ? server.activities.filter((a) => a.id < after) : server.activities;
        const items = rest.slice(0, PAGE);
        return json(200, { items, nextCursor: rest.length > PAGE ? items.at(-1)!.id : null });
      }
      const index = server.activities.findIndex((a) => a.id === id);
      if (method === 'DELETE') {
        if (index >= 0) server.activities.splice(index, 1);
        return noContent();
      }
      if (index < 0) return errorAnswer(404, 'not_found');
      const activity = { ...server.activities[index]! };
      if (b.date) activity.date = b.date;
      if (b.routes && activity.details.kind === 'routes') {
        const counts = new Map((b.routes as { routeTypeId: string; count: number }[]).map((r) => [r.routeTypeId, r.count]));
        const lines = activity.details.routes.map((r) => ({ ...r, count: counts.get(r.routeTypeId) ?? 0 }));
        activity.details = { kind: 'routes', routes: lines.filter((r) => r.count > 0) };
        activity.points = activityPoints(activity.details);
      }
      server.activities[index] = activity;
      return json(200, activity);
    },

    fetch: vi.fn(async (path: string, init: RequestInit): Promise<Response> => {
      const call: Call = {
        method: init.method ?? 'GET',
        path,
        body: init.body ? JSON.parse(init.body as string) : undefined,
        token: new Headers(init.headers).get('X-Father-Token'),
      };
      server.calls.push(call);
      const answer = server.script[`${call.method} ${path.split('?')[0]}`]?.shift();
      if (answer instanceof Error) throw answer;
      if (answer === 'hold') await new Promise<void>((resolve) => (server.release = resolve));
      if (answer instanceof Response) return answer;
      const response = server.handle(call);
      // Handled before the pause: the answer was already on its way when the app moved on.
      if (answer === 'slow') await new Promise<void>((resolve) => (server.release = resolve));
      if (answer === 'lost answer') throw new TypeError('Load failed');
      return response;
    }),
  };
  return server;
}

export type TestServer = ReturnType<typeof createTestServer>;
export const offline = () => new TypeError('Failed to fetch');
