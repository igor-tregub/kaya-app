import { env } from 'cloudflare:workers';
import { eq } from 'drizzle-orm';
import { getDb } from './client';
import { activityTypes, children, families, routeTypes } from './schema';

it('seeds the default family, child and point rules', async () => {
  const db = getDb(env);
  const routes = await db.select().from(routeTypes).orderBy(routeTypes.sort);
  expect(routes.map((r) => [r.name, r.points, r.perRoutes])).toEqual([
    ['Squirrel', 1, 3],
    ['Frog', 1, 1],
    ['4a', 1, 1],
    ['4b', 2, 1],
  ]);
  const [english] = await db.select().from(activityTypes).where(eq(activityTypes.key, 'english'));
  expect(english.points).toBe(2);
  const [child] = await db.select().from(children);
  expect(child).toMatchObject({ id: 'child-1', familyId: 'family-1', name: '', spentPoints: 0 });
  expect(JSON.parse(child.characterJson)).toEqual({ name: '', hat: null, glasses: null, dress: null, shoes: null });
  expect(JSON.parse(child.treeJson)).toEqual({ star: null, hanging: [], tinsel: [null, null, null], garland: [null, null, null] });
  const [family] = await db.select().from(families);
  expect(family).toMatchObject({ id: 'family-1', pinHash: null, failedPinCount: 0 });
});

describe('test isolation', () => {
  it('writes data', async () => {
    await getDb(env).update(children).set({ spentPoints: 99 }).where(eq(children.id, 'child-1'));
    const [c] = await getDb(env).select().from(children);
    expect(c.spentPoints).toBe(99);
  });
  it('sees the seeded state again in the next test', async () => {
    const [c] = await getDb(env).select().from(children);
    expect(c.spentPoints).toBe(0);
  });
});
