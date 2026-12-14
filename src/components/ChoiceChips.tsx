import { type KeyboardEvent, useRef } from 'react';
import styles from './ChoiceChips.module.css';

export interface ChoiceChipsProps<T extends string> {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}

export function ChoiceChips<T extends string>({ label, options, value, onChange }: ChoiceChipsProps<T>) {
  const chips = useRef<(HTMLButtonElement | null)[]>([]);
  const selectedIndex = options.findIndex((option) => option.value === value);
  // Roving tabindex: one tab stop for the group (the selected chip, or the first when nothing matches).
  const tabStop = selectedIndex === -1 ? 0 : selectedIndex;

  function move(to: number) {
    const index = (to + options.length) % options.length;
    onChange(options[index].value);
    chips.current[index]?.focus();
  }

  function onKeyDown(event: KeyboardEvent, index: number) {
    switch (event.key) {
      case 'ArrowRight':
      case 'ArrowDown':
        move(index + 1);
        break;
      case 'ArrowLeft':
      case 'ArrowUp':
        move(index - 1);
        break;
      case 'Home':
        move(0);
        break;
      case 'End':
        move(options.length - 1);
        break;
      default:
        return;
    }
    event.preventDefault();
  }

  return (
    <div className={styles.chips} role="radiogroup" aria-label={label}>
      {options.map((option, index) => {
        const checked = option.value === value;
        return (
          <button
            key={option.value}
            ref={(el) => {
              chips.current[index] = el;
            }}
            type="button"
            role="radio"
            aria-checked={checked}
            tabIndex={index === tabStop ? 0 : -1}
            className={`${styles.chip} ${checked ? styles.checked : ''}`}
            onClick={() => onChange(option.value)}
            onKeyDown={(event) => onKeyDown(event, index)}
          >
            {checked && (
              <span className={styles.check} aria-hidden="true">
                ✓
              </span>
            )}
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
