import { QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, vi } from 'vitest';
import type { WordProgress } from '../../shared/quiz';
import { OfflineError } from '../lib/api';
import { createQueryClient } from '../lib/queryClient';
import { OUTBOX_KEY } from '../outbox/outbox';
import { OutboxProvider } from '../outbox/OutboxProvider';
import { lastProgress, rememberProgress } from './lastProgress';
import { useWordProgress } from './useQuiz';

const dog: WordProgress = { wordId: 'dog', streak: 2, correctCount: 2, wrongCount: 0, masteredAt: null };
const cat: WordProgress = { wordId: 'cat', streak: 0, correctCount: 0, wrongCount: 1, masteredAt: null };
const fetchMock = vi.fn();
const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });

function render(online: boolean) {
  fetchMock.mockImplementation(() => (online ? Promise.resolve(json([dog])) : Promise.reject(new TypeError('Load failed'))));
  const client = createQueryClient();
  const send = () => Promise.reject(new OfflineError());
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>
      <OutboxProvider send={send}>{children}</OutboxProvider>
    </QueryClientProvider>
  );
  return renderHook(() => useWordProgress(), { wrapper });
}

beforeEach(() => {
  localStorage.clear();
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

it('remembers what the server says', async () => {
  const { result } = render(true);
  await waitFor(() => expect(result.current.data).toEqual([dog]));
  expect(lastProgress()).toEqual([dog]);
});

it('without internet, it is what was remembered', async () => {
  rememberProgress([dog, cat]);
  const { result } = render(false);
  await waitFor(() => expect(result.current.data).toEqual([dog, cat]));
});

it('counts the answers still waiting to be sent', async () => {
  rememberProgress([dog]);
  localStorage.setItem(
    OUTBOX_KEY,
    JSON.stringify({ v: 1, entries: [{ id: '1', kind: 'answer', wordId: 'dog', correct: true, at: 77 }, { id: '2', kind: 'answer', wordId: 'cat', correct: true, at: 78 }] }),
  );
  const { result } = render(false);
  await waitFor(() => expect(result.current.data).toBeDefined());
  expect(result.current.data).toEqual([
    { wordId: 'dog', streak: 3, correctCount: 3, wrongCount: 0, masteredAt: 77 },
    { wordId: 'cat', streak: 1, correctCount: 1, wrongCount: 0, masteredAt: null },
  ]);
});
