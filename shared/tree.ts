import {
  garlands,
  type GarlandId,
  type OrnamentId,
  ornaments,
  type PatternId,
  patternIds,
  patterns,
  type StarId,
  stars,
  type TinselId,
  tinsels,
} from './catalog';
import { decodePaint } from './paint';

/** The tree's own canvas (design-system §9.2). Saved places are 0..1 of it. */
export const TREE_CANVAS = { width: 1000, height: 1200 } as const;

export type HangingSize = 'small' | 'large';

export type Bubble = {
  kind: 'bubble';
  pattern: PatternId;
  /** What she has painted (`shared/paint.ts`); null = all white. */
  paint: string | null;
  size: HangingSize;
};
export type Ornament = { kind: 'ornament'; ornament: OrnamentId; size: HangingSize };

/** An item on the tree. `x`, `y` mark its hook, not its centre. */
export type HangingItem = { uid: string; x: number; y: number } & (Bubble | Ornament);

export type Tree = {
  star: StarId | null;
  /** Oldest first: later ones hang in front. */
  hanging: HangingItem[];
  /** Rows 1–3, top to bottom. */
  tinsel: (TinselId | null)[];
  garland: (GarlandId | null)[];
};

export const EMPTY_TREE: Tree = {
  star: null,
  hanging: [],
  tinsel: [null, null, null],
  garland: [null, null, null],
};

export const TREE_LIMITS = { hanging: 30, rows: 3 } as const;

type Point = { x: number; y: number };

// The drawn tiers, each reaching 40 units below its branches, so that things can hang from their tips.
const RIGHT_EDGE = [
  [670, 410], [670, 450], [628, 450], [765, 610], [765, 650], [694, 650], [855, 800], [855, 840], [770, 840], [930, 960],
] as const;

/** Where a hook may be, in units of the tree canvas. */
export const TREE_OUTLINE: Point[] = [
  { x: 500, y: 125 },
  ...RIGHT_EDGE.map(([x, y]) => ({ x, y })),
  ...[...RIGHT_EDGE].reverse().map(([x, y]) => ({ x: 1000 - x, y })),
];

/** Whether something can hang at (x, y), in 0..1 of the tree canvas. */
export function isInsideTree(x: number, y: number): boolean {
  const px = x * TREE_CANVAS.width;
  const py = y * TREE_CANVAS.height;
  let inside = false;
  TREE_OUTLINE.forEach((a, i) => {
    const b = TREE_OUTLINE.at(i - 1)!;
    if (a.y > py !== b.y > py && px < ((b.x - a.x) * (py - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  });
  return inside;
}

const toPlace = ([x, y]: readonly [number, number]): Point => ({ x: x / TREE_CANVAS.width, y: y / TREE_CANVAS.height });

/** A grid over the tree, a little away from its edge; the first one is the middle. */
export const FREE_SPOTS: Point[] = [toPlace([500, 480])];
for (let y = 200; y <= 930; y += 70) {
  for (let x = 100; x <= 900; x += 80) {
    if ([x - 30, x, x + 30].every((at) => isInsideTree(at / TREE_CANVAS.width, y / TREE_CANVAS.height))) {
      FREE_SPOTS.push(toPlace([x, y]));
    }
  }
}

const distance = (a: Point, b: Point) =>
  Math.hypot((a.x - b.x) * TREE_CANVAS.width, (a.y - b.y) * TREE_CANVAS.height);

/** A good place for one more item: the spot farthest from everything that hangs there. */
export function freeSpot(tree: Tree): Point {
  let best = FREE_SPOTS[0]!;
  let room = -1;
  for (const spot of FREE_SPOTS) {
    const nearest = Math.min(...tree.hanging.map((item) => distance(item, spot)));
    if (nearest > room) {
      best = spot;
      room = nearest;
    }
  }
  return best;
}

export type TreeError =
  | 'invalid_body'
  | 'unknown_item'
  | 'invalid_paint'
  | 'outside_tree'
  | 'too_many_ornaments'
  | 'duplicate_uid';

class Refused extends Error {
  readonly code: TreeError;
  constructor(code: TreeError) {
    super(code);
    this.code = code;
  }
}

function check(condition: boolean, code: TreeError): asserts condition {
  if (!condition) throw new Refused(code);
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

function idFrom<T extends string>(v: unknown, catalog: readonly T[]): T {
  check(typeof v === 'string', 'invalid_body');
  check((catalog as readonly string[]).includes(v), 'unknown_item');
  return v as T;
}
const idOrNull = <T extends string>(v: unknown, catalog: readonly T[]): T | null => (v === null ? null : idFrom(v, catalog));

function rowsFrom<T extends string>(v: unknown, catalog: readonly T[]): (T | null)[] {
  check(Array.isArray(v) && v.length === TREE_LIMITS.rows, 'invalid_body');
  return v.map((row: unknown) => idOrNull(row, catalog));
}

function hangingFrom(v: unknown): HangingItem {
  check(isRecord(v), 'invalid_body');
  const { uid, x, y, size, kind } = v;
  check(typeof uid === 'string' && uid.length > 0 && uid.length <= 64, 'invalid_body');
  check(typeof x === 'number' && typeof y === 'number' && Number.isFinite(x) && Number.isFinite(y), 'invalid_body');
  check(size === 'small' || size === 'large', 'invalid_body');
  check(kind === 'bubble' || kind === 'ornament', 'invalid_body');
  check(isInsideTree(x, y), 'outside_tree');

  if (kind === 'ornament') return { uid, kind, ornament: idFrom(v.ornament, ornaments), size, x, y };
  const pattern = idFrom(v.pattern, patternIds);
  const { paint } = v;
  check(paint === null || typeof paint === 'string', 'invalid_body');
  check(paint === null || decodePaint(paint, patterns[pattern]) !== null, 'invalid_paint');
  return { uid, kind, pattern, paint, size, x, y };
}

/** Checks a tree from outside (a request, the draft on the device). The result holds known fields only. */
export function validateTree(t: unknown): { ok: true; tree: Tree } | { ok: false; error: TreeError } {
  try {
    check(isRecord(t) && Array.isArray(t.hanging), 'invalid_body');
    check(t.hanging.length <= TREE_LIMITS.hanging, 'too_many_ornaments');
    const hanging = t.hanging.map(hangingFrom);
    check(new Set(hanging.map((item) => item.uid)).size === hanging.length, 'duplicate_uid');
    const tree: Tree = {
      star: idOrNull(t.star, stars),
      hanging,
      tinsel: rowsFrom(t.tinsel, tinsels),
      garland: rowsFrom(t.garland, garlands),
    };
    return { ok: true, tree };
  } catch (e) {
    if (e instanceof Refused) return { ok: false, error: e.code };
    throw e;
  }
}

/** A saved tree without the items this version of the app doesn't know, so that it can be edited and saved again. */
export function knownTree(tree: Tree): Tree {
  const keep = <T>(read: () => T): T[] => {
    try {
      return [read()];
    } catch {
      return [];
    }
  };
  const rows = <T extends string>(row: unknown, catalog: readonly T[]) =>
    Array.from({ length: TREE_LIMITS.rows }, (_, i) => keep(() => idOrNull((row as unknown[])[i], catalog))[0] ?? null);
  return {
    star: keep(() => idOrNull(tree.star, stars))[0] ?? null,
    hanging: tree.hanging.flatMap((item) => keep(() => hangingFrom(item))),
    tinsel: rows(tree.tinsel, tinsels),
    garland: rows(tree.garland, garlands),
  };
}
