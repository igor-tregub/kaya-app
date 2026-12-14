import { and, eq, sql } from 'drizzle-orm';
import { Hono } from 'hono';
import { flatPointsSchema, routeTypeBodySchema } from '../../shared/schemas';
import { getDb } from '../db/client';
import { activityTypes, routeTypes } from '../db/schema';
import type { AppEnv } from '../env';
import { parseBody } from '../lib/body';
import { requireFather } from '../middleware/father';
import { toActivityTypeDto, toRouteTypeDto } from '../services/activity-types';

export const activityTypesRoute = new Hono<AppEnv>();
activityTypesRoute.use('*', requireFather);

const ownType = (env: AppEnv['Bindings'], id: string) =>
  and(eq(activityTypes.id, id), eq(activityTypes.familyId, env.FAMILY_ID));

activityTypesRoute.put('/:id', async (c) => {
  const body = await parseBody(c, flatPointsSchema);
  if (!body.ok) return body.response;
  const db = getDb(c.env);
  const id = c.req.param('id');
  const [type] = await db.select().from(activityTypes).where(ownType(c.env, id));
  if (!type) return c.json({ error: 'not_found' }, 404);
  if (type.kind !== 'flat') return c.json({ error: 'not_flat' }, 400);
  const [updated] = await db
    .update(activityTypes)
    .set({ points: body.data.points })
    .where(and(ownType(c.env, id), eq(activityTypes.kind, 'flat')))
    .returning();
  if (!updated) return c.json({ error: 'not_found' }, 404);
  return c.json(toActivityTypeDto(updated, []));
});

export const routeTypesRoute = new Hono<AppEnv>();
routeTypesRoute.use('*', requireFather);

const ownRoute = (env: AppEnv['Bindings'], id: string) =>
  and(eq(routeTypes.id, id), eq(routeTypes.familyId, env.FAMILY_ID));

routeTypesRoute.post('/', async (c) => {
  const body = await parseBody(c, routeTypeBodySchema);
  if (!body.ok) return body.response;
  const { activityTypeId, name, points, perRoutes } = body.data;
  const db = getDb(c.env);
  const [type] = await db.select().from(activityTypes).where(ownType(c.env, activityTypeId));
  if (!type) return c.json({ error: 'not_found' }, 404);
  if (type.kind !== 'routes') return c.json({ error: 'not_routes' }, 400);
  // The sort is computed inside the insert, so two additions cannot get the same number.
  const [row] = await db
    .insert(routeTypes)
    .values({
      id: crypto.randomUUID(),
      familyId: c.env.FAMILY_ID,
      activityTypeId,
      name,
      points,
      perRoutes,
      sort: sql`(select coalesce(max(${routeTypes.sort}), 0) + 1 from ${routeTypes} where ${routeTypes.familyId} = ${c.env.FAMILY_ID} and ${routeTypes.activityTypeId} = ${activityTypeId})`,
    })
    .returning();
  return c.json(toRouteTypeDto(row!), 201);
});

routeTypesRoute.put('/:id', async (c) => {
  const body = await parseBody(c, routeTypeBodySchema);
  if (!body.ok) return body.response;
  const { activityTypeId, name, points, perRoutes } = body.data;
  const db = getDb(c.env);
  const id = c.req.param('id');
  const live = and(ownRoute(c.env, id), eq(routeTypes.archived, 0));
  const [route] = await db.select().from(routeTypes).where(live);
  if (!route) return c.json({ error: 'not_found' }, 404);
  if (route.activityTypeId !== activityTypeId) return c.json({ error: 'invalid_route' }, 400);
  const [updated] = await db.update(routeTypes).set({ name, points, perRoutes }).where(live).returning();
  if (!updated) return c.json({ error: 'not_found' }, 404);
  return c.json(toRouteTypeDto(updated));
});

routeTypesRoute.delete('/:id', async (c) => {
  await getDb(c.env).update(routeTypes).set({ archived: 1 }).where(ownRoute(c.env, c.req.param('id')));
  return c.body(null, 204);
});
