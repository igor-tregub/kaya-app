import { act, renderHook } from '@testing-library/react';
import { afterEach, vi } from 'vitest';
import { usePageHidden } from './usePageHidden';

afterEach(() => vi.restoreAllMocks());

it('follows the page visibility', () => {
  const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
  const { result } = renderHook(() => usePageHidden());
  expect(result.current).toBe(false);
  visibility.mockReturnValue('hidden');
  act(() => void document.dispatchEvent(new Event('visibilitychange')));
  expect(result.current).toBe(true);
});
