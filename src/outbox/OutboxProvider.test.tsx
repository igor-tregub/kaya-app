import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render } from '@testing-library/react';
import { useSyncExternalStore } from 'react';
import { afterEach, beforeEach, vi } from 'vitest';
import { OfflineError } from '../lib/api';
import { OUTBOX_KEY } from './outbox';
import { OUTBOX_RETRY_MS, OutboxProvider } from './OutboxProvider';
import { useOutbox } from './outboxContext';

const answer = { id: 'x', kind: 'answer', wordId: 'dog', correct: true, at: 1 };
let online = false;
const send = vi.fn(() => (online ? Promise.resolve() : Promise.reject(new OfflineError())));

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  online = false;
  send.mockClear();
});
afterEach(() => vi.useRealTimers());

function open(stored = true) {
  if (stored) localStorage.setItem(OUTBOX_KEY, JSON.stringify({ v: 1, entries: [answer] }));
  render(
    <QueryClientProvider client={new QueryClient()}>
      <OutboxProvider send={send}>
        <p>app</p>
      </OutboxProvider>
    </QueryClientProvider>,
  );
}
const settle = () => act(() => vi.advanceTimersByTimeAsync(0));
const left = () => JSON.parse(localStorage.getItem(OUTBOX_KEY) ?? '{"entries":[]}').entries.length as number;

it('sends what waits when the app starts', async () => {
  online = true;
  open();
  await settle();
  expect(send).toHaveBeenCalledTimes(1);
  expect(left()).toBe(0);
});

it('sends when the internet comes back', async () => {
  open();
  await settle();
  online = true;
  act(() => void window.dispatchEvent(new Event('online')));
  await settle();
  expect(left()).toBe(0);
});

it('sends when the app is seen again', async () => {
  open();
  await settle();
  online = true;
  act(() => void document.dispatchEvent(new Event('visibilitychange')));
  await settle();
  expect(left()).toBe(0);
});

it('tries again every minute while something waits', async () => {
  open();
  await settle();
  online = true;
  await act(() => vi.advanceTimersByTimeAsync(OUTBOX_RETRY_MS - 1000));
  expect(left()).toBe(1);
  await act(() => vi.advanceTimersByTimeAsync(1000));
  expect(left()).toBe(0);
});

it('runs no timer when nothing waits', async () => {
  open(false);
  await settle();
  expect(vi.getTimerCount()).toBe(0);
});

it('shows what another window has added', async () => {
  online = false;
  let seen = 0;
  function Count() {
    const outbox = useOutbox();
    useSyncExternalStore(outbox.subscribe, outbox.version);
    seen = outbox.count();
    return null;
  }
  render(
    <QueryClientProvider client={new QueryClient()}>
      <OutboxProvider send={send}>
        <Count />
      </OutboxProvider>
    </QueryClientProvider>,
  );
  await settle();
  expect(seen).toBe(0);
  localStorage.setItem(OUTBOX_KEY, JSON.stringify({ v: 1, entries: [answer] }));
  act(() => void window.dispatchEvent(new StorageEvent('storage', { key: OUTBOX_KEY })));
  expect(seen).toBe(1);
});
