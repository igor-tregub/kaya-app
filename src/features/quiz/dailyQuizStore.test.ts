import { afterEach, beforeEach, vi } from 'vitest';
import { ApiError, OfflineError } from '../../lib/api';
import { createDailyQuizStore, DAILY_QUIZ_KEY } from './dailyQuizStore';

const DAY = '2026-12-11';
const NEXT = '2026-12-12';
let today = DAY;
const complete = vi.fn<(date: string) => Promise<void>>();
const create = () => createDailyQuizStore({ complete, today: () => today });
const settle = () => new Promise((resolve) => setTimeout(resolve));

beforeEach(() => {
  today = DAY;
  localStorage.clear();
  complete.mockReset();
  complete.mockResolvedValue(undefined);
});
afterEach(() => vi.restoreAllMocks());

it('keeps the lit bulbs of today across a restart, and forgets them the next day', () => {
  create().setLit(4);
  const store = create();
  expect(store.lit(DAY)).toBe(4);
  expect(store.lit(NEXT)).toBe(0);
  expect(store.isDone(DAY)).toBe(false);
});

it('tells the server once that the day is done', async () => {
  const store = create();
  store.finish();
  store.resend();
  expect(store.isDone(DAY)).toBe(true);
  expect(store.isDone(NEXT)).toBe(false);
  await settle();
  store.resend();
  create().resend();
  expect(complete).toHaveBeenCalledExactlyOnceWith(DAY);
});

it('keeps "done" until the server has confirmed it, with its own date', async () => {
  complete.mockRejectedValueOnce(new OfflineError());
  create().finish();
  await settle();
  today = NEXT;
  const store = create();
  expect(store.isDone(DAY)).toBe(true);
  store.resend();
  await settle();
  store.resend();
  expect(complete.mock.calls).toEqual([[DAY], [DAY]]);
});

it('stops sending a date the server refuses', async () => {
  complete.mockRejectedValue(new ApiError(400, 'invalid_date'));
  const store = create();
  store.finish();
  await settle();
  store.resend();
  expect(complete).toHaveBeenCalledTimes(1);
  expect(store.isDone(DAY)).toBe(true);
});

it.each(['nonsense', '{}', 'null', '{"date":"2026-12-11","lit":"4","done":false,"sent":false}'])(
  'treats broken storage as not started: %s',
  (text) => {
    localStorage.setItem(DAILY_QUIZ_KEY, text);
    const store = create();
    expect(store.lit(DAY)).toBe(0);
    expect(store.isDone(DAY)).toBe(false);
  },
);

it('works in memory when storage is blocked', () => {
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new Error('blocked');
  });
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('blocked');
  });
  const store = create();
  store.setLit(2);
  expect(store.lit(DAY)).toBe(2);
  store.finish();
  expect(store.isDone(DAY)).toBe(true);
});
