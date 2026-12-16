import { type Tree, validateTree } from '../../../shared/tree';

/** Unsaved work on this device, so that closing the app loses nothing. `base` is the saved tree it started from. */
const KEY = 'kaya.treeDraft';

export const sameTree = (a: Tree, b: Tree) => JSON.stringify(a) === JSON.stringify(b);

export type Draft = {
  base: Tree;
  /** Trees sent to the server without a clear answer: any of them may be the saved one now. */
  sent: Tree[];
  tree: Tree;
};

export function writeDraft(draft: Draft): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(draft));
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

/** The unsaved tree, unless the saved one has become something else since. */
export function readDraft(saved: Tree): { tree: Tree; sent: Tree[] } | null {
  try {
    const draft = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Draft | null;
    if (!draft) return null;
    const result = validateTree(draft.tree);
    if (!result.ok) return null;
    const { tree } = result;
    // One of them has arrived, so that question is settled.
    if (draft.sent.some((one) => sameTree(one, saved))) return { tree, sent: [] };
    return sameTree(draft.base, saved) ? { tree, sent: draft.sent } : null;
  } catch {
    return null;
  }
}
