import type { RegisterSWOptions } from 'vite-plugin-pwa/types';

/** Only this soon after the app was opened may it load again by itself: later she is doing something. */
const JUST_OPENED_MS = 10_000;

export type Updates = ReturnType<typeof createUpdates>;

const reloadWhenTakenOver = () =>
  navigator.serviceWorker.addEventListener('controllerchange', () => window.location.reload(), { once: true });

/**
 * The service worker keeps the whole app on the device. A new version is fetched beside the old one and waits;
 * this decides when it may take over, because that loads the page again. See AppUpdater for the rest.
 */
export function createUpdates({
  register,
  now = Date.now,
  reloadAfter = reloadWhenTakenOver,
}: {
  /** `registerSW` of `virtual:pwa-register`. */
  register: (options: RegisterSWOptions) => (reloadPage?: boolean) => Promise<void>;
  now?: () => number;
  /** Arranges for the page to load again once the new version has taken over. */
  reloadAfter?: () => void;
}) {
  let registration: ServiceWorkerRegistration | undefined;
  let waiting = false;
  let started = false;
  let openedAt = now();
  let untouched = true;
  const listeners = new Set<() => void>();

  const takeOver = register({
    onRegisteredSW: (_url, found) => {
      registration = found;
    },
    onNeedRefresh: () => {
      waiting = true;
      listeners.forEach((l) => l());
    },
    // Its own reload is left out when the first version was installed in this same session; ours is not.
    onNeedReload: () => {},
    // No service worker (private window, expired login): the app works as a normal web page.
    onRegisterError: () => {},
  });

  return {
    /** Looks for a new version on the server. */
    check() {
      registration?.update().catch(() => {});
    },
    opened() {
      openedAt = now();
      untouched = true;
      // It did not take over the last time: try again.
      started = false;
    },
    touched() {
      untouched = false;
    },
    waiting: () => waiting,
    /** `quiet`: the home screen with nothing open and nothing under way. */
    mayStart: (quiet: boolean) => waiting && !started && quiet && untouched && now() - openedAt <= JUST_OPENED_MS,
    /** The new version takes over and the page loads again. */
    start() {
      if (!waiting || started) return;
      started = true;
      reloadAfter();
      void takeOver();
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
}
