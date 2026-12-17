import { and, eq, sql } from 'drizzle-orm';
import { Hono } from 'hono';
import { setPointsSchema } from '../../shared/schemas';
import { getDb } from '../db/client';
import { children } from '../db/schema';
import type { AppEnv } from '../env';
import { parseBody } from '../lib/body';
import { requireFather } from '../middleware/father';
import { CHILD_ID } from '../services/context';
import { earnedPoints } from '../services/earned';

export const pointsRoute = new Hono<AppEnv>();
pointsRoute.use('*', requireFather);

/**
 * Sets Kaya's points to the number Dad typed. Her activities keep theirs: the difference goes into `spentPoints`, which
 * is below zero when he has given more than was spent. `from` is the number he was shown: if she has earned points since,
 * nothing changes (409 points_changed). A second request after a lost answer finds `to` there already, which is fine.
 */
pointsRoute.put('/', async (c) => {
  const body = await parseBody(c, setPointsSchema);
  if (!body.ok) return body.response;
  const { from, to } = body.data;
  const earned = earnedPoints(c.env.FAMILY_ID);
  const changed = await getDb(c.env)
    .update(children)
    .set({ spentPoints: sql`${earned} - ${to}` })
    .where(
      and(
        eq(children.id, CHILD_ID),
        eq(children.familyId, c.env.FAMILY_ID),
        sql`${earned} - ${children.spentPoints} in (${from}, ${to})`,
      ),
    )
    .returning({ id: children.id });
  return changed.length > 0 ? c.json({ balance: to }) : c.json({ error: 'points_changed' }, 409);
});
