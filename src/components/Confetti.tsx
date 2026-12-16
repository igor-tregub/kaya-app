import { ornamentPalette } from '../../design-system/tokens/tokens';
import { prefersReducedMotion } from '../lib/motion';
import styles from './Confetti.module.css';

/** Falls once over its positioned parent. Nothing under reduced motion. `snow`: every third piece is a snowball. */
export function Confetti({ pieces = 28, snow = false }: { pieces?: number; snow?: boolean }) {
  if (prefersReducedMotion()) return null;
  return Array.from({ length: pieces }, (_, i) => {
    const flake = snow && i % 3 === 0;
    return (
      <span
        key={i}
        data-confetti
        aria-hidden="true"
        className={`${styles.confetti} ${flake ? styles.flake : ''}`}
        style={{
          left: `${(i * 37 + 11) % 100}%`,
          animationDelay: `${(i * 83) % 500}ms`,
          ...(!flake && { background: ornamentPalette[i % ornamentPalette.length].hex }),
        }}
      />
    );
  });
}
