import { createActivitySchema, flatPointsSchema, goalSchema, pinSchema, routeTypeSchema, updateActivitySchema } from './schemas';

const id = '123e4567-e89b-42d3-a456-426614174000';
const base = { clientId: id, activityTypeId: 'climbing', date: '2026-12-11' };

describe('createActivitySchema', () => {
  it('accepts a flat activity and a routes activity', () => {
    expect(createActivitySchema.safeParse(base).success).toBe(true);
    expect(createActivitySchema.safeParse({ ...base, routes: [{ routeTypeId: 'a', count: 3 }] }).success).toBe(true);
  });
  it('requires uuid clientId and date shape', () => {
    expect(createActivitySchema.safeParse({ ...base, clientId: 'x' }).success).toBe(false);
    expect(createActivitySchema.safeParse({ ...base, date: '11-12-2026' }).success).toBe(false);
    expect(createActivitySchema.safeParse({ ...base, date: '2026-12-11T00:00' }).success).toBe(false);
  });
  it('limits count to integers 0..30', () => {
    const ok = (count: number) => createActivitySchema.safeParse({ ...base, routes: [{ routeTypeId: 'a', count }] }).success;
    expect(ok(0)).toBe(true);
    expect(ok(30)).toBe(true);
    expect(ok(31)).toBe(false);
    expect(ok(-1)).toBe(false);
    expect(ok(1.5)).toBe(false);
  });
  it('rejects a route type listed twice', () => {
    const routes = [{ routeTypeId: 'a', count: 1 }, { routeTypeId: 'b', count: 1 }, { routeTypeId: 'a', count: 2 }];
    expect(createActivitySchema.safeParse({ ...base, routes }).success).toBe(false);
  });
});

describe('updateActivitySchema', () => {
  it('accepts partial updates', () => {
    expect(updateActivitySchema.safeParse({}).success).toBe(true);
    expect(updateActivitySchema.safeParse({ date: '2026-12-10' }).success).toBe(true);
    expect(updateActivitySchema.safeParse({ routes: [{ routeTypeId: 'a', count: 30 }] }).success).toBe(true);
  });
  it('validates date, count and duplicates', () => {
    expect(updateActivitySchema.safeParse({ date: 'x' }).success).toBe(false);
    expect(updateActivitySchema.safeParse({ routes: [{ routeTypeId: 'a', count: 31 }] }).success).toBe(false);
    expect(updateActivitySchema.safeParse({ routes: [{ routeTypeId: 'a', count: 1 }, { routeTypeId: 'a', count: 1 }] }).success).toBe(false);
  });

  it('allows at most 50 routes', () => {
    const routes = (n: number) => Array.from({ length: n }, (_, i) => ({ routeTypeId: `r${i}`, count: 1 }));
    expect(updateActivitySchema.safeParse({ routes: routes(50) }).success).toBe(true);
    expect(updateActivitySchema.safeParse({ routes: routes(51) }).success).toBe(false);
  });
});

describe('goalSchema', () => {
  it('trims the name', () => {
    expect(goalSchema.parse({ name: '  Lego  ', cost: 30 })).toEqual({ name: 'Lego', cost: 30 });
  });
  it('rejects blank, too long, and bad cost', () => {
    expect(goalSchema.safeParse({ name: '   ', cost: 30 }).success).toBe(false);
    expect(goalSchema.safeParse({ name: 'a'.repeat(61), cost: 30 }).success).toBe(false);
    expect(goalSchema.safeParse({ name: 'a'.repeat(60), cost: 30 }).success).toBe(true);
    expect(goalSchema.safeParse({ name: 'Lego', cost: 0 }).success).toBe(false);
    expect(goalSchema.safeParse({ name: 'Lego', cost: 10000 }).success).toBe(true);
    expect(goalSchema.safeParse({ name: 'Lego', cost: 10001 }).success).toBe(false);
    expect(goalSchema.safeParse({ name: 'Lego', cost: 2.5 }).success).toBe(false);
  });
});

describe('routeTypeSchema and flatPointsSchema', () => {
  it('bounds values', () => {
    expect(routeTypeSchema.safeParse({ name: 'Squirrel', points: 1, perRoutes: 3 }).success).toBe(true);
    expect(routeTypeSchema.safeParse({ name: '', points: 1, perRoutes: 3 }).success).toBe(false);
    expect(routeTypeSchema.safeParse({ name: ' '.repeat(5) + 'a', points: 1, perRoutes: 3 }).success).toBe(true);
    expect(routeTypeSchema.safeParse({ name: '   ', points: 1, perRoutes: 3 }).success).toBe(false);
    expect(routeTypeSchema.parse({ name: ' 4c ', points: 1, perRoutes: 3 }).name).toBe('4c');
    expect(routeTypeSchema.safeParse({ name: 'a'.repeat(21), points: 1, perRoutes: 3 }).success).toBe(false);
    expect(routeTypeSchema.safeParse({ name: 'a', points: 0, perRoutes: 3 }).success).toBe(false);
    expect(routeTypeSchema.safeParse({ name: 'a', points: 11, perRoutes: 3 }).success).toBe(false);
    expect(routeTypeSchema.safeParse({ name: 'a', points: 1, perRoutes: 0 }).success).toBe(false);
    expect(routeTypeSchema.safeParse({ name: 'a', points: 1, perRoutes: 11 }).success).toBe(false);
    expect(flatPointsSchema.safeParse({ points: 0 }).success).toBe(true);
    expect(flatPointsSchema.safeParse({ points: 20 }).success).toBe(true);
    expect(flatPointsSchema.safeParse({ points: 21 }).success).toBe(false);
    expect(flatPointsSchema.safeParse({ points: -1 }).success).toBe(false);
  });
});

describe('pinSchema', () => {
  it('requires exactly 4 digits', () => {
    expect(pinSchema.safeParse({ pin: '1234' }).success).toBe(true);
    for (const bad of ['123', '12345', 'abcd', '12 4', '', '١٢٣٤']) expect(pinSchema.safeParse({ pin: bad }).success).toBe(false);
    expect(pinSchema.safeParse({ pin: 1234 }).success).toBe(false);
  });
});
