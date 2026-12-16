import { and, eq } from 'drizzle-orm';
import { Hono } from 'hono';
import { type Character, storeCharacter, validateCharacter } from '../../shared/character';
import { getDb } from '../db/client';
import { children } from '../db/schema';
import type { AppEnv } from '../env';
import { CHILD_ID } from '../services/context';

export const characterRoute = new Hono<AppEnv>();

/** Replaces all her clothes; sending the same ones again changes nothing. */
characterRoute.put('/', async (c) => {
  const result = validateCharacter(await c.req.json<unknown>().catch(() => null));
  if (!result.ok) return c.json({ error: result.error }, 400);
  await getDb(c.env)
    .update(children)
    .set({ characterJson: storeCharacter(result.character) })
    .where(and(eq(children.id, CHILD_ID), eq(children.familyId, c.env.FAMILY_ID)));
  return c.json<Character>(result.character);
});
