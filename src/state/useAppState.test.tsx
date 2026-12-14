import { QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, vi } from 'vitest';
import { OfflineError, resetSignInRequired } from '../lib/api';
import { createQueryClient } from '../lib/queryClient';
import { StateRefresher } from './StateRefresher';
import { useAppState, useRecordActivity } from './useAppState';

const STATE = { child: { id: 'child-1', name: 'Kaya' }, balance: 7 };
const fetchMock = vi.fn();

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

function setup() {
  const client = createQueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { client, wrapper };
}

function withRefresher(Wrapper: ({ children }: { children: ReactNode }) => ReactNode) {
  return ({ children }: { children: ReactNode }) => (
    <Wrapper>
      <StateRefresher />
      {children}
    </Wrapper>
  );
}

const urls = () => fetchMock.mock.calls.map((c) => String(c[0]));

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
  resetSignInRequired();
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'], shouldAdvanceTime: true });
  vi.setSystemTime(new Date(2026, 11, 11, 12, 0, 0));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('fetches /api/state with today as a local date', async () => {
  fetchMock.mockImplementation(() => Promise.resolve(json(200, STATE)));
  const { wrapper } = setup();
  const { result } = renderHook(() => useAppState(), { wrapper });
  await waitFor(() => expect(result.current.data).toEqual(STATE));
  expect(urls()).toEqual(['/api/state?today=2026-12-11']);
});

it('refetches with the new date at midnight', async () => {
  vi.setSystemTime(new Date(2026, 11, 11, 23, 59, 55));
  fetchMock.mockImplementation(() => Promise.resolve(json(200, STATE)));
  const { wrapper } = setup();
  const { result } = renderHook(() => ({ a: useAppState(), b: useAppState() }), { wrapper: withRefresher(wrapper) });
  await waitFor(() => expect(result.current.a.data).toBeDefined());
  await act(() => vi.advanceTimersByTimeAsync(10_000));
  await waitFor(() => expect(urls()).toContain('/api/state?today=2026-12-12'));
  expect(urls()).toHaveLength(2);
});

it('refetches with the new date when the app becomes visible after days', async () => {
  fetchMock.mockImplementation(() => Promise.resolve(json(200, STATE)));
  const { wrapper } = setup();
  const { result } = renderHook(() => ({ a: useAppState(), b: useAppState() }), { wrapper: withRefresher(wrapper) });
  await waitFor(() => expect(result.current.a.data).toBeDefined());
  vi.setSystemTime(new Date(2026, 11, 14, 8, 0, 0));
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await waitFor(() => expect(urls()).toContain('/api/state?today=2026-12-14'));
  await act(() => vi.advanceTimersByTimeAsync(2_000));
  // One refetch for the wake-up, however many screens use the state.
  expect(urls()).toEqual(['/api/state?today=2026-12-11', '/api/state?today=2026-12-14']);
});

it('fails with OfflineError at once when offline, retrying at most twice', async () => {
  fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
  const { wrapper } = setup();
  const { result } = renderHook(() => useAppState(), { wrapper });
  await waitFor(() => expect(result.current.error).toBeInstanceOf(OfflineError), { timeout: 8_000 });
  expect(fetchMock).toHaveBeenCalledTimes(3);
});

it('does not retry an ApiError', async () => {
  fetchMock.mockImplementation(() => Promise.resolve(json(400, { error: 'invalid_date' })));
  const { wrapper } = setup();
  const { result } = renderHook(() => useAppState(), { wrapper });
  await waitFor(() => expect(result.current.isError).toBe(true));
  await act(() => vi.advanceTimersByTimeAsync(30_000));
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

it('does not pause requests when the browser reports offline', async () => {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
  const { wrapper } = setup();
  const { result } = renderHook(() => useAppState(), { wrapper });
  await waitFor(() => expect(result.current.error).toBeInstanceOf(OfflineError), { timeout: 8_000 });
  expect(result.current.fetchStatus).not.toBe('paused');
});

it('record mutation posts the activity, never retries, and invalidates the state', async () => {
  fetchMock.mockImplementation((_url: string, init?: RequestInit) =>
    Promise.resolve(init?.method === 'POST' ? json(201, { id: 'a' }) : json(200, STATE)),
  );
  const { wrapper } = setup();
  const { result } = renderHook(() => ({ state: useAppState(), record: useRecordActivity() }), { wrapper });
  await waitFor(() => expect(result.current.state.data).toBeDefined());
  const input = { clientId: crypto.randomUUID(), activityTypeId: 'swimming', date: '2026-12-11' };
  await act(() => result.current.record.mutateAsync(input));
  const post = fetchMock.mock.calls.find((c) => (c[1] as RequestInit | undefined)?.method === 'POST')!;
  expect(post[0]).toBe('/api/activities');
  expect(JSON.parse((post[1] as RequestInit).body as string)).toEqual(input);
  await waitFor(() => expect(urls().filter((u) => u.startsWith('/api/state'))).toHaveLength(2));
});

it('a failing mutation is not retried', async () => {
  fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
  const { wrapper } = setup();
  const { result } = renderHook(() => useRecordActivity(), { wrapper });
  await act(async () => {
    await result.current
      .mutateAsync({ clientId: crypto.randomUUID(), activityTypeId: 'x', date: '2026-12-11' })
      .catch(() => undefined);
  });
  await act(() => vi.advanceTimersByTimeAsync(30_000));
  expect(fetchMock).toHaveBeenCalledTimes(1);
});
