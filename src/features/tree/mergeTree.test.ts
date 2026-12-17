import { EMPTY_TREE, type HangingItem, type Tree } from '../../../shared/tree';
import { mergeTree } from './mergeTree';

const bell = (uid: string, x = 0.5): HangingItem => ({ uid, kind: 'ornament', ornament: 'bell', size: 'large', x, y: 0.5 });
const tree = (hanging: HangingItem[], more: Partial<Tree> = {}): Tree => ({ ...EMPTY_TREE, ...more, hanging });
const uids = (t: Tree) => t.hanging.map((i) => i.uid);

it('keeps what was added on both devices', () => {
  expect(uids(mergeTree(tree([bell('a')]), tree([bell('a'), bell('theirs')]), tree([bell('a'), bell('mine')])))).toEqual(['a', 'mine', 'theirs']);
});

it('takes off what either device has taken off', () => {
  const base = tree([bell('a'), bell('b'), bell('c')]);
  expect(uids(mergeTree(base, tree([bell('b'), bell('c')]), tree([bell('a'), bell('c')])))).toEqual(['c']);
});

it('takes a change from the device that made it; hers wins when both did', () => {
  const base = tree([bell('a'), bell('b'), bell('c'), bell('d')]);
  const theirs = tree([bell('a', 0.4), bell('b'), bell('c', 0.4)]);
  const mine = tree([bell('a'), bell('b', 0.6), bell('c', 0.6), bell('d', 0.6)]);
  expect(mergeTree(base, theirs, mine).hanging).toEqual([bell('a', 0.4), bell('b', 0.6), bell('c', 0.6), bell('d', 0.6)]);
});

it('does the same with the star and every row', () => {
  const base = tree([], { star: 'gold-star', tinsel: ['tinsel-gold', null, null] });
  const theirs = tree([], { star: 'red-star', tinsel: ['tinsel-gold', 'tinsel-red', 'tinsel-red'] });
  const mine = tree([], { star: 'gold-star', tinsel: [null, null, 'tinsel-gold'], garland: ['garland-stars', null, null] });
  expect(mergeTree(base, theirs, mine)).toEqual(
    tree([], { star: 'red-star', tinsel: [null, 'tinsel-red', 'tinsel-gold'], garland: ['garland-stars', null, null] }),
  );
});

it('never hangs more than 30: hers come first', () => {
  const many = (name: string, n: number) => Array.from({ length: n }, (_, i) => bell(`${name}${i}`));
  const merged = uids(mergeTree(EMPTY_TREE, tree(many('theirs', 10)), tree(many('mine', 25))));
  expect(merged).toHaveLength(30);
  expect(merged.filter((uid) => uid.startsWith('mine'))).toHaveLength(25);
});
