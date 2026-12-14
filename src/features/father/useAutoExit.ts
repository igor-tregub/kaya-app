import { useEffect } from 'react';

/** Matches the server session, which also lasts 5 minutes after its last use. */
export const IDLE_MS = 5 * 60_000;

const SIGNS_OF_LIFE = ['pointerdown', 'pointermove', 'keydown', 'input', 'wheel'] as const;

/** Ends father mode after 5 minutes without a touch or key, and as soon as the app goes to the background. */
export function useAutoExit(active: boolean, exit: () => void) {
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') exit();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [exit]);

  useEffect(() => {
    if (!active) return;
    let deadline = Date.now() + IDLE_MS;
    let timer = setTimeout(exit, IDLE_MS);
    const extend = () => {
      // A sleeping iPad freezes timers; the first touch afterwards must not revive an old session.
      if (Date.now() >= deadline) return exit();
      deadline = Date.now() + IDLE_MS;
      clearTimeout(timer);
      timer = setTimeout(exit, IDLE_MS);
    };
    SIGNS_OF_LIFE.forEach((type) => window.addEventListener(type, extend, { capture: true, passive: true }));
    return () => {
      clearTimeout(timer);
      SIGNS_OF_LIFE.forEach((type) => window.removeEventListener(type, extend, { capture: true }));
    };
  }, [active, exit]);
}
