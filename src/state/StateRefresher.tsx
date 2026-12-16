import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { msUntilMidnight } from '../lib/useNow';

/** While the last attempt has failed. */
const TRY_AGAIN_MS = 30_000;

/**
 * Mounted once. An iPad keeps the app open for days, so the state is refetched
 * when the app becomes visible again, when the internet comes back and just after local
 * midnight: one refetch each. When that fails and an older state is on the screen, it is tried again every half
 * minute: Wi-Fi can stay on while the internet is away, and then no event tells when it is back.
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
    let again: ReturnType<typeof setTimeout>;
    const tryAgain = () => {
      const state = client.getQueryState(['state']);
      // Without any state there is "No internet" with its own button.
      if (state?.status === 'error' && state.data !== undefined && document.visibilityState !== 'hidden') refetch();
      again = setTimeout(tryAgain, TRY_AGAIN_MS);
    };
    again = setTimeout(tryAgain, TRY_AGAIN_MS);
    schedule();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', refetch);
    return () => {
      clearTimeout(timer);
      clearTimeout(again);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', refetch);
    };
  }, [client]);

  return null;
}
