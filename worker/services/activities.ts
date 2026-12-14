import { and, desc, eq, inArray, lt, or, type SQL } from 'drizzle-orm';
import { isDateAllowed } from '../../shared/dates';
import { activityPoints } from '../../shared/points';
import type { ActivityDetails, ActivityDto, RouteSnapshot } from '../../shared/types';
import { getDb, type Db } from '../db/client';
import { activities, activityTypes, routeTypes } from '../db/schema';
import type { Env } from '../env';
import { CHILD_ID } from './context';

export type ActivityError = 'invalid_activity_type' | 'invalid_route' | 'empty_activity';
export type RouteCount = { routeTypeId: string; count: number };

type ActivityRow = typeof activities.$inferSelect;
type TypeInfo = Pick<typeof activityTypes.$inferSelect, 'id' | 'key' | 'name' | 'emoji' | 'kind' | 'points'>;

const typeColumns = {
  id: activityTypes.id,
  key: activityTypes.key,
  name: activityTypes.name,
  emoji: activityTypes.emoji,
  kind: activityTypes.kind,
  points: activityTypes.points,
};

export const dtoColumns = {
  id: activities.id,
  activityTypeId: activities.activityTypeId,
  key: activityTypes.key,
  name: activityTypes.name,
  emoji: activityTypes.emoji,
  date: activities.date,
  points: activities.points,
  detailsJson: activities.detailsJson,
  createdAt: activities.createdAt,
};

type DtoRow = { [K in keyof typeof dtoColumns]: (typeof dtoColumns)[K]['_']['data'] };

export function toDto({ detailsJson, ...rest }: DtoRow): ActivityDto {
  return { ...rest, details: JSON.parse(detailsJson) as ActivityDetails };
}

/** Newest first: date, then creation time, then id as the final tie-breaker. */
export const activityOrder = [desc(activities.date), desc(activities.createdAt), desc(activities.id)];

export const ownActivity = (env: Pick<Env, 'FAMILY_ID'>) =>
  and(eq(activities.familyId, env.FAMILY_ID), eq(activities.childId, CHILD_ID));

async function findByClientId(db: Db, env: Env, clientId: string): Promise<ActivityDto | null> {
  const [row] = await db
    .select(dtoColumns)
    .from(activities)
    .innerJoin(activityTypes, eq(activityTypes.id, activities.activityTypeId))
    .where(and(ownActivity(env), eq(activities.clientId, clientId)));
  return row ? toDto(row) : null;
}

/** Looks up the submitted routes of an activity type. Returns null if any is unknown, archived or of another type. */
async function currentRoutes(db: Db, env: Env, activityTypeId: string, ids: string[]) {
  if (ids.length === 0) return new Map<string, typeof routeTypes.$inferSelect>();
  const rows = await db
    .select()
    .from(routeTypes)
    .where(
      and(
        eq(routeTypes.familyId, env.FAMILY_ID),
        eq(routeTypes.activityTypeId, activityTypeId),
        eq(routeTypes.archived, 0),
        inArray(routeTypes.id, ids),
      ),
    );
  return rows.length === new Set(ids).size ? new Map(rows.map((r) => [r.id, r])) : null;
}

export type CreateResult = { ok: true; activity: ActivityDto; created: boolean } | { ok: false; error: ActivityError };

/**
 * Records an activity. A repeat of a clientId returns the stored activity before any other
 * check (its date may be outside the window now); otherwise the date must be in the window.
 */
export async function createActivity(
  env: Env,
  now: number,
  input: { clientId: string; activityTypeId: string; date: string; routes?: RouteCount[] },
): Promise<CreateResult | { ok: false; error: 'invalid_date' }> {
  const db = getDb(env);
  const existing = await findByClientId(db, env, input.clientId);
  if (existing) return { ok: true, activity: existing, created: false };
  if (!isDateAllowed(input.date, new Date(now))) return { ok: false, error: 'invalid_date' };

  const [type] = await db
    .select(typeColumns)
    .from(activityTypes)
    .where(and(eq(activityTypes.id, input.activityTypeId), eq(activityTypes.familyId, env.FAMILY_ID)));
  if (!type) return { ok: false, error: 'invalid_activity_type' };

  let details: ActivityDetails;
  if (type.kind === 'routes') {
    const submitted = input.routes ?? [];
    const current = await currentRoutes(db, env, type.id, submitted.map((r) => r.routeTypeId));
    if (!current) return { ok: false, error: 'invalid_route' };
    const lines = snapshotLines(submitted, current);
    if (lines.length === 0) return { ok: false, error: 'empty_activity' };
    details = { kind: 'routes', routes: lines };
  } else {
    details = { kind: 'flat', points: type.points ?? 0 };
  }

  const row = {
    id: crypto.randomUUID(),
    familyId: env.FAMILY_ID,
    childId: CHILD_ID,
    clientId: input.clientId,
    activityTypeId: type.id,
    date: input.date,
    points: activityPoints(details),
    detailsJson: JSON.stringify(details),
    createdAt: now,
    updatedAt: now,
  } satisfies ActivityRow;

  // A racing request with the same clientId hits the unique index and inserts nothing; read the winner back.
  const inserted = await db.insert(activities).values(row).onConflictDoNothing().returning({ id: activities.id });
  if (inserted.length === 0) {
    const winner = await findByClientId(db, env, input.clientId);
    if (winner) return { ok: true, activity: winner, created: false };
    throw new Error('activity insert conflicted but no activity found');
  }
  return { ok: true, activity: toDto({ ...row, ...typeFields(type) }), created: true };
}

