import type { RegisterSWOptions } from 'vite-plugin-pwa/types';

/** Only this soon after the app was opened may it load again by itself: later she is doing something. */
const JUST_OPENED_MS = 10_000;

export type Updates = ReturnType<typeof createUpdates>;

/** The page as this file needs it. */
const browserPage = {
  reload: () => window.location.reload(),
  /** Calls the listener whenever a version takes over this page; `hadOne`: it ran under another one before. */
  onTakenOver(listener: (hadOne: boolean) => void) {
    if (!('serviceWorker' in navigator)) return;
    let hadOne = navigator.serviceWorker.controller !== null;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      listener(hadOne);
      hadOne = true;
    });
  },
};

/**
 * The service worker keeps the whole app on the device. A new version is fetched beside the old one and waits;
 * this decides when it may take over, because that loads the page again. See AppUpdater for the rest.
 */
export function createUpdates({
  register,
  now = Date.now,
  page = browserPage,
}: {
  /** `registerSW` of `virtual:pwa-register`. */
  register: (options: RegisterSWOptions) => (reloadPage?: boolean) => Promise<void>;
  now?: () => number;
  page?: typeof browserPage;
}) {
  let registration: ServiceWorkerRegistration | undefined;
  let waiting = false;
  let started = false;
  /** Another window has started a new version: the files of the one running here are gone. */
  let replaced = false;
  let openedAt = now();
  let untouched = true;
  const listeners = new Set<() => void>();
  const tell = () => listeners.forEach((l) => l());

  const takeOver = register({
    onRegisteredSW: (_url, found) => {
      registration = found;
    },
    onNeedRefresh: () => {
      waiting = true;
      tell();
    },
    // Its own reload is left out when the first version was installed in this same session; ours (below) is not.
    onNeedReload: () => {},
    // No service worker (private window, expired login): the app works as a normal web page.
    onRegisterError: () => {},
  });

  page.onTakenOver((hadOne) => {
    if (started) return page.reload();
    if (!hadOne) return;
    replaced = true;
    tell();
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
    mayStart: (quiet: boolean) => (waiting || replaced) && !started && quiet && untouched && now() - openedAt <= JUST_OPENED_MS,
    /** The new version takes over and the page loads again. */
    start() {
      if (!(waiting || replaced) || started) return;
      started = true;
      if (replaced) return page.reload();
      void takeOver();
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
}
