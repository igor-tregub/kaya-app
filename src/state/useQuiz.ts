import { useQuery } from '@tanstack/react-query';
import { useCallback, useSyncExternalStore } from 'react';
import { applyAnswer, type WordProgress } from '../../shared/quiz';
import { api } from '../lib/api';
import type { Outbox } from '../outbox/outbox';
import { useOptionalOutbox } from '../outbox/outboxContext';
import { lastProgress, rememberProgress } from './lastProgress';

/** From the server, or as last seen when it can't be reached. */
async function fetchProgress(): Promise<WordProgress[]> {
  try {
    const progress = await api<WordProgress[]>('/api/quiz/progress');
    rememberProgress(progress);
    return progress;
  } catch (error) {
    const remembered = lastProgress();
    if (remembered) return remembered;
    throw error;
  }
}

/** The answers still waiting in the outbox count already. */
function withWaiting(progress: WordProgress[], outbox: Outbox): WordProgress[] {
  const answers = outbox.answers();
  if (answers.length === 0) return progress;
  const words = new Map(progress.map((p) => [p.wordId, p]));
  for (const { wordId, correct, at } of answers) words.set(wordId, applyAnswer(words.get(wordId), wordId, correct, at));
  return [...words.values()];
}

const nothing = () => () => {};
const zero = () => 0;

export function useWordProgress() {
  const outbox = useOptionalOutbox();
  const version = useSyncExternalStore(outbox?.subscribe ?? nothing, outbox?.version ?? zero);
  const select = useCallback((progress: WordProgress[]) => (outbox ? withWaiting(progress, outbox) : progress), [outbox, version]);
  return useQuery({ queryKey: ['quiz'], queryFn: fetchProgress, refetchOnMount: 'always', select });
}

/**
 * Into the outbox, which sends it now or when the internet is back, with the time she answered. Without an outbox
 * (a screen tested on its own) straight to the server: an answer that doesn't arrive costs a little progress, never the quiz.
 */
export function sendAnswer(outbox: Outbox | null, wordId: string, correct: boolean): void {
  if (outbox) return outbox.add({ kind: 'answer', wordId, correct, at: Date.now() });
  api('/api/quiz/answers', { method: 'POST', body: { wordId, correct }, keepalive: true }).catch(() => {});
}

export function completeDaily(date: string): Promise<void> {
  return api('/api/quiz/daily-complete', { method: 'POST', body: { date }, keepalive: true });
}
