import { useEffect, useState } from 'react';
import styles from './PinEntry.module.css';

const LENGTH = 4;

export interface PinEntryProps {
  prompt: string;
  note?: string;
  error?: string | null;
  /** Counts finished tries: the digits are cleared whenever it changes. */
  attempt: number;
  /** The last try was wrong: the dots shake. */
  shake?: boolean;
  disabled?: boolean;
  /** Locked for this many seconds. */
  waitSec?: number;
  onSubmit: (pin: string) => void;
}

/** Four dots and a number pad. Takes digits from the pad and from a hardware keyboard; never shows them. */
export function PinEntry({ prompt, note, error, attempt, shake = false, disabled = false, waitSec = 0, onSubmit }: PinEntryProps) {
  const off = disabled || waitSec > 0;
  const [entry, setEntry] = useState({ digits: '', attempt });
  if (entry.attempt !== attempt) setEntry({ digits: '', attempt });
  const { digits } = entry;
  const full = digits.length === LENGTH;

  const add = (digit: string) => setEntry((e) => (e.digits.length < LENGTH ? { ...e, digits: e.digits + digit } : e));
  const remove = () => setEntry((e) => ({ ...e, digits: e.digits.slice(0, -1) }));
  const submit = () => onSubmit(digits);

  useEffect(() => {
    if (off) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (/^\d$/.test(event.key)) {
        if (!event.repeat) add(event.key);
      } else if (event.key === 'Backspace') {
        remove();
      } else if (event.key === 'Enter') {
        // Enter means OK, also while the last tapped digit key has the focus; other buttons and links keep it.
        const target = event.target instanceof Element ? event.target.closest('button, a') : null;
        if (target && !target.hasAttribute('data-digit')) return;
        if (full && !event.repeat) submit();
      } else {
        return;
      }
      event.preventDefault();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  });

  const digitKey = (digit: string) => (
    <button key={digit} type="button" className={styles.key} data-digit disabled={off} onClick={() => add(digit)}>
      {digit}
    </button>
  );

  return (
    <div className={styles.entry}>
      <div className={styles.head}>
        <p className={styles.prompt}>{prompt}</p>
        <div
          key={attempt}
          role="img"
          aria-label={`${digits.length} of ${LENGTH} digits`}
          className={`${styles.dots} ${shake ? styles.shake : ''}`}
        >
          {Array.from({ length: LENGTH }, (_, i) => (
            <span key={i} className={`${styles.dot} ${i < digits.length ? styles.filled : ''}`} />
          ))}
        </div>
        <p className={styles.error} aria-live="assertive">
          {error}
        </p>
        {waitSec > 0 && (
          <p role="timer" className={styles.prompt}>
            Wait {waitSec} s
          </p>
        )}
        {note && <p className={styles.note}>{note}</p>}
      </div>
      <div className={styles.pad}>
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(digitKey)}
        <button type="button" className={styles.key} aria-label="Delete" disabled={off} onClick={remove}>
          <span aria-hidden="true">⌫</span>
        </button>
        {digitKey('0')}
        <button type="button" className={`${styles.key} ${styles.ok}`} aria-label="OK" disabled={off || !full} onClick={submit}>
          <span aria-hidden="true">✓</span>
        </button>
      </div>
    </div>
  );
}

export interface ChoosePinProps {
  prompt: string;
  error?: string | null;
  disabled?: boolean;
  onChosen: (pin: string) => void;
}

/** A new PIN, entered twice. Different entries start again. */
export function ChoosePin({ prompt, error, disabled, onChosen }: ChoosePinProps) {
  const [first, setFirst] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [different, setDifferent] = useState(false);

  function submit(pin: string) {
    setAttempt(attempt + 1);
    setDifferent(first !== null && first !== pin);
    setFirst(first === null ? pin : null);
    if (first === pin) onChosen(pin);
  }

  return (
    <PinEntry
      prompt={first === null ? prompt : 'Enter the PIN again'}
      note="Remember this PIN. It can't be shown again."
      error={different ? 'The two PINs were different. Start again.' : first === null ? error : null}
      attempt={attempt}
      shake={different}
      disabled={disabled}
      onSubmit={submit}
    />
  );
}
