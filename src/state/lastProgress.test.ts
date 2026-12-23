import { afterEach, beforeEach, vi } from 'vitest';
import type { WordProgress } from '../../shared/quiz';
import { lastProgress, PROGRESS_KEY, rememberProgress } from './lastProgress';

const dog: WordProgress = { wordId: 'dog', streak: 3, correctCount: 3, wrongCount: 0, masteredAt: 5 };

beforeEach(() => localStorage.clear());
afterEach(() => vi.restoreAllMocks());

it('gives back what was remembered', () => {
  expect(lastProgress()).toBeNull();
  rememberProgress([dog]);
  expect(lastProgress()).toEqual([dog]);
});

it.each(['{', 'null', JSON.stringify({ v: 2, progress: [dog] }), JSON.stringify({ v: 1, progress: 'dog' })])(
  'forgets a broken one: %s',
  (text) => {
    localStorage.setItem(PROGRESS_KEY, text);
    expect(lastProgress()).toBeNull();
  },
);

it('leaves out a broken word and keeps the rest', () => {
  localStorage.setItem(PROGRESS_KEY, JSON.stringify({ v: 1, progress: [{ wordId: 'cat', streak: 'x' }, dog] }));
  expect(lastProgress()).toEqual([dog]);
});

it('works without storage', () => {
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('off');
  });
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new Error('off');
  });
  expect(() => rememberProgress([dog])).not.toThrow();
  expect(lastProgress()).toBeNull();
});
