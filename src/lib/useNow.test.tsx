import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, vi } from 'vitest';
import { useToday } from './useNow';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'], shouldAdvanceTime: false });
});
afterEach(() => vi.useRealTimers());

it('changes at local midnight', async () => {
  vi.setSystemTime(new Date(2026, 11, 11, 23, 59, 50));
  const { result } = renderHook(() => useToday());
  expect(result.current).toBe('2026-12-11');
  await act(() => vi.advanceTimersByTimeAsync(5_000));
  expect(result.current).toBe('2026-12-11');
  await act(() => vi.advanceTimersByTimeAsync(10_000));
  expect(result.current).toBe('2026-12-12');
});

it('changes when the app becomes visible again after days', () => {
  vi.setSystemTime(new Date(2026, 11, 11, 20, 0, 0));
  const { result } = renderHook(() => useToday());
  expect(result.current).toBe('2026-12-11');
  // The iPad slept: timers did not run, the clock jumped.
  vi.setSystemTime(new Date(2026, 11, 14, 8, 0, 0));
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'));
  });
  expect(result.current).toBe('2026-12-14');
});

it('stops listening after unmount', () => {
  vi.setSystemTime(new Date(2026, 11, 11, 20, 0, 0));
  const remove = vi.spyOn(document, 'removeEventListener');
  const { unmount } = renderHook(() => useToday());
  unmount();
  expect(remove).toHaveBeenCalledWith('visibilitychange', expect.any(Function));
  expect(vi.getTimerCount()).toBe(0);
});
