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
  value: T;
};

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage full or off: the work lives as long as the screen.
  }
}
function clear(key: string) {
  try {
    localStorage.removeItem(key);
  } catch {
    // As above.
  }
}
function read(key: string): Record<string, unknown> | null {
  try {
    const stored = JSON.parse(localStorage.getItem(key) ?? 'null') as unknown;
    return typeof stored === 'object' && stored !== null && !Array.isArray(stored) ? (stored as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** Unsaved work of one game on this device, so that closing the app loses nothing. */
export function gameDraft<G extends SavedGame>(game: G) {
  type T = Saved<G>;
  const draftKey = `kaya.${game}Draft`;
  return {
    write: ({ base, value }: Draft<T>) => write(draftKey, { base, [game]: value }),
    clear: () => clear(draftKey),
    /** The unsaved work, unless the saved one has become something else since. */
    read(saved: T): { value: T } | null {
      // Kept by the version before, for "Don't save" after a save without an answer. Saves go through the outbox now.
      clear(`kaya.${game}Restore`);
      const draft = read(draftKey);
      const value = draft && check[game](draft[game]);
      if (!value) return null;
      // The version before also kept those it had sent without an answer: any of them may be the saved one now.
      const sent = Array.isArray(draft.sent) ? draft.sent : [];
      return same(draft.base, saved) || sent.some((one) => same(one, saved)) ? { value } : null;
    },
  };
}
