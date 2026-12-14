import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import type { z } from 'zod';
import { toIsoDate } from '../../shared/dates';
import type { createActivitySchema } from '../../shared/schemas';
import type { ActivityDto, AppState, Character, Tree } from '../../shared/types';
import { api } from '../lib/api';
import { useToday } from '../lib/useNow';

export type CreateActivityInput = z.infer<typeof createActivitySchema>;

export function useAppState() {
  const today = useToday();
  const query = useQuery({
    queryKey: ['state'],
    // The date is read when the request starts, so a refetch after a long sleep is never stale.
    queryFn: () => api<AppState>(`/api/state?today=${toIsoDate(new Date())}`),
    refetchOnWindowFocus: false, // visibility is handled below, together with the date
  });

  const { refetch } = query;
  const firstDay = useRef(today);
  useEffect(() => {
    // A new calendar day changes what the state means (daily quiz, history labels).
    if (today !== firstDay.current) {
      firstDay.current = today;
      void refetch();
    }
  }, [today, refetch]);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState !== 'hidden') void refetch();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [refetch]);

  return query;
}

function useStateMutation<TInput, TResult>(send: (input: TInput) => Promise<TResult>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: send,
    onSuccess: () => client.invalidateQueries({ queryKey: ['state'] }),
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
  return useStateMutation((tree: Tree) => api<Tree>('/api/tree', { method: 'PUT', body: tree }));
}
