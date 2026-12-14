import type { ReactNode } from 'react';
import styles from './MessageScreen.module.css';

export { styles as messageStyles };

/** A full-screen emoji, a title and an optional action: sign-in, offline, coming soon. */
export function MessageScreen({ emoji, title, children }: { emoji: string; title: string; children?: ReactNode }) {
  return (
    <main className={styles.screen}>
      <span className={styles.emoji} aria-hidden="true">
        {emoji}
      </span>
      <h1 className={styles.title}>{title}</h1>
      {children}
    </main>
  );
}
