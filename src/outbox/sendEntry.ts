import type { QueryClient } from '@tanstack/react-query';
import { knownTree } from '../../shared/tree';
import type { AppState } from '../../shared/types';
import { mergeTree } from '../features/tree/mergeTree';
import { same } from '../features/games/gameDraft';
import { api } from '../lib/api';
import { fetchAppState } from '../state/useAppState';
import type { OutboxEntry } from './outbox';

/** A saved doll or tree goes into the state at once; the rest of the state is as old as before and says so. */
async function putSaved<K extends 'character' | 'tree'>(client: QueryClient, key: K, saved: AppState[K]) {
  // An answer still on its way could bring the old one back for a moment.
  await client.cancelQueries({ queryKey: ['state'] });
  const updatedAt = client.getQueryState(['state'])?.dataUpdatedAt;
  client.setQueryData<AppState>(['state'], (state) => state && { ...state, [key]: saved }, { updatedAt });
  void client.invalidateQueries({ queryKey: ['state'] });
}

/** Sends one entry of the outbox. Throws as `api` does, so that the outbox knows whether to try again. */
export async function sendEntry(client: QueryClient, entry: OutboxEntry): Promise<void> {
  switch (entry.kind) {
    case 'character': {
      const saved = await api<AppState['character']>('/api/character', {
        method: 'PUT',
        body: entry.value,
      });
      return putSaved(client, 'character', saved);
    }
    case 'tree': {
      // Another device may have saved its tree since she started from `base`: both are kept. A tree of hers that
      // arrived without an answer is no other device's.
      const theirs = (await fetchAppState()).tree;
      const hers = [entry.base, entry.value, ...(entry.tried ?? [])].some((one) => same(one, theirs));
      const mine = hers ? entry.value : mergeTree(entry.base, knownTree(theirs), entry.value);
      const saved = await api<AppState['tree']>('/api/tree', {
        method: 'PUT',
        body: mine,
      });
      return putSaved(client, 'tree', saved);
    }
    case 'answer': {
      const { wordId, correct, at } = entry;
      await api('/api/quiz/answers', {
        method: 'POST',
        body: { wordId, correct, at },
        keepalive: true,
      });
    }
  }
}
