export const BONUS_QUIZ_KEY = 'kaya.bonusQuiz';

/** A bonus quiz she has earned and not finished. Kept on the device: closing the app is no way out of it. */
export interface BonusQuiz {
  /** Right answers so far. */
  lit: number;
  /** Something was saved while this one was on the screen: another one follows. */
  again: boolean;
}

// Storage can be blocked, full or hold anything. Without it the bonus quiz lives in memory.
export function readBonus(): BonusQuiz | null {
  try {
    const value = JSON.parse(localStorage.getItem(BONUS_QUIZ_KEY) ?? 'null') as Partial<BonusQuiz> | null;
    if (typeof value !== 'object' || value === null || !Number.isInteger(value.lit) || value.lit! < 0) return null;
    return { lit: value.lit!, again: value.again === true };
  } catch {
    return null;
  }
}

export function writeBonus(bonus: BonusQuiz | null): void {
  try {
    if (bonus) localStorage.setItem(BONUS_QUIZ_KEY, JSON.stringify(bonus));
    else localStorage.removeItem(BONUS_QUIZ_KEY);
  } catch {
    // Kept in memory only.
  }
}
