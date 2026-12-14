import { Hono } from 'hono';
import { createActivitySchema } from '../../shared/schemas';
import { isDateAllowed } from '../../shared/dates';
import type { AppEnv } from '../env';
import { parseBody } from '../lib/body';
import { createActivity } from '../services/activities';

export const activitiesRoute = new Hono<AppEnv>();

activitiesRoute.post('/', async (c) => {
  const body = await parseBody(c, createActivitySchema);
  if (!body.ok) return body.response;
  const now = c.get('now')();
  const result = await createActivity(c.env, now, body.data, () => isDateAllowed(body.data.date, new Date(now)));
  if (!result.ok) return c.json({ error: result.error }, 400);
  return c.json(result.activity, result.created ? 201 : 200);
});
