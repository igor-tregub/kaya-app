import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { z } from 'zod';
import { toIsoDate } from '../../shared/dates';
import type { createActivitySchema } from '../../shared/schemas';
import type { ActivityDto, AppState } from '../../shared/types';
import { api } from '../lib/api';

export type CreateActivityInput = z.infer<typeof createActivitySchema>;

/** The date is read when the request starts, so a refetch after a long sleep is never stale. */
export const fetchAppState = () => api<AppState>(`/api/state?today=${toIsoDate(new Date())}`);

export function useAppState() {
  return useQuery({ queryKey: ['state'], queryFn: fetchAppState });
}

function useStateMutation<TInput, TResult>(send: (input: TInput) => Promise<TResult>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: send,
    // Not returned: the refetch must not keep a Save button loading.
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ['state'] });
    },
  });
}

export function useRecordActivity() {
  return useStateMutation((input: CreateActivityInput) =>
    api<ActivityDto>('/api/activities', { method: 'POST', body: input }),
  );
}

/** Saves what a game has made and shows it at once, without waiting for the next state. */
export function useSaveGame<K extends 'tree' | 'character'>(key: K) {
  const client = useQueryClient();
  return useStateMutation(async (value: AppState[K]) => {
    const saved = await api<AppState[K]>(`/api/${key}`, { method: 'PUT', body: value });
    // An answer still on its way could bring the old one back for a moment.
    await client.cancelQueries({ queryKey: ['state'] });
    // The rest of it is as old as before, and has to say so: GameRestorer waits for a fresh state.
    const updatedAt = client.getQueryState(['state'])?.dataUpdatedAt;
    client.setQueryData<AppState>(['state'], (state) => state && { ...state, [key]: saved }, { updatedAt });
    return saved;
  });
}
