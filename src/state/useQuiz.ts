import { useQuery } from '@tanstack/react-query';
import type { WordProgress } from '../../shared/quiz';
import { api } from '../lib/api';

export function useWordProgress() {
  return useQuery({ queryKey: ['quiz'], queryFn: () => api<WordProgress[]>('/api/quiz/progress'), refetchOnMount: 'always' });
}

/** Fire and forget: an answer that doesn't reach the server costs a little progress, never the quiz. */
export function sendAnswer(wordId: string, correct: boolean): void {
  api('/api/quiz/answers', { method: 'POST', body: { wordId, correct }, keepalive: true }).catch(() => {});
}

export function completeDaily(date: string): Promise<void> {
  return api('/api/quiz/daily-complete', { method: 'POST', body: { date }, keepalive: true });
}
