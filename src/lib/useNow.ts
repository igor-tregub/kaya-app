import { useEffect, useState } from 'react';
import { toIsoDate } from '../../shared/dates';

export function msUntilMidnight(now: Date): number {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return next.getTime() - now.getTime();
}

/**
 * The current time, refreshed when the app becomes visible again (an iPad can
 * sleep for days with the app open) and just after local midnight.
 */
export function useNow(): Date {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const refresh = () => {
      const current = new Date();
      setNow(current);
      clearTimeout(timer);
      // +1 s so the timer never fires just before the date rolls over.
      timer = setTimeout(refresh, msUntilMidnight(current) + 1000);
    };
    const onVisible = () => {
      if (document.visibilityState !== 'hidden') refresh();
    };
    timer = setTimeout(refresh, msUntilMidnight(new Date()) + 1000);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  return now;
}

/** Today's local date as YYYY-MM-DD; changes at midnight and when the app wakes up on a later day. */
export function useToday(): string {
  return toIsoDate(useNow());
}
