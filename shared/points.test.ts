import { activityPoints, routeLinePoints } from './points';

const sq = (count: number) => ({ routeTypeId: 'sq', name: 'Squirrel', points: 1, perRoutes: 3, count });

describe('activityPoints', () => {
  it('floors per route line', () => {
    expect(activityPoints({ kind: 'routes', routes: [sq(3)] })).toBe(1);
    expect(activityPoints({ kind: 'routes', routes: [sq(4)] })).toBe(1); // remainder dropped
    expect(activityPoints({ kind: 'routes', routes: [sq(2)] })).toBe(0);
  });
  it('sums route lines', () => {
    expect(
      activityPoints({
        kind: 'routes',
        routes: [sq(6), { routeTypeId: 'b', name: '4b', points: 2, perRoutes: 1, count: 2 }],
      }),
    ).toBe(6);
  });
  it('does not pool remainders across lines', () => {
    expect(activityPoints({ kind: 'routes', routes: [sq(2), sq(2)] })).toBe(0);
  });
  it('returns flat points and 0 for no routes', () => {
    expect(activityPoints({ kind: 'flat', points: 2 })).toBe(2);
    expect(activityPoints({ kind: 'routes', routes: [] })).toBe(0);
  });
  it('routeLinePoints of one line', () => {
    expect(routeLinePoints(sq(7))).toBe(2);
  });
});
