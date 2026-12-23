import { useId } from 'react';
import styles from './BulbIcon.module.css';

/** A lit Christmas bulb on its wire, like the ones she lights in the quiz: the picture of the English button. */
export function BulbIcon() {
  const id = useId();
  return (
    <svg className={styles.bulbIcon} viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <radialGradient id={`${id}-glow`}>
          <stop offset="0.25" className={styles.glowCore} />
          <stop offset="1" className={styles.glowEdge} />
        </radialGradient>
        <radialGradient id={`${id}-bulb`} cx="40%" cy="35%" r="70%">
          <stop offset="0" className={styles.bulbLight} />
          <stop offset="0.55" className={styles.bulbFill} />
          <stop offset="1" className={styles.bulbEdge} />
        </radialGradient>
      </defs>
      <path className={styles.wire} d="M-2 6 Q32 20 66 6" />
      <circle cx="32" cy="40" r="28" fill={`url(#${id}-glow)`} />
      <rect className={styles.cap} x="25" y="12" width="14" height="11" rx="2.5" />
      <ellipse className={styles.bulb} cx="32" cy="39" rx="13" ry="18" fill={`url(#${id}-bulb)`} />
      <ellipse className={styles.shine} cx="27" cy="33" rx="3.5" ry="6.5" />
    </svg>
  );
}
