import { validateCharacter } from '../../../shared/character';
import { validateTree } from '../../../shared/tree';
import type { AppState } from '../../../shared/types';

/** The games whose result is saved with the child: the name of its field in the state, of its API and in storage. */
export type SavedGame = 'tree' | 'character';
export type Saved<G extends SavedGame> = AppState[G];

export const same = <T>(a: T, b: T) => JSON.stringify(a) === JSON.stringify(b);

const check: { [G in SavedGame]: (value: unknown) => Saved<G> | null } = {
  tree: (value) => {
    const result = validateTree(value);
    return result.ok ? result.tree : null;
  },
  character: (value) => {
    const result = validateCharacter(value);
    return result.ok ? result.character : null;
  },
};

export type Draft<T> = {
  /** The saved one it started from. */
  base: T;
  /** Those sent to the server without a clear answer: any of them may be the saved one now. */
  sent: T[];
  value: T;
};
export type Restore<T> = { value: T; sent: T[]; at: number };

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage full or off: the work lives as long as the screen. After "Don't save" she may find what she gave up.
  }
}
function clear(key: string) {
  try {
    localStorage.removeItem(key);
  } catch {
    // As above.
  }
}
/** What lies there, with the list of what was sent; null if it is missing or broken. */
function read(key: string): (Record<string, unknown> & { sent: unknown[] }) | null {
  try {
    const stored = JSON.parse(localStorage.getItem(key) ?? 'null') as { sent?: unknown } | null;
    return Array.isArray(stored?.sent) ? (stored as Record<string, unknown> & { sent: unknown[] }) : null;
  } catch {
    return null;
  }
}

/** Unsaved work of one game on this device, so that closing the app loses nothing. */
export function gameDraft<G extends SavedGame>(game: G) {
  type T = Saved<G>;
  const draftKey = `kaya.${game}Draft`;
  const restoreKey = `kaya.${game}Restore`;
  return {
    write: ({ base, sent, value }: Draft<T>) => write(draftKey, { base, sent, [game]: value }),
    clear: () => clear(draftKey),
    /** The unsaved work, unless the saved one has become something else since. */
    read(saved: T): Omit<Draft<T>, 'base'> | null {
      const draft = read(draftKey);
      const value = draft && check[game](draft[game]);
      if (!value) return null;
      // One of them has arrived, so that question is settled.
      if (draft.sent.some((one) => same(one, saved))) return { value, sent: [] };
      return same(draft.base, saved) ? { value, sent: draft.sent as T[] } : null;
    },

    /**
     * "Don't save" after a save without an answer: the server may have stored what she has just given up. This is kept
     * on the device until the next fresh state tells, and then the old one is sent back if it is needed (GameRestorer).
     */
    writeRestore: (value: T, sent: T[]) => write(restoreKey, { [game]: value, sent, at: Date.now() }),
    clearRestore: () => clear(restoreKey),
    readRestore(): Restore<T> | null {
      const restore = read(restoreKey);
      const value = restore && check[game](restore[game]);
      return value ? { value, sent: restore.sent as T[], at: Number(restore.at) } : null;
    },
  };
}
