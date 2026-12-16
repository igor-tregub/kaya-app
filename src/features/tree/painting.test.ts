import { patternIds, patterns } from '../../../shared/catalog';
import { PAINT_SIZE } from '../../../shared/paint';
import { vi } from 'vitest';
import { colorsIn, Painting, type Part, partAt, partAtPoint, stroke, type Surface } from './painting';

const RED = 0;
const BLUE = 7;
const at = (x: number, y: number) => ({ x, y });
/** Which layers have any colour. */
const painted = (p: Painting) => p.layers.flatMap((layer, i) => (layer.some((c) => c > 0) ? [i] : []));
/** The colour seen at a place. */
const seen = (p: Painting, x: number, y: number) => {
  const pixel = (v: number) => Math.floor(((v + 1) / 2) * PAINT_SIZE);
  return p.layers[partAtPoint(p.pattern, at(x, y))!]![pixel(y) * PAINT_SIZE + pixel(x)];
};
/** Some place on each part, found by looking over the whole bubble. */
function placeOn(pattern: (typeof patternIds)[number], part: Part) {
  for (let y = -0.9; y < 0.9; y += 0.03) for (let x = -0.9; x < 0.9; x += 0.03) if (partAt(pattern, at(x, y)) === part) return at(x, y);
  throw new Error(`${pattern} has no part ${part}`);
}

it('finds the parts', () => {
  expect(partAt('solid', at(0, 0))).toBe(0);
  expect(partAt('stars', at(0, 0))).toBe(1);
  expect(partAt('stars', at(0.3, 0.05))).toBe(0);
  expect(partAt('bands', at(0, 0.15))).toBe(2);
  expect(partAt('bands', at(0, 0.37))).toBe(1);
  expect(partAt('stars', at(0.8, 0.8))).toBeNull();
  // Right beside a dot still counts as the dot.
  expect(partAtPoint('dots', at(0.2, 0))).toBe(0);
  expect(partAt('dots', at(0.2, 0))).toBe(1);
});

it.each(patternIds)('%s: a stroke over the whole bubble colours only the part where it began', (pattern) => {
  for (let part = 0; part < patterns[pattern]; part++) {
    const p = new Painting(pattern, null);
    p.begin(placeOn(pattern, part as Part), RED);
    for (const [x, y] of [[-1, -1], [1, 1], [1, -1], [-1, 1], [0, -1], [0, 1]] as const) p.moveTo(at(x, y));
    p.end();
    expect(painted(p)).toEqual([part]);
  }
});

it('a stroke that begins outside takes the first part it reaches, also in one quick move', () => {
  const slow = new Painting('bands', null);
  slow.begin(at(0, -1.4), RED);
  expect(painted(slow)).toEqual([]);
  slow.moveTo(at(0, -0.9));
  slow.moveTo(at(0, 0.15));
  expect(painted(slow)).toEqual([0]);

  const quick = new Painting('bands', null);
  quick.begin(at(0, -1.4), RED);
  quick.moveTo(at(0, 1.4));
  quick.end();
  expect(painted(quick)).toEqual([0]);
});

it('a stroke that never touches the bubble leaves nothing to undo', () => {
  const p = new Painting('solid', null);
  p.begin(at(-1.4, -1.4), RED);
  p.moveTo(at(1.4, -1.4));
  p.end();
  expect([p.isWhite, p.canUndo]).toEqual([true, false]);
});

it('paints without gaps between two places far apart', () => {
  const layer = new Uint8Array(PAINT_SIZE * PAINT_SIZE);
  stroke(layer, at(-0.8, 0), at(0.8, 0), 0.15, 3);
  const row = layer.subarray(64 * PAINT_SIZE, 65 * PAINT_SIZE);
  expect(row.indexOf(3)).toBeLessThan(8);
  expect(row.lastIndexOf(3)).toBeGreaterThan(119);
  expect(row.filter((c) => c === 3)).toHaveLength(row.lastIndexOf(3) - row.indexOf(3) + 1);
});

it('undoes one stroke at a time, and a wash; keeps 12 steps', () => {
  const p = new Painting('solid', null);
  const dot = (x: number, color: number) => {
    p.begin(at(x, 0), color);
    p.end();
  };
  dot(-0.5, RED);
  dot(0.5, BLUE);
  p.wash();
  expect(p.isWhite).toBe(true);
  p.undo();
  expect([seen(p, -0.5, 0), seen(p, 0.5, 0)]).toEqual([RED + 1, BLUE + 1]);
  p.undo();
  expect([seen(p, -0.5, 0), seen(p, 0.5, 0)]).toEqual([RED + 1, 0]);
  p.undo();
  expect([p.isWhite, p.canUndo]).toEqual([true, false]);
  for (let i = 0; i < 15; i++) dot(0, i % 12);
  for (let i = 0; i < 12; i++) p.undo();
  expect([p.canUndo, p.isWhite]).toEqual([false, false]);
});

it('goes on from a stored painting; all white is stored as nothing', () => {
  const p = new Painting('stars', null);
  expect(p.toPaint()).toBeNull();
  p.fill(1, BLUE);
  const paint = p.toPaint()!;
  expect(new Painting('stars', paint).layers).toEqual(p.layers);
  expect(new Painting('swirl', paint).isWhite).toBe(true);
  expect(colorsIn('stars', paint)).toEqual(['white', 'blue']);
  expect(colorsIn('stars', null)).toEqual(['white']);
});

it('gives every picture kept for Undo back, so that at most 13 exist', () => {
  let kept = 0;
  let most = 0;
  const give = () => void kept--;
  const surface: Surface = {
    dab: vi.fn(), fill: vi.fn(), clear: vi.fn(),
    save: () => {
      most = Math.max(most, ++kept);
      return {};
    },
    restore: vi.fn(give),
    release: vi.fn(give),
  };
  const p = new Painting('solid', null);
  p.surface = surface;
  for (let i = 0; i < 40; i++) {
    // Every other touch misses the bubble.
    p.begin(i % 2 ? at(0, 0) : at(-2, -2), RED);
    p.end();
  }
  expect(kept).toBe(12);
  expect(most).toBe(13);
  while (p.canUndo) p.undo();
  expect(kept).toBe(0);
});
