import { useLayoutEffect } from 'react';
import styles from './FatherModeBar.module.css';

/** At the top of every screen while father mode is on. The rest of the app moves down by its height. */
export function FatherModeBar({ onDone }: { onDone: () => void }) {
  useLayoutEffect(() => {
    const root = document.documentElement;
    // The home scene measures its signs again on "resize": they move when the bar comes or goes.
    const toggle = (on: boolean) => {
      root.toggleAttribute('data-father-mode', on);
      window.dispatchEvent(new Event('resize'));
    };
    toggle(true);
    return () => toggle(false);
  }, []);

  return (
    <section className={styles.bar} aria-label="Dad mode">
      <p className={styles.title}>
        <span className={styles.emoji} aria-hidden="true">
          👨
        </span>
        Dad mode
      </p>
      <button type="button" className={styles.done} onClick={onDone}>
        Done
      </button>
    </section>
  );
}
