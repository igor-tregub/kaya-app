import { api, ApiError } from '../../lib/api';

/** Nobody entered the PIN: the pad was closed, or father mode ended. Not worth a message. */
export class PinCancelledError extends Error {
  constructor() {
    super('pin cancelled');
    this.name = 'PinCancelledError';
  }
}

export type PinResult = 'ok' | { wrong: number } | { lockedSec: number };

export interface FatherState {
  /** Only ever in memory. It may have expired on the server; then the next request asks for the PIN. */
  token: string | null;
  /** The PinPad is open. */
  asking: boolean;
}

export type FatherSession = ReturnType<typeof createFatherSession>;

const isFatherRequired = (error: unknown) => error instanceof ApiError && error.code === 'father_required';

/** Owns the father session: the token, the one open PIN question, and requests that need both. */
export function createFatherSession() {
  let state: FatherState = { token: null, asking: false };
  const listeners = new Set<() => void>();
  let question: { promise: Promise<void>; resolve(): void; reject(error: Error): void } | null = null;
  /** Changes whenever father mode ends, so answers from before are recognised. */
  let epoch = 0;
  /** Counts the PIN questions Dad closed: a request that started before one must not bring it back. */
  let cancels = 0;

  function set(next: FatherState) {
    state = next;
    listeners.forEach((listener) => listener());
  }

  function endSession(token: string) {
    // Best effort: the server forgets it after 5 minutes anyway.
    api('/api/father/session', { method: 'DELETE', father: token, keepalive: true }).catch(() => {});
  }

  function requirePin(): Promise<void> {
    if (!question) {
      let resolve!: () => void;
      let reject!: (error: Error) => void;
      const promise = new Promise<void>((res, rej) => {
        resolve = res;
        reject = rej;
      });
      question = { promise, resolve, reject };
      set({ ...state, asking: true });
    }
    return question.promise;
  }

  function cancelPin() {
    const cancelled = question;
    if (!cancelled) return;
    question = null;
    cancels++;
    set({ ...state, asking: false });
    cancelled.reject(new PinCancelledError());
  }

  function exit() {
    const { token } = state;
    epoch++;
    set({ ...state, token: null });
    cancelPin();
    if (token) endSession(token);
  }

  async function enter(pin: string): Promise<PinResult> {
    const asked = question;
    const started = epoch;
    let token: string;
    try {
      ({ token } = await api<{ token: string }>('/api/father/session', { method: 'POST', body: { pin } }));
    } catch (error) {
      if (error instanceof ApiError && error.code === 'wrong_pin') return { wrong: Number(error.body.attemptsLeft) };
      if (error instanceof ApiError && error.code === 'locked') return { lockedSec: Number(error.body.retryAfterSec) };
      throw error;
    }
    if (question !== asked || epoch !== started) {
      endSession(token);
      throw new PinCancelledError();
    }
    question = null;
    set({ token, asking: false });
    asked?.resolve();
    return 'ok';
  }

  async function setupPin(pin: string): Promise<void> {
    await api('/api/father/pin/setup', { method: 'POST', body: { pin } });
  }

  /** A father request. If the session has expired it asks for the PIN, then sends the same request once more. */
  async function call<T>(path: string, init: { method?: string; body?: unknown; signal?: AbortSignal } = {}): Promise<T> {
    // No session: father mode has ended (the PIN is asked for by the gate, never by a request).
    if (!state.token) throw new PinCancelledError();
    const started = epoch;
    const asked = cancels;
    const used = state.token;
    try {
      return await api<T>(path, { ...init, father: true });
    } catch (error) {
      if (!isFatherRequired(error)) throw error;
    }
    if (epoch !== started || cancels !== asked) throw new PinCancelledError();
    // With a newer token already there, the PIN was entered while this request was on its way.
    if (state.token === used) await requirePin();
    return api<T>(path, { ...init, father: true });
  }

  return {
    getState: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    enter,
    setupPin,
    requirePin,
    cancelPin,
    exit,
    call,
  };
}
