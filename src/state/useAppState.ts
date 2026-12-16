import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { z } from 'zod';
import { toIsoDate } from '../../shared/dates';
import type { createActivitySchema } from '../../shared/schemas';
import type { ActivityDto, AppState, Character, Tree } from '../../shared/types';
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

export function useSaveCharacter() {
  return useStateMutation((character: Character) =>
    api<Character>('/api/character', { method: 'PUT', body: character }),
  );
}

export function useSaveTree() {
  const client = useQueryClient();
  return useStateMutation(async (tree: Tree) => {
    const saved = await api<Tree>('/api/tree', { method: 'PUT', body: tree });
    // An answer still on its way could bring the old tree back for a moment.
    await client.cancelQueries({ queryKey: ['state'] });
    client.setQueryData<AppState>(['state'], (state) => state && { ...state, tree: saved });
    return saved;
  });
}
