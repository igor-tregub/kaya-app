import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { msUntilMidnight } from '../lib/useNow';

/**
 * Mounted once. An iPad keeps the app open for days, so the state is refetched
 * when the app becomes visible again, when the internet comes back and just after local
 * midnight: one refetch each.
 */
export function StateRefresher() {
  const client = useQueryClient();

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const refetch = () => void client.refetchQueries({ queryKey: ['state'], type: 'active' });
    const schedule = () => {
      clearTimeout(timer);
      // +1 s so the timer never fires just before the date rolls over.
      timer = setTimeout(() => {
        refetch();
        schedule();
      }, msUntilMidnight(new Date()) + 1000);
    };
    const onVisible = () => {
      if (document.visibilityState === 'hidden') return;
      refetch();
      schedule();
    };
    schedule();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', refetch);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', refetch);
    };
  }, [client]);

  return null;
}
