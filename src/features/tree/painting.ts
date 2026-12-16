import { colors, type PatternId, patterns } from '../../../shared/catalog';
import { decodePaint, encodePaint, PAINT_PIXELS, PAINT_SIZE } from '../../../shared/paint';
import { patternShapes } from '../../art/bubbleArt';
import type { Point } from '../../art/manifest';

/**
 * Painting a bubble, without a screen. Places are in units of the bubble's radius, centre at (0, 0).
 * A stroke colours a whole layer wherever the brush goes; the part's shape is applied when it is drawn.
 */

/** 0 = the ball, 1 and 2 = its pattern. */
export type Part = 0 | 1 | 2;

/** The brush is 15 % of the bubble wide. */
export const BRUSH_RADIUS = 0.15;
const UNDO_STEPS = 12;

/** A finger is wide: beginning this close to a small shape counts as beginning on it. */
const REACH: Partial<Record<PatternId, number>> = {
  dots: 0.07, stars: 0.06, hearts: 0.06, snowflakes: 0.08, confetti: 0.06, zigzag: 0.04, bands: 0.03,
};

function contains(points: Point[], { x, y }: Point): boolean {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const a = points[i]!;
    const b = points[j]!;
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

/** The part drawn exactly at this place; null outside the bubble. */
export function partAtPoint(pattern: PatternId, at: Point): Part | null {
  if (Math.hypot(at.x, at.y) > 1) return null;
  return patternShapes[pattern].findLast((shape) => contains(shape.points, at))?.part ?? 0;
}

/** The part a stroke beginning here paints; null outside the bubble. */
export function partAt(pattern: PatternId, at: Point): Part | null {
  const here = partAtPoint(pattern, at);
  if (here !== 0) return here;
  const reach = REACH[pattern] ?? 0;
  for (const far of reach ? [reach / 2, reach] : []) {
    for (let a = 0; a < 8; a++) {
      const near = partAtPoint(pattern, { x: at.x + far * Math.cos((a * Math.PI) / 4), y: at.y + far * Math.sin((a * Math.PI) / 4) });
      if (near) return near;
    }
  }
  return 0;
}

const toPixel = (v: number) => ((v + 1) / 2) * PAINT_SIZE;

/** Colours everything within `radius` of the line from one place to the other. */
export function stroke(layer: Uint8Array, from: Point, to: Point, radius: number, color: number): void {
  const [ax, ay, bx, by] = [toPixel(from.x), toPixel(from.y), toPixel(to.x), toPixel(to.y)];
  const r = (radius / 2) * PAINT_SIZE;
  const length2 = (bx - ax) ** 2 + (by - ay) ** 2;
  const first = (a: number, b: number) => Math.max(0, Math.floor(Math.min(a, b) - r));
  const last = (a: number, b: number) => Math.min(PAINT_SIZE - 1, Math.ceil(Math.max(a, b) + r));
  for (let y = first(ay, by); y <= last(ay, by); y++) {
    for (let x = first(ax, bx); x <= last(ax, bx); x++) {
      const [px, py] = [x + 0.5, y + 0.5];
      const along = length2 === 0 ? 0 : Math.min(1, Math.max(0, ((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / length2));
      if (Math.hypot(px - ax - along * (bx - ax), py - ay - along * (by - ay)) <= r) layer[y * PAINT_SIZE + x] = color;
    }
  }
}

/** The big picture on the screen, which is sharper than the stored layers. It follows every change. */
export interface Surface {
  dab(part: Part, from: Point, to: Point, color: number): void;
  fill(part: Part, color: number): void;
  clear(): void;
  /** For Undo: a copy of the picture, or null when there is no memory for one. */
  save(): object | null;
  /** Shows a copy again and takes it back. Without one the layers are drawn. */
  restore(saved: object | null, layers: Uint8Array[]): void;
  /** Takes back a copy that is no longer needed. */
  release(saved: object | null): void;
}

type Step = { layers: Uint8Array[]; picture: object | null };

/** One bubble being painted: its layers, the stroke under the finger, and what Undo brings back. */
export class Painting {
  readonly pattern: PatternId;
  layers: Uint8Array[];
  surface: Surface | null = null;
  private history: Step[] = [];
  private current: { last: Point; part: Part | null; color: number; before: Step } | null = null;

  constructor(pattern: PatternId, paint: string | null) {
    this.pattern = pattern;
    this.layers = (paint && decodePaint(paint, patterns[pattern])) || this.blank();
  }

  private blank = () => Array.from({ length: patterns[this.pattern] }, () => new Uint8Array(PAINT_PIXELS));
  private copy = (): Step => ({ layers: this.layers.map((layer) => layer.slice()), picture: this.surface?.save() ?? null });
  private remember(before: Step) {
    this.history.push(before);
    if (this.history.length <= UNDO_STEPS) return;
    const oldest = this.history.shift()!;
    this.surface?.release(oldest.picture);
  }

  get isWhite() {
    return this.layers.every((layer) => layer.every((color) => color === 0));
  }
  get canUndo() {
    return this.history.length > 0;
  }
  get isPainting() {
    return this.current !== null;
  }

  /** `color` is its position in `colors`. */
  begin(at: Point, color: number): void {
    if (this.current) return;
    this.current = { last: at, part: partAt(this.pattern, at), color: color + 1, before: this.copy() };
    if (this.current.part !== null) this.dab(at, at);
  }

  /** Beginning outside the bubble is fine: the first part she reaches is the one she paints. */
  moveTo(to: Point): void {
    const now = this.current;
    if (!now) return;
    if (now.part === null) {
      const steps = Math.max(1, Math.ceil(Math.hypot(to.x - now.last.x, to.y - now.last.y) / 0.04));
      const from = now.last;
      for (let i = 1; i <= steps && now.part === null; i++) {
        const at = { x: from.x + ((to.x - from.x) * i) / steps, y: from.y + ((to.y - from.y) * i) / steps };
        now.part = partAt(this.pattern, at);
        if (now.part !== null) now.last = at;
      }
    }
    if (now.part !== null) this.dab(now.last, to);
    now.last = to;
  }

  private dab(from: Point, to: Point) {
    const { part, color } = this.current!;
    stroke(this.layers[part!]!, from, to, BRUSH_RADIUS, color);
    this.surface?.dab(part!, from, to, color - 1);
  }

  /** The finger is up, or the system took the touch away: what is painted stays. */
  end(): void {
    const now = this.current;
    this.current = null;
    if (!now) return;
    if (now.part !== null) this.remember(now.before);
    else this.surface?.release(now.before.picture);
  }

  /** The whole part in one colour. */
  fill(part: Part, color: number): void {
    const before = this.copy();
    this.layers[part]!.fill(color + 1);
    this.surface?.fill(part, color);
    this.remember(before);
  }

  wash(): void {
    const before = this.copy();
    this.layers = this.blank();
    this.surface?.clear();
    this.remember(before);
  }

  undo(): void {
    const before = this.history.pop();
    if (!before) return;
    this.layers = before.layers;
    this.surface?.restore(before.picture, before.layers);
  }

  toPaint(): string | null {
    return this.isWhite ? null : encodePaint(this.layers);
  }
}

/** The colours to be seen in a stored painting, the biggest first, e.g. for its name. */
export function colorsIn(pattern: PatternId, paint: string | null): (typeof colors)[number][] {
  const layers = paint && decodePaint(paint, patterns[pattern]);
  if (!layers) return ['white'];
  const seen = new Map<number, number>();
  // Every eighth pixel is enough to name the colours.
  for (let y = 4; y < PAINT_SIZE; y += 8) {
    for (let x = 4; x < PAINT_SIZE; x += 8) {
      const part = partAtPoint(pattern, { x: ((x + 0.5) / PAINT_SIZE) * 2 - 1, y: ((y + 0.5) / PAINT_SIZE) * 2 - 1 });
      if (part === null) continue;
      const color = layers[part]![y * PAINT_SIZE + x]! || colors.indexOf('white') + 1;
      seen.set(color, (seen.get(color) ?? 0) + 1);
    }
  }
  return [...seen].sort((a, b) => b[1] - a[1]).map(([color]) => colors[color - 1]!);
}
