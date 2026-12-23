import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useSyncExternalStore } from 'react';
import type { z } from 'zod';
import { toIsoDate } from '../../shared/dates';
import type { createActivitySchema } from '../../shared/schemas';
import type { ActivityDto, AppState } from '../../shared/types';
import { api } from '../lib/api';
import type { Outbox } from '../outbox/outbox';
import { useOptionalOutbox } from '../outbox/outboxContext';

export type CreateActivityInput = z.infer<typeof createActivitySchema>;

/** The date is read when the request starts, so a refetch after a long sleep is never stale. */
export const fetchAppState = () => api<AppState>(`/api/state?today=${toIsoDate(new Date())}`);

const nothing = () => () => {};
const zero = () => 0;

/** The state as the server last told it, with her doll and tree as she saved them, also if they are still on the way. */
export function useAppState() {
  const outbox = useOptionalOutbox();
  const version = useSyncExternalStore(outbox?.subscribe ?? nothing, outbox?.version ?? zero);
  const select = useCallback((state: AppState) => (outbox ? withWaiting(state, outbox) : state), [outbox, version]);
  return useQuery({ queryKey: ['state'], queryFn: fetchAppState, select });
}

function withWaiting(state: AppState, outbox: Outbox): AppState {
  const character = outbox.waiting('character');
  const tree = outbox.waiting('tree');
  if (!character && !tree) return state;
  return { ...state, character: character ?? state.character, tree: tree ?? state.tree };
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
