import type { Context } from 'hono';
import type { z } from 'zod';

type Parsed<T> = { ok: true; data: T } | { ok: false; response: Response };

/**
 * Parses the JSON body with a zod schema. On failure `response` is
 * 400 { error: 'invalid_body' } and the handler should return it as is:
 *   const body = await parseBody(c, schema);
 *   if (!body.ok) return body.response;
 */
export async function parseBody<S extends z.ZodType>(c: Context, schema: S): Promise<Parsed<z.output<S>>> {
  let raw: unknown;
  try {
    raw = await c.req.json();
  } catch {
    return { ok: false, response: c.json({ error: 'invalid_body' }, 400) };
  }
  const result = schema.safeParse(raw);
  if (!result.success) return { ok: false, response: c.json({ error: 'invalid_body' }, 400) };
  return { ok: true, data: result.data };
}
