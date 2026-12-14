import { type KeyboardEvent, type ReactNode, useRef } from 'react';
import { speak } from '../lib/speech';
import styles from './OptionGrid.module.css';

export interface OptionGridProps {
  label: string;
  options: { id: string; label: string; render(): ReactNode }[];
  /** Selected id; null = none. */
  value: string | null;
  allowNone?: boolean;
  /** Speak the English name on tap. */
  speakLabel?: boolean;
  onChange: (id: string | null) => void;
}

interface Cell {
  id: string | null;
  label: string;
  art: ReactNode;
}

export function OptionGrid({ label, options, value, allowNone = false, speakLabel = false, onChange }: OptionGridProps) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const cells: Cell[] = [
    ...(allowNone ? [{ id: null, label: 'None', art: '🚫' } satisfies Cell] : []),
    ...options.map((option) => ({ id: option.id, label: option.label, art: option.render() })),
  ];
  const selectedIndex = cells.findIndex((cell) => cell.id === value);
  const tabStop = selectedIndex === -1 ? 0 : selectedIndex;

  function choose(index: number) {
    const cell = cells[index];
    if (speakLabel && cell.id !== null) speak(cell.label);
    onChange(cell.id);
  }

  function move(to: number) {
    const index = (to + cells.length) % cells.length;
    choose(index);
    refs.current[index]?.focus();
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
        move(cells.length - 1);
        break;
      default:
        return;
    }
    event.preventDefault();
  }

  return (
    <div className={styles.grid} role="radiogroup" aria-label={label}>
      {cells.map((cell, index) => {
        const checked = cell.id === value;
        return (
          <button
            key={cell.id ?? '__none'}
            ref={(el) => {
              refs.current[index] = el;
            }}
            type="button"
            role="radio"
            aria-checked={checked}
            aria-label={cell.label}
            tabIndex={index === tabStop ? 0 : -1}
            className={`${styles.cell} ${checked ? styles.checked : ''}`}
            onClick={() => choose(index)}
            onKeyDown={(event) => onKeyDown(event, index)}
          >
            {checked && (
              <span className={styles.check} aria-hidden="true">
                ✓
              </span>
            )}
            <span className={styles.art} aria-hidden="true">
              {cell.art}
            </span>
            <span className={styles.label} aria-hidden="true">
              {cell.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}
