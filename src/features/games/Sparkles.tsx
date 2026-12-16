import styles from './Sparkles.module.css';

/** Where something new has just appeared, in units of the canvas around it. */
export type Spark = { id: number; x: number; y: number };
export const SPARKLE_MS = 700;

const POINTS = Array.from({ length: 10 }, (_, i) => {
  const r = i % 2 ? 6.75 : 15;
  const a = -Math.PI / 2 + (i * Math.PI) / 5;
  return `${(r * Math.cos(a)).toFixed(1)},${(r * Math.sin(a)).toFixed(1)}`;
}).join(' ');

/** Little stars flying out of one place. */
export function Sparkles({ sparks }: { sparks: Spark[] }) {
  return (
    <g pointerEvents="none" aria-hidden="true">
      {sparks.map(({ id, x, y }) => (
        <g key={id} data-testid="sparkle" transform={`translate(${x} ${y})`}>
          {Array.from({ length: 9 }, (_, i) => {
            const far = 60 + (i % 3) * 22;
            const style = { '--dx': `${far * Math.cos(i * 0.7)}px`, '--dy': `${far * Math.sin(i * 0.7)}px` } as React.CSSProperties;
            return <polygon key={i} points={POINTS} className={styles.spark} style={style} />;
          })}
        </g>
      ))}
    </g>
  );
}
