import type { PatternId } from '../../shared/catalog';
import type { Point } from './manifest';

/**
 * The bubble, the one decoration that is drawn in code (design-system §9.2). The pattern shapes are plain polygons in
 * units of the bubble's radius, centre at (0, 0): the same list draws them, masks the paint and tells what a finger touches.
 */
export type PatternShape = { part: 1 | 2; points: Point[] };

/** Radius in units of the tree canvas. */
export const BUBBLE_RADIUS = { small: 30, large: 42 } as const;
/** From the hook down to the top of the ball. */
export const BUBBLE_DROP = 28;

export const bubbleColors = {
  /** Unpainted: the ball, then the two parts of its pattern. */
  plain: ['#FFFFFF', '#B9C8D9', '#DCE5EE'],
  hook: '#8E9AA8',
  cap: '#C9A24A',
  capEdge: '#8A5A0B',
  shine: '#FFFFFF',
  shade: '#000000',
} as const;

const turn = (degrees: number, { x, y }: Point): Point => {
  const a = (degrees * Math.PI) / 180;
  return { x: x * Math.cos(a) - y * Math.sin(a), y: x * Math.sin(a) + y * Math.cos(a) };
};
const move = (dx: number, dy: number, { x, y }: Point): Point => ({ x: x + dx, y: y + dy });
const pt = (x: number, y: number): Point => ({ x, y });
const rect = (x: number, y: number, w: number, h: number): Point[] => [pt(x, y), pt(x + w, y), pt(x + w, y + h), pt(x, y + h)];
const steps = <T>(n: number, make: (i: number) => T): T[] => Array.from({ length: n }, (_, i) => make(i));
const part = (which: 1 | 2, points: Point[]): PatternShape => ({ part: which, points });

const arc = (cx: number, cy: number, r: number, from = 0, to = 360, n = 32) =>
  steps(n + 1, (i) => move(cx, cy, turn(from + ((to - from) * i) / n, pt(r, 0))));
/** A quadratic curve without its first point. */
const quad = (a: Point, b: Point, c: Point, n = 16) =>
  steps(n, (i) => {
    const t = (i + 1) / n;
    const at = (k: 'x' | 'y') => (1 - t) ** 2 * a[k] + 2 * t * (1 - t) * b[k] + t ** 2 * c[k];
    return pt(at('x'), at('y'));
  });
/** A cubic curve without its first point. */
const cubic = (a: Point, b: Point, c: Point, d: Point, n = 14) =>
  steps(n, (i) => {
    const t = (i + 1) / n;
    const u = 1 - t;
    const at = (k: 'x' | 'y') => u ** 3 * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t ** 3 * d[k];
    return pt(at('x'), at('y'));
  });
/** A thick line with round ends. */
function line(a: Point, b: Point, width: number): Point[] {
  const angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
  return [...arc(a.x, a.y, width / 2, angle + 90, angle + 270, 10), ...arc(b.x, b.y, width / 2, angle - 90, angle + 90, 10)];
}

const SPOTS = [
  [0, 0], [-0.62, -0.28], [0.6, -0.3], [-0.5, 0.5], [0.48, 0.52], [0, -0.72], [0, 0.82], [-0.95, 0.15], [0.95, 0.12],
] as const;

const HEART = (() => {
  const c = (...n: [number, number, number, number, number, number, number, number]) =>
    cubic(pt(n[0], n[1]), pt(n[2], n[3]), pt(n[4], n[5]), pt(n[6], n[7]));
  return [
    ...c(0, 10, -14, 0, -11, -10, -5, -10),
    ...c(-5, -10, -2, -10, 0, -7, 0, -5),
    ...c(0, -5, 0, -7, 2, -10, 5, -10),
    ...c(5, -10, 11, -10, 14, 0, 0, 10),
  ].map(({ x, y }) => pt(x / 42, y / 42));
})();

const STAR = steps(10, (i) => turn(-90 + i * 36, pt(i % 2 ? 0.27 * 0.45 : 0.27, 0)));

