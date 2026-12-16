import { type Tree, validateTree } from '../../../shared/tree';

/** Unsaved work on this device, so that closing the app loses nothing. `base` is the saved tree it started from. */
const KEY = 'kaya.treeDraft';

export const sameTree = (a: Tree, b: Tree) => JSON.stringify(a) === JSON.stringify(b);

export function writeDraft(base: Tree, tree: Tree): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ base, tree }));
  } catch {
    // Storage full or off: the work lives as long as the screen.
  }
}

export function clearDraft(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // As above.
  }
}

/** The unsaved tree, unless the saved one has changed since. */
export function readDraft(base: Tree): Tree | null {
  try {
    const draft = JSON.parse(localStorage.getItem(KEY) ?? 'null') as { base: Tree; tree: unknown } | null;
    if (!draft || !sameTree(draft.base, base)) return null;
    const result = validateTree(draft.tree);
    return result.ok ? result.tree : null;
  } catch {
    return null;
  }
}
