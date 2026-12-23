import { useQueryClient } from '@tanstack/react-query';
import { createContext, type ReactNode, useContext, useEffect, useState, useSyncExternalStore } from 'react';
import { createOutbox, type Outbox, type OutboxEntry } from './outbox';
import { sendEntry } from './sendEntry';

/** While something waits: Wi-Fi can stay on while the internet is away, and then no event tells when it is back. */
export const OUTBOX_RETRY_MS = 60_000;

const OutboxContext = createContext<Outbox | null>(null);

/**
 * The one outbox of the app, and when it sends: at the start, when the internet comes back, when the app is seen
 * again, and every minute while something waits. Mounted above everything that reads the state.
 */
export function OutboxProvider({
  children,
  send,
}: {
  children: ReactNode;
  send?: (entry: OutboxEntry) => Promise<unknown>;
}) {
  const client = useQueryClient();
  const [outbox] = useState(() => createOutbox({ send: send ?? ((entry) => sendEntry(client, entry)) }));
  useSyncExternalStore(outbox.subscribe, outbox.version);
  const waiting = outbox.count() > 0;

  useEffect(() => {
    const flush = () => void outbox.flush();
    const onVisible = () => {
      if (document.visibilityState !== 'hidden') flush();
    };
    flush();
    window.addEventListener('online', flush);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.removeEventListener('online', flush);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [outbox]);

  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => void outbox.flush(), OUTBOX_RETRY_MS);
    return () => clearInterval(timer);
  }, [outbox, waiting]);

  return <OutboxContext.Provider value={outbox}>{children}</OutboxContext.Provider>;
}

export function useOutbox(): Outbox {
  const outbox = useContext(OutboxContext);
  if (!outbox) throw new Error('useOutbox must be used inside <OutboxProvider>');
  return outbox;
}
