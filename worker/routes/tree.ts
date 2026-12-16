import { and, eq } from 'drizzle-orm';
import { Hono } from 'hono';
import { type Tree, validateTree } from '../../shared/tree';
import { getDb } from '../db/client';
import { children } from '../db/schema';
import type { AppEnv } from '../env';
import { CHILD_ID } from '../services/context';

export const treeRoute = new Hono<AppEnv>();

/** Replaces the whole tree; sending the same one again changes nothing. */
treeRoute.put('/', async (c) => {
  const result = validateTree(await c.req.json<unknown>().catch(() => null));
  if (!result.ok) return c.json({ error: result.error }, 400);
  await getDb(c.env)
    .update(children)
    .set({ treeJson: JSON.stringify(result.tree) })
    .where(and(eq(children.id, CHILD_ID), eq(children.familyId, c.env.FAMILY_ID)));
  return c.json<Tree>(result.tree);
});
