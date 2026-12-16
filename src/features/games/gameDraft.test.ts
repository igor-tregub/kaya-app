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
    draft.write({ base, sent: [], value: work });
    expect(draft.read(base)).toEqual({ value: work, sent: [] });
    expect(draft.read(work)).toBeNull();
    draft.clear();
    expect(draft.read(base)).toBeNull();
  });

  it('belongs to one that was sent without an answer, too', () => {
    draft.write({ base, sent: [work], value: more });
    // It had arrived: that is settled now.
    expect(draft.read(work)).toEqual({ value: more, sent: [] });
    // It had not (yet): keep in mind that it may.
    expect(draft.read(base)).toEqual({ value: more, sent: [work] });
    expect(draft.read(more)).toBeNull();
  });

  it('keeps its place and its form in storage: drafts survive an update of the app', () => {
    const stored = { base, sent: [], [game]: work };
    localStorage.setItem(`kaya.${game}Draft`, JSON.stringify(stored));
    expect(draft.read(base)).toEqual({ value: work, sent: [] });
    draft.write({ base, sent: [], value: work });
    expect(JSON.parse(localStorage.getItem(`kaya.${game}Draft`)!)).toEqual(stored);
  });

  it('never shows up in the other game', () => {
    draft.write({ base, sent: [], value: work });
    draft.writeRestore(base, [work]);
    const other = both.find((one) => one.game !== game)!;
    const otherDraft = gameDraft(other.game) as typeof draft;
    expect(otherDraft.read(other.saved as Tree)).toBeNull();
    expect(otherDraft.readRestore()).toBeNull();
    expect(draft.readRestore()).toMatchObject({ value: base, sent: [work] });
  });

  it.each(['{', 'null', '{}', '[]', JSON.stringify({ base, sent: [], [game]: { star: 'x', hat: 'x' } }), JSON.stringify({ base, [game]: work })])(
    'ignores a broken one: %s',
    (text) => {
      localStorage.setItem(`kaya.${game}Draft`, text);
      localStorage.setItem(`kaya.${game}Restore`, text);
      expect(draft.read(base)).toBeNull();
      expect(draft.readRestore()).toBeNull();
    },
  );

  it('works without storage', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('full');
    });
    expect(() => draft.write({ base, sent: [], value: work })).not.toThrow();
  });
});
