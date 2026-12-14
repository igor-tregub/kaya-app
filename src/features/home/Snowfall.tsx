import { type CSSProperties, useState } from 'react';
import { prefersReducedMotion } from '../../lib/motion';
import { usePageHidden } from '../../lib/usePageHidden';
import styles from './Snowfall.module.css';

const FLAKES = 30;

function snowfallAllowed(): boolean {
  const themed = getComputedStyle(document.documentElement).getPropertyValue('--theme-snowfall').trim() === '1';
  return themed && !prefersReducedMotion();
}

/** Every flake gets its own size, speed and drift, and starts somewhere along its way down. */
function randomFlake(): CSSProperties {
  const size = 4 + Math.random() * 8;
  return {
    left: `${Math.random() * 100}%`,
    width: size,
    height: size,
    opacity: 0.5 + Math.random() * 0.5,
    animationDuration: `${8 + Math.random() * 10}s`,
    animationDelay: `${-Math.random() * 18}s`,
    '--drift': `${(Math.random() - 0.5) * 120}px`,
  } as CSSProperties;
}

/** Falling snow over its positioned parent; decoration only. */
export function Snowfall() {
  const hidden = usePageHidden();
  const [flakes] = useState(() => (snowfallAllowed() ? Array.from({ length: FLAKES }, randomFlake) : []));
  if (flakes.length === 0) return null;
  return (
    <div className={`${styles.snow} ${hidden ? styles.paused : ''}`} aria-hidden="true">
      {flakes.map((style, i) => (
        <span key={i} className={styles.flake} style={style} />
      ))}
    </div>
  );
}
