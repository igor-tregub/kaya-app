import { afterEach, beforeEach, vi } from 'vitest';
import type { AppState } from '../../shared/types';
import { makeActivity, makeState } from '../test-fixtures';
import { forgetState, lastState, rememberState, STATE_KEY } from './lastState';

const NOON = new Date(2026, 11, 11, 12).getTime();
const state = makeState({
  balance: 12,
  goal: { name: 'Lego', cost: 30 },
  recent: [
    makeActivity(),
    makeActivity({ id: 'a-2', details: { kind: 'routes', routes: [{ routeTypeId: 'r', name: 'Frog', points: 1, perRoutes: 1, count: 2 }] } }),
  ],
  activityTypes: [
    { id: 'at-climbing', key: 'climbing', name: 'Climbing', emoji: '🧗', kind: 'routes', points: null, routes: [{ id: 'r', name: 'Frog', points: 1, perRoutes: 1, archived: false }] },
  ],
  tree: {
    star: 'comet-star' as AppState['tree']['star'],
    hanging: [{ uid: 'u', kind: 'ornament', ornament: 'bell', size: 'small', x: 0.5, y: 0.5 }],
    tinsel: [null, null, null],
    garland: [null, null, null],
  },
});
const put = (change: object, entry: object = {}) =>
  localStorage.setItem(STATE_KEY, JSON.stringify({ v: 1, at: NOON, state: { ...state, ...change }, ...entry }));

beforeEach(() => localStorage.clear());
afterEach(() => vi.restoreAllMocks());

it('gives back what was remembered, and forgets it', () => {
  expect(lastState()).toBeNull();
  rememberState(state, NOON);
  expect(lastState()).toEqual({ state, at: NOON });
  forgetState();
  expect(lastState()).toBeNull();
});

it('keeps clothes and ornaments this version does not know: the screens leave them out', () => {
  put({ character: { ...state.character, hat: 'hat-of-tomorrow' } });
  expect(lastState()!.state).toMatchObject({ balance: 12, character: { hat: 'hat-of-tomorrow', dress: 'winter-coat' } });
});

it.each<[string, object, object?]>([
  ['another format', {}, { v: 2 }],
  ['no time', {}, { at: 'noon' }],
  ['no balance', { balance: undefined }],
  ['a goal without its cost', { goal: { name: 'Lego' } }],
  ['a broken activity', { recent: [{ ...makeActivity(), details: undefined }] }],
  ['a broken route', { recent: [makeActivity({ details: { kind: 'routes', routes: [null] } as never })] }],
  ['no activity types', { activityTypes: null }],
  ['broken clothes', { character: { hat: 3 } }],
  ['a broken tree', { tree: { star: null, hanging: [null], tinsel: [], garland: [] } }],
  ['no child', { child: null }],
])('takes nothing from a stored state with %s', (_, change, entry) => {
  put(change, entry);
  expect(lastState()).toBeNull();
});

it('does not mind broken text or a storage that is off', () => {
  localStorage.setItem(STATE_KEY, '{"v":1,');
  expect(lastState()).toBeNull();
  for (const method of ['getItem', 'setItem', 'removeItem'] as const) {
    vi.spyOn(Storage.prototype, method).mockImplementation(() => {
      throw new Error('off');
    });
  }
  rememberState(state, NOON);
  expect(lastState()).toBeNull();
  forgetState();
});
