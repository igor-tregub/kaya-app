import styles from './ChoiceChips.module.css';
import { useRovingRadio } from './useRovingRadio';

export interface ChoiceChipsProps<T extends string> {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  /** After `onChange`, only for a tap, Enter or Space: arrow keys also select but are still moving through the list. */
  onPress?: (value: T) => void;
}

export function ChoiceChips<T extends string>({ label, options, value, onChange, onPress }: ChoiceChipsProps<T>) {
  const roving = useRovingRadio(
    options.length,
    options.findIndex((option) => option.value === value),
    (index) => onChange(options[index].value),
  );

  return (
    <div className={styles.chips} role="radiogroup" aria-label={label}>
      {options.map((option, index) => {
        const checked = option.value === value;
        return (
          <button
            key={option.value}
            ref={roving.register(index)}
            type="button"
            role="radio"
            aria-checked={checked}
            tabIndex={roving.tabIndex(index)}
            className={`${styles.chip} ${checked ? styles.checked : ''}`}
            onClick={() => {
              onChange(option.value);
              onPress?.(option.value);
            }}
            onKeyDown={(event) => roving.onKeyDown(event, index)}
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
