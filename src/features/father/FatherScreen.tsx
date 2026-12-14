import type { ReactNode } from 'react';
import { Link } from 'react-router';
import styles from './FatherScreen.module.css';

/** The plain frame of a father screen: a way back to the menu, a title, and the content. */
export function FatherScreen({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className={styles.screen}>
      <header className={styles.header}>
        <Link to="/dad" className={styles.back}>
          <span aria-hidden="true">←</span> Menu
        </Link>
        <h1>{title}</h1>
      </header>
      {children}
    </main>
  );
}

export { styles as fatherStyles };
