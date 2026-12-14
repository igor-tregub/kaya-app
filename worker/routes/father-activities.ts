import { Hono } from 'hono';
import { utcDayOffset } from '../../shared/dates';
import { updateActivitySchema } from '../../shared/schemas';
import type { AppEnv } from '../env';
import { parseBody } from '../lib/body';
import { requireFather } from '../middleware/father';
import { decodeCursor, deleteActivity, listActivities, updateActivity } from '../services/activities';

export const fatherActivities = new Hono<AppEnv>();
fatherActivities.use('*', requireFather);

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 50;

fatherActivities.get('/', async (c) => {
  const rawLimit = Number.parseInt(c.req.query('limit') ?? '', 10);
  const limit = Number.isNaN(rawLimit) ? DEFAULT_LIMIT : Math.min(MAX_LIMIT, Math.max(1, rawLimit));
  const rawCursor = c.req.query('cursor');
  const cursor = rawCursor === undefined || rawCursor === '' ? null : decodeCursor(rawCursor);
  if (rawCursor && !cursor) return c.json({ error: 'invalid_cursor' }, 400);
  return c.json(await listActivities(c.env, limit, cursor));
});

fatherActivities.put('/:id', async (c) => {
  const body = await parseBody(c, updateActivitySchema);
  if (!body.ok) return body.response;
  const now = c.get('now')();
  // Old records stay editable, so there is no lower limit; only the future is capped.
  if (body.data.date !== undefined) {
    const offset = utcDayOffset(body.data.date, new Date(now));
    if (offset === null || offset > 1) return c.json({ error: 'invalid_date' }, 400);
  }
  const result = await updateActivity(c.env, now, c.req.param('id'), body.data);
  if (!result.ok) return c.json({ error: result.error }, result.error === 'not_found' ? 404 : 400);
  return c.json(result.activity);
});

fatherActivities.delete('/:id', async (c) => {
  await deleteActivity(c.env, c.req.param('id'));
  return c.body(null, 204);
});
