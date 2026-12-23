export const OWN_QUIZ_KEY = 'kaya.ownQuiz';

/** A lesson she started herself with the English button and hasn't finished. Kept until she finishes it or Dad skips it. */
export interface OwnQuiz {
  /** Right answers so far. */
  lit: number;
}

// Storage can be blocked, full or hold anything. Without it the lesson lives in memory.
export function readOwn(): OwnQuiz | null {
  try {
    const value = JSON.parse(localStorage.getItem(OWN_QUIZ_KEY) ?? 'null') as Partial<OwnQuiz> | null;
    if (typeof value !== 'object' || value === null || !Number.isInteger(value.lit) || value.lit! < 0) return null;
    return { lit: value.lit! };
  } catch {
    return null;
  }
}

export function writeOwn(own: OwnQuiz | null): void {
  try {
    if (own) localStorage.setItem(OWN_QUIZ_KEY, JSON.stringify(own));
    else localStorage.removeItem(OWN_QUIZ_KEY);
  } catch {
    // Kept in memory only.
  }
}
