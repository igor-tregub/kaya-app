import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useToast } from '../../components/toast-context';
import { ApiError, OfflineError, SignInError } from '../../lib/api';
import { TRY_AGAIN } from '../record/pendingSave';
import { PinCancelledError } from './fatherSession';

const isRefusal = (error: unknown): error is ApiError =>
  error instanceof ApiError && error.status >= 400 && error.status < 500;

/**
 * A change Dad makes: one request at a time, the messages of design-system 5.6, and fresh lists afterwards.
 * It is never sent again without a tap. `onDone` runs only while the screen that started it is still there.
 * `messages` gives refusals a better text, by error code.
 */
export function useFatherAction<T>(run: () => Promise<T>, onDone: (result: T) => void, messages: Record<string, string> = {}) {
  const client = useQueryClient();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const mounted = useRef(false);
  const toastShown = useRef(false);

  // "Try again" sends what is on the screen when it is tapped.
  const latest = useRef({ run, onDone });
  useEffect(() => {
    latest.current = { run, onDone };
  });

  function clearToast() {
    if (toastShown.current) toast.dismiss();
    toastShown.current = false;
  }

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      // Its "Try again" belongs to a form that is gone.
      clearToast();
    };
  }, []);

  function report(error: unknown) {
    if (error instanceof PinCancelledError || error instanceof SignInError) return;
    const refused = isRefusal(error);
    const text =
      error instanceof OfflineError ? 'No internet.' : ((refused && messages[error.code]) || 'Something went wrong.');
    toastShown.current = true;
    // The same request would be refused again, so there is nothing to retry.
    toast.attention(text, refused ? undefined : { label: TRY_AGAIN, onClick: () => void start() });
  }

  async function start() {
    if (running.current || !mounted.current) return;
    running.current = true;
    setBusy(true);
    clearToast();
    let outcome: { result: T } | { error: unknown };
    try {
      outcome = { result: await latest.current.run() };
    } catch (error) {
      outcome = { error };
    }
    running.current = false;
    if (mounted.current) {
      setBusy(false);
      if ('result' in outcome) latest.current.onDone(outcome.result);
      else report(outcome.error);
    }
    // Also after a failure: an answer can get lost after the server has made the change.
    if (!('error' in outcome && outcome.error instanceof PinCancelledError)) {
      void client.invalidateQueries({ queryKey: ['state'] });
      void client.invalidateQueries({ queryKey: ['father'] });
    }
  }

  return { busy, start: () => void start() };
}
