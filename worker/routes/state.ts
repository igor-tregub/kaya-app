import { eq, and, isNotNull, sql } from 'drizzle-orm';
import { Hono } from 'hono';
import { utcDayOffset } from '../../shared/dates';
import type { ActivityTypeDto, AppState, Character, Tree } from '../../shared/types';
import { initialPin } from '../auth/pin';
import { getDb } from '../db/client';
import { activities, activityTypes, children, families, goals, routeTypes, wordProgress } from '../db/schema';
import type { AppEnv } from '../env';
import { activityOrder, dtoColumns, ownActivity, toDto } from '../services/activities';
import { CHILD_ID } from '../services/context';

export const stateRoute = new Hono<AppEnv>();

const RECENT_COUNT = 15;

stateRoute.get('/', async (c) => {
  const today = c.req.query('today') ?? '';
  const offset = utcDayOffset(today, new Date(c.get('now')()));
  if (offset === null || offset < -1 || offset > 1) return c.json({ error: 'invalid_date' }, 400);

  const env = c.env;
  const db = getDb(env);
  // One batch: every figure comes from the same moment, and the balance is summed by the database.
  const [[family], [child], [total], [goal], recent, types, routes, [mastered]] = await db.batch([
    db.select({ pinHash: families.pinHash }).from(families).where(eq(families.id, env.FAMILY_ID)),
    db
      .select()
      .from(children)
      .where(and(eq(children.id, CHILD_ID), eq(children.familyId, env.FAMILY_ID))),
    db
      .select({ points: sql<number>`coalesce(sum(${activities.points}), 0)` })
      .from(activities)
      .where(ownActivity(env)),
    db
      .select({ name: goals.name, cost: goals.cost })
      .from(goals)
      .where(and(eq(goals.childId, CHILD_ID), eq(goals.familyId, env.FAMILY_ID))),
    db
      .select(dtoColumns)
      .from(activities)
      .innerJoin(activityTypes, eq(activityTypes.id, activities.activityTypeId))
      .where(ownActivity(env))
      .orderBy(...activityOrder)
      .limit(RECENT_COUNT),
    db.select().from(activityTypes).where(eq(activityTypes.familyId, env.FAMILY_ID)).orderBy(activityTypes.sort),
    db
      .select()
      .from(routeTypes)
      .where(and(eq(routeTypes.familyId, env.FAMILY_ID), eq(routeTypes.archived, 0)))
      .orderBy(routeTypes.sort),
    db
      .select({ n: sql<number>`count(*)` })
      .from(wordProgress)
      .where(
        and(
          eq(wordProgress.familyId, env.FAMILY_ID),
          eq(wordProgress.childId, CHILD_ID),
          isNotNull(wordProgress.masteredAt),
        ),
      ),
  ]);
  if (!child) return c.json({ error: 'not_found' }, 404);

  const activityTypeDtos: ActivityTypeDto[] = types.map((t) => ({
    id: t.id,
    key: t.key,
    name: t.name,
    emoji: t.emoji,
    kind: t.kind as 'flat' | 'routes',
    points: t.points,
    routes: routes
      .filter((r) => r.activityTypeId === t.id)
      .map((r) => ({ id: r.id, name: r.name, points: r.points, perRoutes: r.perRoutes, archived: false })),
  }));

  const state: AppState = {
    child: { id: child.id, name: child.name },
    balance: (total?.points ?? 0) - child.spentPoints,
    goal: goal ?? null,
    recent: recent.map(toDto),
    activityTypes: activityTypeDtos,
    needsDailyQuiz: child.lastDailyQuizDate !== today,
    character: JSON.parse(child.characterJson) as Character,
    tree: JSON.parse(child.treeJson) as Tree,
    wordsMastered: mastered?.n ?? 0,
    pinIsSet: Boolean(family?.pinHash) || initialPin(env) !== null,
  };
  return c.json(state);
});
