import { env } from 'cloudflare:workers';
import { eq } from 'drizzle-orm';
import { restoreDatabase, snapshotDatabase } from '../test/reset';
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
  it('restoreDatabase puts the seeded state back after changes and deletions', async () => {
    const snapshot = await snapshotDatabase();
    const db = getDb(env);
    await db.update(children).set({ spentPoints: 99 }).where(eq(children.id, 'child-1'));
    await db.delete(routeTypes);
    await restoreDatabase(snapshot);
    const [c] = await db.select().from(children);
    expect(c.spentPoints).toBe(0);
    expect(await db.select().from(routeTypes)).toHaveLength(4);
  });

  // Two tests on purpose: the second only means something if the first really wrote.
  let dirtied = false;
  it('leaves changes behind for the next test (writer)', async () => {
    await getDb(env).update(children).set({ spentPoints: 99 }).where(eq(children.id, 'child-1'));
    dirtied = true;
  });
  it('beforeEach restored the seed after the writer ran', async ({ skip }) => {
    skip(!dirtied);
    const [c] = await getDb(env).select().from(children);
    expect(c.spentPoints).toBe(0);
  });
});
