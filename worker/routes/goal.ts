import { and, eq, sql } from 'drizzle-orm';
import { Hono } from 'hono';
import { goalSchema } from '../../shared/schemas';
import type { GoalDto } from '../../shared/types';
import { getDb } from '../db/client';
import { activities, children, goals } from '../db/schema';
import type { AppEnv } from '../env';
import { parseBody } from '../lib/body';
import { requireFather } from '../middleware/father';
import { CHILD_ID } from '../services/context';

export const goalRoute = new Hono<AppEnv>();
goalRoute.use('*', requireFather);

// Creates the goal or replaces the existing one, in one statement (one goal per child).
goalRoute.put('/', async (c) => {
  const body = await parseBody(c, goalSchema);
  if (!body.ok) return body.response;
  const { name, cost } = body.data;
  await getDb(c.env)
    .insert(goals)
    .values({ id: crypto.randomUUID(), familyId: c.env.FAMILY_ID, childId: CHILD_ID, name, cost })
    .onConflictDoUpdate({ target: goals.childId, set: { name, cost } });
  return c.json<GoalDto>({ name, cost });
});

/**
 * Spends the cost of the goal Dad was shown ({ name, cost } in the body) and deletes it.
 * The check and the change are one batch: the UPDATE only matches while that exact goal
 * exists and is affordable, and the DELETE only runs if that UPDATE changed a row. A second
 * racing redeem finds no goal and changes nothing, and neither does a retry after a lost
 * answer, even if another goal was set meanwhile (409 goal_changed).
 */
goalRoute.post('/redeem', async (c) => {
  const body = await parseBody(c, goalSchema);
  if (!body.ok) return body.response;
  const shown = body.data;
  const env = c.env;
  const db = getDb(env);
  const ownGoal = and(eq(goals.familyId, env.FAMILY_ID), eq(goals.childId, CHILD_ID));
  const shownGoal = and(ownGoal, eq(goals.name, shown.name), eq(goals.cost, shown.cost));
  const earned = sql`(select coalesce(sum(${activities.points}), 0) from ${activities} where ${activities.familyId} = ${env.FAMILY_ID} and ${activities.childId} = ${CHILD_ID})`;
  const cost = sql`(select ${goals.cost} from ${goals} where ${shownGoal})`;

  // The UPDATE and the DELETE that reads changes() must stay adjacent in the batch:
  // changes() counts the rows of the statement that ran right before it.
  const [spent, , [after]] = await db.batch([
    db
      .update(children)
      .set({ spentPoints: sql`${children.spentPoints} + ${cost}` })
      .where(
        and(
          eq(children.id, CHILD_ID),
          eq(children.familyId, env.FAMILY_ID),
          sql`${cost} is not null and ${earned} - ${children.spentPoints} >= ${cost}`,
        ),
      )
      .returning({ id: children.id }),
    db.delete(goals).where(and(shownGoal, sql`changes() > 0`)),
    db
      .select({ balance: sql<number>`${earned} - ${children.spentPoints}` })
      .from(children)
      .where(and(eq(children.id, CHILD_ID), eq(children.familyId, env.FAMILY_ID))),
  ]);
  if (spent.length > 0 && after) return c.json({ balance: after.balance });

  // Nothing was spent. A different active goal is told apart from "no goal or too few points".
  const [active] = await db.select({ id: goals.id }).from(goals).where(ownGoal);
  const matches = await db.select({ id: goals.id }).from(goals).where(shownGoal);
  return c.json({ error: active && matches.length === 0 ? 'goal_changed' : 'goal_not_ready' }, 409);
});
