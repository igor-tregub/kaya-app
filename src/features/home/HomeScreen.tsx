import type { AppState } from '../../../shared/types';
import styles from './HomeScreen.module.css';

/** Placeholder until Task 10 builds the real home screen. */
export function HomeScreen({ state }: { state: AppState }) {
  return (
    <main className={styles.home}>
      <h1>Kaya</h1>
      <p className={styles.balance}>
        <span aria-hidden="true">⭐</span> <span>{Math.max(0, state.balance)}</span>
      </p>
    </main>
  );
}
