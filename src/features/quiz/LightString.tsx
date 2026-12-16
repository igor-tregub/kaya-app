import { type CSSProperties, useId } from 'react';
import { ornamentPalette } from '../../../design-system/tokens/tokens';
import styles from './LightString.module.css';

const colours = ornamentPalette.filter((c) => c.id !== 'white' && c.id !== 'silver').map((c) => c.hex);

const WIDTH = 720;
const BULB_GAP = 66;
/** The wire hangs from y 12 at both ends to 34 in the middle. */
const wireY = (x: number) => 12 + 22 * (1 - ((x - WIDTH / 2) / (WIDTH / 2)) ** 2);

/** Progress as a string of Christmas lights: every right answer lights one bulb, and none ever goes out. */
export function LightString({ target, lit, twinkling = false }: { target: number; lit: number; twinkling?: boolean }) {
  const id = useId();
  const gap = Math.max(BULB_GAP, 260 / target);
  return (
    <div
      className={`${styles.lights} ${twinkling ? styles.twinkling : ''}`}
      role="progressbar"
      aria-label="Right answers"
      aria-valuemin={0}
      aria-valuemax={target}
      aria-valuenow={lit}
      aria-valuetext={`${lit} of ${target}`}
    >
      <svg viewBox={`0 0 ${WIDTH} 64`} aria-hidden="true">
        <path className={styles.wire} d={`M0 12 Q${WIDTH / 2} 56 ${WIDTH} 12`} />
        {Array.from({ length: target }, (_, i) => {
          const x = WIDTH / 2 + (i - (target - 1) / 2) * gap;
          const y = wireY(x);
          const glow = `${id}-${i}`;
          return (
            <g
              key={i}
              className={styles.light}
              data-lit={i < lit}
              style={{ '--bulb': colours[i % colours.length] } as CSSProperties}
            >
              <radialGradient id={glow}>
                <stop offset="0.2" className={styles.glowCore} />
                <stop offset="1" className={styles.glowEdge} />
              </radialGradient>
              <circle className={styles.halo} cx={x} cy={y + 20} r={32} fill={`url(#${glow})`} />
              <rect className={styles.cap} x={x - 6} y={y - 3} width={12} height={9} rx={2} />
              <ellipse className={styles.bulb} cx={x} cy={y + 18} rx={10} ry={14} />
              <ellipse className={styles.shine} cx={x - 4} cy={y + 14} rx={3} ry={5} />
            </g>
          );
        })}
      </svg>
    </div>
  );
}
