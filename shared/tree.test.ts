import { encodePaint, MAX_PAINT_CHARS, PAINT_PIXELS } from './paint';
import { labelOf } from './catalog';
import { EMPTY_TREE, freeSpot, FREE_SPOTS, type HangingItem, isInsideTree, knownTree, type Tree, TREE_LIMITS, TREE_OUTLINE, validateTree } from './tree';

const layer = (color = 0) => new Uint8Array(PAINT_PIXELS).fill(color);
const bell = (uid: string, x = 0.5, y = 0.5): HangingItem => ({ uid, kind: 'ornament', ornament: 'bell', size: 'large', x, y });
const bubble = (paint: string | null): HangingItem => ({ uid: 'b', kind: 'bubble', pattern: 'stripes', paint, size: 'small', x: 0.5, y: 0.5 });
const bells = (n: number) => Array.from({ length: n }, (_, i) => bell(`u${i}`));
const treeWith = (...hanging: HangingItem[]): Tree => ({ ...EMPTY_TREE, hanging });
const errorOf = (tree: unknown) => {
  const result = validateTree(tree);
  return result.ok ? null : result.error;
};

it('names items in plain English', () => {
  expect(['tinsel-gold-red', 'garland-warm-white', 'candy-cane', 'gold-star'].map(labelOf)).toEqual([
    'gold red', 'warm white', 'candy cane', 'gold star',
  ]);
});

describe('the outline', () => {
  it('is symmetric and 40 units deeper than the branches', () => {
    expect(TREE_OUTLINE).toHaveLength(21);
    for (const p of TREE_OUTLINE) expect(TREE_OUTLINE).toContainEqual({ x: 1000 - p.x, y: p.y });
  });

  it.each([[0.5, 0.5], [0.64, 0.35], [0.74, 0.675], [0.26, 0.675]])('has (%d, %d) inside', (x, y) => {
    expect(isInsideTree(x, y)).toBe(true);
  });

  it.each([[0.02, 0.1], [0.7, 0.4], [0.3, 0.4], [0.5, 0.85], [0.5, 0.09], [-1, 0.5], [NaN, 0.5]])('has (%d, %d) outside', (x, y) => {
    expect(isInsideTree(x, y)).toBe(false);
  });
});

describe('freeSpot', () => {
  it('is always inside, apart from what hangs there, and fills the whole tree', () => {
    let tree = EMPTY_TREE;
    for (let i = 0; i < TREE_LIMITS.hanging; i++) {
      const { x, y } = freeSpot(tree);
      expect(isInsideTree(x, y)).toBe(true);
      for (const item of tree.hanging) expect(Math.hypot((item.x - x) * 1000, (item.y - y) * 1200)).toBeGreaterThan(60);
      tree = treeWith(...tree.hanging, bell(`u${i}`, x, y));
    }
  });

  it('starts in the middle', () => {
    expect(freeSpot(EMPTY_TREE)).toEqual(FREE_SPOTS[0]);
    expect(FREE_SPOTS[0]).toEqual({ x: 0.5, y: 0.4 });
  });
});

describe('validateTree', () => {
  it('accepts the empty tree and a full one, and drops fields it does not know', () => {
    expect(validateTree(EMPTY_TREE)).toEqual({ ok: true, tree: EMPTY_TREE });
    const tree: Tree = {
      star: 'gold-star',
      hanging: [bubble(encodePaint([layer(1), layer(12)])), ...bells(29)],
      tinsel: ['tinsel-gold', null, 'tinsel-multicolor'],
      garland: [null, 'garland-candy', null],
    };
    expect(validateTree(tree)).toEqual({ ok: true, tree });
    expect(validateTree({ ...tree, extra: 1, hanging: [{ ...bell('a'), extra: 1 }] })).toEqual({
      ok: true, tree: { ...tree, hanging: [bell('a')] },
    });
  });

  it('allows 30 hanging items, not 31', () => {
    expect(errorOf(treeWith(...bells(30)))).toBeNull();
    expect(errorOf(treeWith(...bells(31)))).toBe('too_many_ornaments');
  });

  it.each([
    ['one layer too few', encodePaint([layer()])],
    ['one layer too many', encodePaint([layer(), layer(), layer()])],
    ['not a painting', 'hello'],
    ['over 16 KB', 'A'.repeat(MAX_PAINT_CHARS + 4)],
  ])('refuses a painting: %s', (_name, paint) => {
    expect(errorOf(treeWith(bubble(paint)))).toBe('invalid_paint');
  });

  it.each<[string, unknown, string]>([
    ['star', { ...EMPTY_TREE, star: 'black-star' }, 'unknown_item'],
    ['tinsel', { ...EMPTY_TREE, tinsel: ['tinsel-mud', null, null] }, 'unknown_item'],
    ['lights', { ...EMPTY_TREE, garland: [null, null, 'tinsel-gold'] }, 'unknown_item'],
    ['ornament', treeWith({ ...bell('a'), ornament: 'shoe' } as never), 'unknown_item'],
    ['pattern', treeWith({ ...bubble(null), pattern: 'toString' } as never), 'unknown_item'],
    ['hook outside', treeWith(bell('a', 0.02, 0.1)), 'outside_tree'],
    ['same uid twice', treeWith(bell('a'), bell('a', 0.4)), 'duplicate_uid'],
    ['two rows', { ...EMPTY_TREE, tinsel: [null, null] }, 'invalid_body'],
    ['x is NaN', treeWith(bell('a', NaN)), 'invalid_body'],
    ['no uid', treeWith(bell('')), 'invalid_body'],
    ['a huge uid', treeWith(bell('a'.repeat(65))), 'invalid_body'],
    ['a strange size', treeWith({ ...bell('a'), size: 'huge' } as never), 'invalid_body'],
    ['a strange kind', treeWith({ ...bell('a'), kind: 'sock' } as never), 'invalid_body'],
    ['paint left out', treeWith({ ...bubble(null), paint: undefined } as never), 'invalid_body'],
    ['a hole', { ...EMPTY_TREE, hanging: [null] }, 'invalid_body'],
    ['nothing', null, 'invalid_body'],
    ['a list', [], 'invalid_body'],
  ])('refuses: %s', (_name, tree, error) => {
    expect(errorOf(tree)).toBe(error);
  });
});

it('knownTree keeps everything it knows and drops the rest, so the result can always be saved', () => {
  const tree: Tree = { star: 'red-star', hanging: [bell('a'), bubble(null)], tinsel: [null, 'tinsel-red', null], garland: [null, null, 'garland-red'] };
  expect(knownTree(tree)).toEqual(tree);
  const later = {
    star: 'laser', hanging: [{ ...bell('x'), ornament: 'robot' }, bell('a')], tinsel: ['tinsel-red', 'tinsel-x', null], garland: ['y', null, null],
  } as unknown as Tree;
  expect(knownTree(later)).toEqual({ star: null, hanging: [bell('a')], tinsel: ['tinsel-red', null, null], garland: [null, null, null] });
});
