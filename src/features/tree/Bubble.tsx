import { useId } from 'react';
import type { Bubble as BubbleItem } from '../../../shared/tree';
import { BUBBLE_DROP, BUBBLE_RADIUS, bubbleColors, patternShapes } from '../../art/bubbleArt';
import { pictureOf } from './paintPicture';

/** The light and shade of every bubble in an `<svg>`: draw it once, and give its id to the bubbles. */
export function BubbleGloss({ id }: { id: string }) {
  const { shine, shade } = bubbleColors;
  return (
    <defs>
      <radialGradient id={id} cx="0.35" cy="0.3" r="0.75">
        <stop offset="0" stopColor={shine} stopOpacity="0.55" />
        <stop offset="0.35" stopColor={shine} stopOpacity="0" />
        <stop offset="1" stopColor={shade} stopOpacity="0.35" />
      </radialGradient>
    </defs>
  );
}

/** The white ball of radius `r` around (0, 0) with its pale pattern. */
export function PlainBall({ pattern, r }: Pick<BubbleItem, 'pattern'> & { r: number }) {
  const clip = useId();
  const shapes = patternShapes[pattern];
  return (
    <>
      <circle r={r} fill={bubbleColors.plain[0]} />
      {shapes.length > 0 && (
        <>
          <clipPath id={clip}>
            <circle r={r} />
          </clipPath>
          <g clipPath={`url(#${clip})`}>
            {shapes.map(({ part, points }, i) => (
              <polygon
                key={i}
                points={points.map(({ x, y }) => `${(x * r).toFixed(2)},${(y * r).toFixed(2)}`).join(' ')}
                fill={bubbleColors.plain[part]}
              />
            ))}
          </g>
        </>
      )}
    </>
  );
}

/** Shading, outline and reflections over a ball of radius `r`. */
export function BallShine({ r, gloss, outline = 3 }: { r: number; gloss: string; outline?: number }) {
  const { shine, shade } = bubbleColors;
  return (
    <g pointerEvents="none">
      <circle r={r} fill={`url(#${gloss})`} stroke={shade} strokeOpacity="0.25" strokeWidth={outline} />
      <ellipse
        rx={r * 0.28}
        ry={r * 0.16}
        fill={shine}
        opacity="0.85"
        transform={`translate(${-r * 0.35} ${-r * 0.4}) rotate(-30)`}
      />
      <circle cx={r * 0.38} cy={r * 0.35} r={r * 0.08} fill={shine} opacity="0.6" />
    </g>
  );
}

/** The gold cap on a ball of radius `r`. */
export function BallCap({ r }: { r: number }) {
  return (
    <rect
      x={-r * 0.25}
      y={-r - 12}
      width={r * 0.5}
      height="14"
      rx="3"
      fill={bubbleColors.cap}
      stroke={bubbleColors.capEdge}
      strokeWidth="2"
    />
  );
}

export type BubbleProps = Pick<BubbleItem, 'size' | 'pattern' | 'paint'> & {
  /** Id of the `BubbleGloss` in the same `<svg>`. */
  gloss: string;
};

/** A bubble as an SVG group in tree units, its hook at (0, 0). */
export function Bubble({ size, pattern, paint, gloss }: BubbleProps) {
  const r = BUBBLE_RADIUS[size];
  const picture = paint && pictureOf(pattern, paint);
  return (
    <>
      <path d="M0 0 Q8 10 0 20" stroke={bubbleColors.hook} strokeWidth="3" fill="none" />
      <g transform={`translate(0 ${r + BUBBLE_DROP})`}>
        <BallCap r={r} />
        {picture ? <image href={picture} x={-r} y={-r} width={2 * r} height={2 * r} /> : <PlainBall pattern={pattern} r={r} />}
        <BallShine r={r} gloss={gloss} />
      </g>
    </>
  );
}
