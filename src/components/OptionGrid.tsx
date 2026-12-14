import type { ReactNode } from 'react';
import { speak } from '../lib/speech';
import styles from './OptionGrid.module.css';
import { useRovingRadio } from './useRovingRadio';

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
  const cells: Cell[] = [
    ...(allowNone ? [{ id: null, label: 'None', art: '🚫' } satisfies Cell] : []),
    ...options.map((option) => ({ id: option.id, label: option.label, art: option.render() })),
  ];

  function choose(index: number) {
    const cell = cells[index];
    if (speakLabel && cell.id !== null) speak(cell.label);
    onChange(cell.id);
  }

  const roving = useRovingRadio(
    cells.length,
    cells.findIndex((cell) => cell.id === value),
    choose,
  );

  return (
    <div className={styles.grid} role="radiogroup" aria-label={label}>
      {cells.map((cell, index) => {
        const checked = cell.id === value;
        return (
          <button
            key={cell.id ?? '__none'}
            ref={roving.register(index)}
            type="button"
            role="radio"
            aria-checked={checked}
            aria-label={cell.label}
            tabIndex={roving.tabIndex(index)}
            className={`${styles.cell} ${checked ? styles.checked : ''}`}
            onClick={() => choose(index)}
            onKeyDown={(event) => roving.onKeyDown(event, index)}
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
