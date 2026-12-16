import type { QueryClient } from '@tanstack/react-query';
import { slots } from '../../shared/catalog';
import type { ActivityDto, ActivityTypeDto, AppState, Character, GoalDto, RouteSnapshot, RouteTypeDto, Tree } from '../../shared/types';

export const STATE_KEY = 'kaya.lastState';
/** Goes up when AppState changes so that an old one would break the screens. */
const VERSION = 1;

// Checked by hand, as zod would make the first download bigger. Ids of clothes and ornaments are not looked up:
// the screens leave out what they don't know, as they do with an answer of the server.
type Fields = Record<string, unknown>;
const isObject = (v: unknown): v is Fields => typeof v === 'object' && v !== null && !Array.isArray(v);
const isListOf = <T>(v: unknown, is: (item: unknown) => item is T): v is T[] => Array.isArray(v) && v.every(is);
const texts = (v: Fields, ...names: string[]) => names.every((name) => typeof v[name] === 'string');
const numbers = (v: Fields, ...names: string[]) => names.every((name) => Number.isFinite(v[name]));
const isTextOrNull = (v: unknown): v is string | null => v === null || typeof v === 'string';

const isGoal = (v: unknown): v is GoalDto => isObject(v) && texts(v, 'name') && numbers(v, 'cost');
const isSnapshot = (v: unknown): v is RouteSnapshot => isObject(v) && texts(v, 'routeTypeId', 'name') && numbers(v, 'points', 'perRoutes', 'count');
const isActivity = (v: unknown): v is ActivityDto =>
  isObject(v) &&
  texts(v, 'id', 'activityTypeId', 'key', 'name', 'emoji', 'date') &&
  numbers(v, 'points', 'createdAt') &&
  isObject(v.details) &&
  (v.details.kind === 'flat' || (v.details.kind === 'routes' && isListOf(v.details.routes, isSnapshot)));
const isRouteType = (v: unknown): v is RouteTypeDto => isObject(v) && texts(v, 'id', 'name') && numbers(v, 'points', 'perRoutes');
const isActivityType = (v: unknown): v is ActivityTypeDto =>
  isObject(v) &&
  texts(v, 'id', 'key', 'name', 'emoji', 'kind') &&
  (v.points === null || numbers(v, 'points')) &&
  isListOf(v.routes, isRouteType);
const isCharacter = (v: unknown): v is Character => isObject(v) && slots.every((slot) => isTextOrNull(v[slot]));
const isHanging = (v: unknown): v is Tree['hanging'][number] => isObject(v) && texts(v, 'uid', 'kind', 'size') && numbers(v, 'x', 'y');
const isTree = (v: unknown): v is Tree =>
  isObject(v) && isTextOrNull(v.star) && isListOf(v.hanging, isHanging) && isListOf(v.tinsel, isTextOrNull) && isListOf(v.garland, isTextOrNull);

const isState = (v: unknown): v is AppState =>
  isObject(v) &&
  isObject(v.child) &&
  numbers(v, 'balance', 'wordsMastered') &&
  (v.goal === null || isGoal(v.goal)) &&
  isListOf(v.recent, isActivity) &&
  isListOf(v.activityTypes, isActivityType) &&
  typeof v.needsDailyQuiz === 'boolean' &&
  typeof v.pinIsSet === 'boolean' &&
  isCharacter(v.character) &&
  isTree(v.tree);

/** `at`: when the server gave it. */
export function rememberState(state: AppState, at: number): void {
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify({ v: VERSION, at, state }));
  } catch {
    // Storage full or off: without internet the app then shows "No internet", as on its very first day.
  }
}

/** Home as last seen. */
export function lastState(): { state: AppState; at: number } | null {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(STATE_KEY) ?? 'null');
    if (!isObject(stored) || stored.v !== VERSION || !numbers(stored, 'at') || !isState(stored.state)) return null;
    return { state: stored.state, at: stored.at as number };
  } catch {
    return null;
  }
}

export function forgetState(): void {
  try {
    localStorage.removeItem(STATE_KEY);
  } catch {
    // Nothing could be stored either.
  }
}

/**
 * Starts the app with home as last seen, and remembers every newer one. It is marked as old as it is, so the fresh
 * state is fetched at once all the same, GameRestorer waits for that one, and QuizProvider sees a new day.
 */
export function keepLastState(client: QueryClient): void {
  const last = lastState();
  if (last) client.setQueryData<AppState>(['state'], last.state, { updatedAt: last.at });
  client.getQueryCache().subscribe((event) => {
    if (event.type !== 'updated' || event.action.type !== 'success' || event.query.queryKey[0] !== 'state') return;
    const { data, dataUpdatedAt } = event.query.state;
    rememberState(data as AppState, dataUpdatedAt);
  });
}
