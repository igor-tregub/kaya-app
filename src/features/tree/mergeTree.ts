import { type HangingItem, type Tree, TREE_LIMITS } from '../../../shared/tree';
import { same } from '../games/gameDraft';

/**
 * Two devices went on from the same tree (`base`): `theirs` is saved already, `mine` is about to be. Every item, the
 * star and every row is taken from the device that changed it; where both did, `mine` wins.
 */
export function mergeTree(base: Tree, theirs: Tree, mine: Tree): Tree {
  const pick = <T>(was: T, other: T, own: T) => (same(own, was) ? other : own);
  const find = (tree: Tree, uid: string) => tree.hanging.find((item) => item.uid === uid) ?? null;

  const kept = mine.hanging.flatMap((item): HangingItem[] => {
    const result = pick(find(base, item.uid), find(theirs, item.uid), item);
    return result ? [result] : [];
  });
  const added = theirs.hanging.filter(({ uid }) => !find(base, uid) && !find(mine, uid));
  return {
    star: pick(base.star, theirs.star, mine.star),
    hanging: [...kept, ...added].slice(0, TREE_LIMITS.hanging),
    tinsel: mine.tinsel.map((id, row) => pick(base.tinsel[row] ?? null, theirs.tinsel[row] ?? null, id)),
    garland: mine.garland.map((id, row) => pick(base.garland[row] ?? null, theirs.garland[row] ?? null, id)),
  };
}
