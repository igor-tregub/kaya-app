import { useQueryClient } from '@tanstack/react-query';
import type { AppState } from '../../../shared/types';

/** Shows a change at once; the refetch that follows every father action confirms it. */
export function usePatchState() {
  const client = useQueryClient();
  return (change: Partial<AppState>) =>
    client.setQueryData<AppState>(['state'], (state) => (state ? { ...state, ...change } : state));
}
