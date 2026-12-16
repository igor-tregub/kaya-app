import { afterEach, beforeEach, vi } from 'vitest';
import { EMPTY_TREE, type Tree } from '../../../shared/tree';
import { clearDraft, readDraft, writeDraft } from './treeDraft';

const starred: Tree = { ...EMPTY_TREE, star: 'gold-star' };
beforeEach(() => localStorage.clear());
afterEach(() => vi.restoreAllMocks());

it('gives back what was written, for the same saved tree only', () => {
  expect(readDraft(EMPTY_TREE)).toBeNull();
  writeDraft(EMPTY_TREE, starred);
  expect(readDraft(EMPTY_TREE)).toEqual(starred);
  expect(readDraft(starred)).toBeNull();
  clearDraft();
  expect(readDraft(EMPTY_TREE)).toBeNull();
});

it.each(['{', 'null', '{}', JSON.stringify({ base: EMPTY_TREE, tree: { star: 'x' } })])('ignores a broken draft: %s', (text) => {
  localStorage.setItem('kaya.treeDraft', text);
  expect(readDraft(EMPTY_TREE)).toBeNull();
});

it('works without storage', () => {
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('full');
  });
  expect(() => writeDraft(EMPTY_TREE, starred)).not.toThrow();
});
