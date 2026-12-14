import { type KeyboardEvent } from 'react';
import styles from './Stepper.module.css';
import { usePopKey } from './usePop';

export interface StepperProps {
  label: string;
  value: number;
  min?: number;
  max?: number;
  onChange: (value: number) => void;
}

export function Stepper({ label, value, min = 0, max = 30, onChange }: StepperProps) {
  const popKey = usePopKey(value);
  const atMin = value <= min;
  const atMax = value >= max;

  function set(next: number) {
    const clamped = Math.min(max, Math.max(min, next));
    if (clamped !== value) onChange(clamped);
  }

  function onKeyDown(event: KeyboardEvent) {
    switch (event.key) {
      case 'ArrowUp':
      case 'ArrowRight':
        set(value + 1);
        break;
      case 'ArrowDown':
      case 'ArrowLeft':
        set(value - 1);
        break;
      case 'Home':
        set(min);
        break;
      case 'End':
        set(max);
        break;
      default:
        return;
    }
    event.preventDefault();
  }

  return (
    <div className={styles.stepper}>
      {/* aria-disabled (not `disabled`) so focus is not lost when a limit is reached. */}
      <button
        type="button"
        className={styles.button}
        aria-label={`Decrease ${label}`}
        aria-disabled={atMin}
        onClick={() => set(value - 1)}
      >
        <span aria-hidden="true">−</span>
      </button>
      <div
        role="spinbutton"
        tabIndex={0}
        aria-label={label}
        aria-valuenow={value}
        aria-valuemin={min}
        aria-valuemax={max}
        className={styles.value}
        onKeyDown={onKeyDown}
      >
        <span key={popKey} className={popKey > 0 ? styles.bump : undefined}>
          {value}
        </span>
      </div>
      <button
        type="button"
        className={styles.button}
        aria-label={`Increase ${label}`}
        aria-disabled={atMax}
        onClick={() => set(value + 1)}
      >
        <span aria-hidden="true">+</span>
      </button>
    </div>
  );
}
