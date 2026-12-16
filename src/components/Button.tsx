import type { MouseEvent, ReactNode } from 'react';
import styles from './Button.module.css';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'father' | 'game';

export interface ButtonProps {
  variant?: ButtonVariant;
  size?: 'md' | 'lg';
  icon?: ReactNode;
  loading?: boolean;
  disabled?: boolean;
  type?: 'button' | 'submit';
  onClick?: (event: MouseEvent<HTMLButtonElement>) => void;
  children: ReactNode;
}

export function Button({
  variant = 'primary',
  size = 'lg',
  icon,
  loading = false,
  disabled = false,
  type = 'button',
  onClick,
  children,
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`${styles.button} ${styles[variant]} ${styles[size]}`}
      disabled={disabled}
      // Loading uses aria-disabled, not `disabled`, so a focused button keeps focus while it works.
      aria-disabled={loading || undefined}
      aria-busy={loading || undefined}
      onClick={(event) => {
        if (loading) {
          event.preventDefault();
          return;
        }
        onClick?.(event);
      }}
    >
      {/* The label stays in the layout while loading, so the button keeps its width. */}
      <span className={loading ? styles.contentHidden : styles.content}>
        {icon != null && (
          <span className={styles.icon} aria-hidden="true">
            {icon}
          </span>
        )}
        <span>{children}</span>
      </span>
      {loading && (
        <span className={styles.spinner} role="img" aria-label="Loading">
          <span className={styles.flake} aria-hidden="true">
            ❄️
          </span>
        </span>
      )}
    </button>
  );
}
