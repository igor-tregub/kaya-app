import type { RouteSnapshot } from '../../../shared/types';
import { makeActivity } from '../../test-fixtures';
import { describeActivity } from './describeActivity';

const route = (name: string, count: number): RouteSnapshot => ({
  routeTypeId: `rt-${name}`,
  name,
  points: 1,
  perRoutes: 1,
  count,
});
const climbing = (...routes: RouteSnapshot[]) =>
  makeActivity({ key: 'climbing', name: 'Climbing', emoji: '🧗', details: { kind: 'routes', routes } });

it('names a flat activity', () => {
  expect(describeActivity(makeActivity())).toBe('English');
});

it('lists the climbed routes and omits zero counts', () => {
  expect(describeActivity(climbing(route('Squirrel', 0), route('Frog', 2), route('4a', 0), route('4b', 1)))).toBe(
    'Climbing: 2× Frog, 1× 4b',
  );
});

it('is just the name when every count is zero', () => {
  expect(describeActivity(climbing(route('Frog', 0)))).toBe('Climbing');
});
