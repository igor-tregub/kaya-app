import type { WordProgress } from '../../shared/quiz';

export const PROGRESS_KEY = 'kaya.lastProgress';

const count = (value: unknown) => Number.isInteger(value) && (value as number) >= 0;

/** One word's progress, checked by hand; null if anything about it is wrong. */
function readWord(value: unknown): WordProgress | null {
  if (typeof value !== 'object' || value === null) return null;
  const { wordId, streak, correctCount, wrongCount, masteredAt } = value as Record<string, unknown>;
  if (typeof wordId !== 'string' || !count(streak) || !count(correctCount) || !count(wrongCount)) return null;
  if (masteredAt !== null && !count(masteredAt)) return null;
  return { wordId, streak, correctCount, wrongCount, masteredAt } as WordProgress;
}

/** Her word progress as the server last told it, so that the quiz chooses her words without internet too. */
export function rememberProgress(progress: WordProgress[]): void {
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify({ v: 1, progress }));
  } catch {
    // Without storage the quiz starts from nothing when there is no internet.
  }
}

export function lastProgress(): WordProgress[] | null {
  try {
    const stored = JSON.parse(localStorage.getItem(PROGRESS_KEY) ?? 'null') as { v?: unknown; progress?: unknown } | null;
    if (stored?.v !== 1 || !Array.isArray(stored.progress)) return null;
    return stored.progress.map(readWord).filter((word) => word !== null);
  } catch {
    return null;
  }
}
