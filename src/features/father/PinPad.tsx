import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Sheet } from '../../components/Sheet';
import { ApiError, OfflineError } from '../../lib/api';
import { useAppState } from '../../state/useAppState';
import { PinCancelledError, type PinResult } from './fatherSession';
import { ChoosePin, PinEntry } from './PinEntry';

export interface PinPadProps {
  /** On 'ok' the owner takes the pad away. */
  enter: (pin: string) => Promise<PinResult>;
  setupPin: (pin: string) => Promise<void>;
  onClose: () => void;
}

const failure = (error: unknown) =>
  error instanceof OfflineError ? 'No internet. Try again.' : 'Something went wrong. Try again.';
const hasCode = (error: unknown, code: string) => error instanceof ApiError && error.code === code;

/** The way into father mode: asks for the PIN, or lets Dad choose one on first use. */
export function PinPad({ enter, setupPin, onClose }: PinPadProps) {
  const client = useQueryClient();
  const { data } = useAppState();
  // Later answers of the server (pin_not_set, pin_already_set) correct an out-of-date state.
  const [choosing, setChoosing] = useState(data?.pinIsSet === false);
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ error: string; wrong?: boolean } | null>(null);
  const [lockedUntil, setLockedUntil] = useState(0);
  const waitSec = useSecondsUntil(lockedUntil);

  const open = useRef(true);
  useEffect(() => {
    open.current = true;
    return () => {
      open.current = false;
    };
  }, []);

  const refreshState = () => void client.invalidateQueries({ queryKey: ['state'] });

  async function check(pin: string) {
    setBusy(true);
    setResult(null);
    setLockedUntil(0);
    try {
      const answer = await enter(pin);
      if (answer === 'ok') return;
      if ('wrong' in answer) {
        const tries = answer.wrong === 1 ? '1 try left' : `${answer.wrong} tries left`;
        setResult({ error: `Wrong PIN. ${tries}`, wrong: true });
      } else {
        setResult({ error: 'Too many wrong tries.', wrong: true });
        setLockedUntil(Date.now() + answer.lockedSec * 1000);
      }
    } catch (error) {
      if (error instanceof PinCancelledError) return;
      if (hasCode(error, 'pin_not_set')) {
        setChoosing(true);
        refreshState();
      } else {
        setResult({ error: failure(error) });
      }
    }
    setAttempt((n) => n + 1);
    setBusy(false);
  }

  async function choose(pin: string) {
    setBusy(true);
    setResult(null);
    try {
      await setupPin(pin);
    } catch (error) {
      if (hasCode(error, 'pin_already_set')) {
        setChoosing(false);
        refreshState();
        setResult({ error: 'A PIN is already set. Enter it.' });
      } else {
        setResult({ error: failure(error) });
      }
      setBusy(false);
      return;
    }
    refreshState();
    // Closed meanwhile: the PIN is set, but father mode must not open.
    if (!open.current) return;
    setChoosing(false);
    await check(pin);
  }

  return (
    <Sheet open title="Dad mode" onClose={onClose}>
      {choosing ? (
        <ChoosePin prompt="Choose a 4-digit PIN" error={result?.error} disabled={busy} onChosen={(pin) => void choose(pin)} />
      ) : (
        <PinEntry
          prompt="Enter your PIN"
          error={lockedUntil > 0 && waitSec === 0 ? null : result?.error}
          attempt={attempt}
          shake={result?.wrong}
          waitSec={waitSec}
          disabled={busy}
          onSubmit={(pin) => void check(pin)}
        />
      )}
    </Sheet>
  );
}

/** Whole seconds until `time`, counting down to 0. */
function useSecondsUntil(time: number): number {
  const [now, setNow] = useState(() => Date.now());
  const left = Math.max(0, Math.ceil((time - now) / 1000));

  // Before painting: `now` may be old when a new time arrives.
  useLayoutEffect(() => {
    if (time <= Date.now()) return;
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      const current = Date.now();
      setNow(current);
      if (current < time) timer = setTimeout(tick, (time - current) % 1000 || 1000);
    };
    tick();
    return () => clearTimeout(timer);
  }, [time]);

  return left;
}
