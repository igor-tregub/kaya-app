import { createContext, useContext } from 'react';
import type { Outbox } from './outbox';

export const OutboxContext = createContext<Outbox | null>(null);

export function useOutbox(): Outbox {
  const outbox = useContext(OutboxContext);
  if (!outbox) throw new Error('useOutbox must be used inside <OutboxProvider>');
  return outbox;
}

/** For what also works outside the app, in tests of a single screen: there is nothing waiting then. */
export const useOptionalOutbox = (): Outbox | null => useContext(OutboxContext);