const typeFields = (t: TypeInfo) => ({ key: t.key, name: t.name, emoji: t.emoji });

function snapshotLines(submitted: RouteCount[], current: Map<string, typeof routeTypes.$inferSelect>): RouteSnapshot[] {
  return submitted
    .filter((r) => r.count > 0)
    .map((r) => {
      const t = current.get(r.routeTypeId)!;
      return { routeTypeId: t.id, name: t.name, points: t.points, perRoutes: t.perRoutes, count: r.count };
    });
}

export type PageCursor = { date: string; createdAt: number; id: string };

export function encodeCursor(c: PageCursor): string {
  return btoa(JSON.stringify([c.date, c.createdAt, c.id])).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}

export function decodeCursor(text: string): PageCursor | null {
  try {
    const padded = text.replaceAll('-', '+').replaceAll('_', '/');
    const value: unknown = JSON.parse(atob(padded));
    if (!Array.isArray(value) || value.length !== 3) return null;
    const [date, createdAt, id] = value as unknown[];
    if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
    if (typeof createdAt !== 'number' || !Number.isSafeInteger(createdAt)) return null;
    if (typeof id !== 'string' || id.length === 0) return null;
    return { date, createdAt, id };
  } catch {
    return null;
  }
}

export async function listActivities(env: Env, limit: number, cursor: PageCursor | null) {
  const after: SQL | undefined = cursor
    ? or(
        lt(activities.date, cursor.date),
        and(eq(activities.date, cursor.date), lt(activities.createdAt, cursor.createdAt)),
        and(eq(activities.date, cursor.date), eq(activities.createdAt, cursor.createdAt), lt(activities.id, cursor.id)),
      )
    : undefined;
  const rows = await getDb(env)
    .select(dtoColumns)
    .from(activities)
    .innerJoin(activityTypes, eq(activityTypes.id, activities.activityTypeId))
    .where(and(ownActivity(env), after))
    .orderBy(...activityOrder)
    .limit(limit + 1);
  const page = rows.slice(0, limit);
  const last = page[page.length - 1];
  const nextCursor =
    rows.length > limit && last ? encodeCursor({ date: last.date, createdAt: last.createdAt, id: last.id }) : null;
  return { items: page.map(toDto), nextCursor };
}

export type UpdateResult =
  | { ok: true; activity: ActivityDto }
  | { ok: false; error: 'not_found' | 'invalid_route' | 'empty_activity' };

/** Applies a father edit. Route counts are priced with the stored snapshot's rates and names. */
export async function updateActivity(
  env: Env,
  now: number,
  id: string,
  input: { date?: string; routes?: RouteCount[] },
): Promise<UpdateResult> {
  const db = getDb(env);
  const [row] = await db
    .select(dtoColumns)
    .from(activities)
    .innerJoin(activityTypes, eq(activityTypes.id, activities.activityTypeId))
    .where(and(ownActivity(env), eq(activities.id, id)));
  if (!row) return { ok: false, error: 'not_found' };
  const current = toDto(row);

  let details = current.details;
  if (input.routes && details.kind === 'routes') {
    const counts = new Map(input.routes.map((r) => [r.routeTypeId, r.count]));
    const inSnapshot = new Set(details.routes.map((r) => r.routeTypeId));
    const added = input.routes.filter((r) => !inSnapshot.has(r.routeTypeId));
    const fresh = await currentRoutes(db, env, current.activityTypeId, added.map((r) => r.routeTypeId));
    if (!fresh) return { ok: false, error: 'invalid_route' };
    const kept = details.routes.map((r) => ({ ...r, count: counts.get(r.routeTypeId) ?? 0 }));
    const lines = [...kept, ...snapshotLines(added, fresh)].filter((r) => r.count > 0);
    if (lines.length === 0) return { ok: false, error: 'empty_activity' };
    details = { kind: 'routes', routes: lines };
  }

  // Write only what was sent: a date-only edit must not rewrite points or details.
  const routesChanged = input.routes !== undefined && details.kind === 'routes';
  const next = {
    date: input.date ?? current.date,
    details,
    points: routesChanged ? activityPoints(details) : current.points,
  };
  const updated = await db
    .update(activities)
    .set({
      updatedAt: now,
      ...(input.date !== undefined && { date: input.date }),
      ...(routesChanged && { points: next.points, detailsJson: JSON.stringify(next.details) }),
    })
    .where(and(ownActivity(env), eq(activities.id, id)))
    .returning({ id: activities.id });
  if (updated.length === 0) return { ok: false, error: 'not_found' };
  return { ok: true, activity: { ...current, ...next } };
}

export async function deleteActivity(env: Env, id: string): Promise<void> {
  await getDb(env).delete(activities).where(and(ownActivity(env), eq(activities.id, id)));
}

