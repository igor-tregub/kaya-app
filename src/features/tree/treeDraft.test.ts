import { afterEach, beforeEach, vi } from 'vitest';
import { EMPTY_TREE, type Tree } from '../../../shared/tree';
import { clearDraft, readDraft, writeDraft } from './treeDraft';

const starred: Tree = { ...EMPTY_TREE, star: 'gold-star' };
beforeEach(() => localStorage.clear());
afterEach(() => vi.restoreAllMocks());

it('gives back what was written, for the same saved tree only', () => {
  expect(readDraft(EMPTY_TREE)).toBeNull();
  writeDraft({ base: EMPTY_TREE, sent: [], tree: starred });
  expect(readDraft(EMPTY_TREE)).toEqual({ tree: starred, sent: [] });
  expect(readDraft(starred)).toBeNull();
  clearDraft();
  expect(readDraft(EMPTY_TREE)).toBeNull();
});

it('belongs to a tree that was sent without an answer, too', () => {
  const later: Tree = { ...starred, garland: ['garland-red', null, null] };
  writeDraft({ base: EMPTY_TREE, sent: [starred], tree: later });
  // It had arrived: that is settled now.
  expect(readDraft(starred)).toEqual({ tree: later, sent: [] });
  // It had not (yet): keep in mind that it may.
  expect(readDraft(EMPTY_TREE)).toEqual({ tree: later, sent: [starred] });
  expect(readDraft(later)).toBeNull();
});

it.each(['{', 'null', '{}', JSON.stringify({ base: EMPTY_TREE, tree: { star: 'x' } })])('ignores a broken draft: %s', (text) => {
  localStorage.setItem('kaya.treeDraft', text);
  expect(readDraft(EMPTY_TREE)).toBeNull();
});

it('works without storage', () => {
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('full');
  });
  expect(() => writeDraft({ base: EMPTY_TREE, sent: [], tree: starred })).not.toThrow();
});
