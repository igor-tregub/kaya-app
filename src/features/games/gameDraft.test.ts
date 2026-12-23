import { afterEach, beforeEach, vi } from 'vitest';
import { type Character, STARTER_OUTFIT } from '../../../shared/character';
import { EMPTY_TREE, type Tree } from '../../../shared/tree';
import { gameDraft } from './gameDraft';

const starred: Tree = { ...EMPTY_TREE, star: 'gold-star' };
const crowned: Character = { ...STARTER_OUTFIT, hat: 'crown' };
const both = [
  { game: 'tree', saved: EMPTY_TREE, changed: starred, later: { ...starred, garland: ['garland-red', null, null] } as Tree },
  { game: 'character', saved: STARTER_OUTFIT, changed: crowned, later: { ...crowned, shoes: null } },
] as const;

beforeEach(() => localStorage.clear());
afterEach(() => vi.restoreAllMocks());

describe.each(both)('the draft of the $game', ({ game, saved, changed, later }) => {
  // One type for both, as far as these tests go.
  const draft = gameDraft(game) as ReturnType<typeof gameDraft<'tree'>>;
  const [base, work, more] = [saved, changed, later] as Tree[] as [Tree, Tree, Tree];

  it('gives back what was written, for the same saved one only', () => {
    expect(draft.read(base)).toBeNull();
    draft.write({ base, value: work });
    expect(draft.read(base)).toEqual({ value: work });
    expect(draft.read(work)).toBeNull();
    draft.clear();
    expect(draft.read(base)).toBeNull();
  });

  it('a draft of the version before still opens, also on one it had sent', () => {
    localStorage.setItem(`kaya.${game}Draft`, JSON.stringify({ base, sent: [work], [game]: more }));
    localStorage.setItem(`kaya.${game}Restore`, JSON.stringify({ [game]: base, sent: [work], at: 1 }));
    expect(draft.read(work)).toEqual({ value: more });
    expect(draft.read(base)).toEqual({ value: more });
    expect(draft.read(more)).toBeNull();
    expect(localStorage.getItem(`kaya.${game}Restore`)).toBeNull();
  });

  it('keeps its place and its form in storage: drafts survive an update of the app', () => {
    const stored = { base, [game]: work };
    localStorage.setItem(`kaya.${game}Draft`, JSON.stringify(stored));
    expect(draft.read(base)).toEqual({ value: work });
    draft.write({ base, value: work });
    expect(JSON.parse(localStorage.getItem(`kaya.${game}Draft`)!)).toEqual(stored);
  });

  it('never shows up in the other game', () => {
    draft.write({ base, value: work });
    const other = both.find((one) => one.game !== game)!;
    const otherDraft = gameDraft(other.game) as typeof draft;
    expect(otherDraft.read(other.saved as Tree)).toBeNull();
  });

  it.each(['{', 'null', '{}', '[]', JSON.stringify({ base, [game]: { star: 'x', hat: 'x' } })])(
    'ignores a broken one: %s',
    (text) => {
      localStorage.setItem(`kaya.${game}Draft`, text);
      expect(draft.read(base)).toBeNull();
    },
  );

  it('works without storage', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('full');
    });
    expect(() => draft.write({ base, value: work })).not.toThrow();
  });
});
