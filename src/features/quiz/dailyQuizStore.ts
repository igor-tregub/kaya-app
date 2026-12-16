import { isRealDate } from '../../../shared/dates';
import { ApiError } from '../../lib/api';

export const DAILY_QUIZ_KEY = 'kaya.dailyQuiz';

interface DailyQuiz {
  date: string;
  /** Right answers so far. */
  lit: number;
  done: boolean;
  /** The server knows that it is done. */
  sent: boolean;
}

// Storage can be blocked, full or hold anything. Without it the day's quiz lives in memory.
function readStored(): DailyQuiz | null {
  try {
    const value = JSON.parse(localStorage.getItem(DAILY_QUIZ_KEY) ?? 'null') as Partial<DailyQuiz> | null;
    if (typeof value !== 'object' || value === null) return null;
    const { date, lit, done, sent } = value;
    if (typeof date !== 'string' || !isRealDate(date) || !Number.isInteger(lit) || lit! < 0) return null;
    return { date, lit: lit!, done: done === true, sent: sent === true };
  } catch {
    return null;
  }
}

export type DailyQuizStore = ReturnType<typeof createDailyQuizStore>;

/**
 * The daily quiz as this device knows it: today's lit bulbs, and "done" from the moment it is finished,
 * whether or not the server has heard of it yet. An entry of another day counts as not started.
 */
export function createDailyQuizStore({
  complete,
  today,
}: {
  complete: (date: string) => Promise<void>;
  today: () => string;
}) {
  let entry = readStored();
  let sending = false;
  const listeners = new Set<() => void>();

  function set(next: DailyQuiz) {
    entry = next;
    try {
      localStorage.setItem(DAILY_QUIZ_KEY, JSON.stringify(next));
    } catch {
      // Kept in memory only.
    }
    listeners.forEach((l) => l());
  }

  /** Tells the server about a finished quiz it hasn't confirmed yet. */
  function resend() {
    if (!entry?.done || entry.sent || sending) return;
    const { date } = entry;
    sending = true;
    complete(date)
      .then(
        () => true,
        // A refused date (the app was closed for days) will never be accepted.
        (error: unknown) => error instanceof ApiError && error.status < 500,
      )
      .then((settled) => {
        sending = false;
        if (settled && entry?.date === date && entry.done) set({ ...entry, sent: true });
      });
  }

  const of = (date: string) => (entry?.date === date ? entry : null);

  return {
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    getEntry: () => entry,
    lit: (date: string): number => of(date)?.lit ?? 0,
    isDone: (date: string): boolean => of(date)?.done ?? false,

    setLit(lit: number) {
      const date = today();
      if (!of(date)?.done) set({ date, lit, done: false, sent: false });
    },

    finish() {
      const date = today();
      if (!of(date)?.done) set({ date, lit: of(date)?.lit ?? 0, done: true, sent: false });
      resend();
    },

    resend,
  };
}
