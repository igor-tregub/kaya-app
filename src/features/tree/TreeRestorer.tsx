import { useEffect } from 'react';
import type { Tree } from '../../../shared/tree';
import { useAppState, useSaveTree } from '../../state/useAppState';
import { sameTree } from './treeDraft';

/**
 * "Don't save" after a save without an answer: the server may have stored the tree she has just given up. This is kept
 * on the device until the next fresh state tells, and then the old tree is sent back if it is needed.
 */
const KEY = 'kaya.treeRestore';
type Restore = { tree: Tree; sent: Tree[]; at: number };

export function writeRestore(tree: Tree, sent: Tree[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ tree, sent, at: Date.now() } satisfies Restore));
  } catch {
    // Storage full or off: then she may find the tree she gave up, and can change it again.
  }
}

export function clearRestore(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // As above.
  }
}

export function readRestore(): Restore | null {
  try {
    const restore = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Restore | null;
    return restore && Array.isArray(restore.sent) ? restore : null;
  } catch {
    return null;
  }
}

/** Mounted once, above the screens. */
export function TreeRestorer() {
  const { data, dataUpdatedAt } = useAppState();
  const { mutateAsync: sendTree } = useSaveTree();
  const saved = data?.tree;

  useEffect(() => {
    const restore = readRestore();
    if (!restore || !saved || dataUpdatedAt < restore.at) return;
    if (!restore.sent.some((one) => sameTree(one, saved))) return clearRestore();
    // Failed: tried again with the next fresh state (internet back, app opened).
    sendTree(restore.tree).then(clearRestore, () => {});
  }, [saved, dataUpdatedAt, sendTree]);

  return null;
}