const FLAKE_LINES = [
  [0, -10, 0, 10], [0, -6, -3, -9], [0, -6, 3, -9], [0, 6, -3, 9], [0, 6, 3, 9],
] as const;
const flake = (cx: number, cy: number, size: number): Point[][] =>
  [0, 60, 120].flatMap((angle) =>
    FLAKE_LINES.map(([x1, y1, x2, y2]) =>
      line(pt(x1, y1), pt(x2, y2), 2.4).map((p) => {
        const { x, y } = turn(angle, p);
        return pt(cx + (x * size) / 10, cy + (y * size) / 10);
      }),
    ),
  );

const band = (top: number, bottom: number): Point[] => [
  pt(-1, top),
  ...quad(pt(-1, top), pt(0, top + 0.32), pt(1, top)),
  pt(1, bottom),
  ...quad(pt(1, bottom), pt(0, bottom + 0.32), pt(-1, bottom)),
];

const SWIRL_ARM = [
  pt(0, 0),
  ...quad(pt(0, 0), pt(0.7, -0.15), pt(0.75, -1)),
  pt(1.3, -0.6),
  ...quad(pt(1.3, -0.6), pt(0.9, 0.1), pt(0, 0)),
];

/** In drawing order: a later shape covers an earlier one. */
export const patternShapes: Record<PatternId, PatternShape[]> = {
  solid: [],
  stripes: [-3, -2, -1, 0, 1, 2, 3].map((k) => part(1, rect(-1.3, k / 2.6 - 1 / 9, 2.6, 1 / 4.5).map((p) => turn(-25, p)))),
  dots: SPOTS.map(([x, y]) => part(1, arc(x, y, 0.17))),
  stars: SPOTS.slice(0, 7).map(([x, y]) => part(1, STAR.map((p) => move(x, y, p)))),
  zigzag: [-0.5, 0, 0.5].flatMap((y) => {
    const corners = [-1.2, -0.8, -0.4, 0, 0.4, 0.8, 1.2].map((x, i) => pt(x, y + (i % 2 ? -0.13 : 0.13)));
    return corners.slice(1).map((to, i) => part(1, line(corners[i]!, to, 0.15)));
  }),
  snowflakes: (
    [[0, 0, 0.5], [-0.68, -0.45, 0.24], [0.68, -0.42, 0.24], [-0.6, 0.6, 0.24], [0.62, 0.58, 0.24]] as const
  ).flatMap(([x, y, size]) => flake(x, y, size).map((points) => part(1, points))),
  hearts: SPOTS.slice(0, 7).map(([x, y]) => part(1, HEART.map((p) => move(x, y, p)))),
  checks: steps(36, (n) => ({ i: Math.floor(n / 6) - 3, j: (n % 6) - 3 }))
    .filter(({ i, j }) => (i + j) % 2 === 0)
    .map(({ i, j }) => part(1, rect(i / 2.6, j / 2.6, 1 / 2.6, 1 / 2.6).map((p) => turn(-12, p)))),
  swirl: steps(6, (i) => part(i % 2 ? 1 : 2, SWIRL_ARM.map((p) => turn(i * 60, p)))),
  bands: [part(1, band(-0.3, 0.25)), part(2, band(-0.08, 0.06))],
  confetti: steps(17, (i) => {
    const far = Math.sqrt(i / 16) * 0.88;
    const at = turn((i * 2.4 * 180) / Math.PI, pt(far, 0));
    return part(i % 2 ? 1 : 2, rect(-0.06, -0.13, 0.14, 0.27).map((p) => move(at.x, at.y, turn(i * 47, p))));
  }),
  diamonds: [
    ...[-1, -0.5, 0, 0.5, 1].map((x, i) =>
      part(i % 2 ? 1 : 2, [pt(x, -0.42), pt(x + 0.25, 0), pt(x, 0.42), pt(x - 0.25, 0)]),
    ),
    part(1, rect(-1, -0.6, 2, 0.1)),
    part(1, rect(-1, 0.5, 2, 0.1)),
  ],
};
