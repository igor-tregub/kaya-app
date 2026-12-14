import type { ReactNode } from 'react';
import styles from './EmptyState.module.css';

export interface EmptyStateProps {
  emoji: string;
  text: string;
  /** Usually a `<Button>`. */
  action?: ReactNode;
}

export function EmptyState({ emoji, text, action }: EmptyStateProps) {
  return (
    <div className={styles.empty}>
      <span className={styles.emoji} aria-hidden="true">
        {emoji}
      </span>
      <p className={styles.text}>{text}</p>
      {action}
    </div>
  );
}
