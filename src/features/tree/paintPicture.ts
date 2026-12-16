import { ornamentPalette } from '../../../design-system/tokens/tokens';
import { type PatternId, patterns } from '../../../shared/catalog';
import { decodePaint, PAINT_SIZE } from '../../../shared/paint';
import { bubbleColors, patternShapes } from '../../art/bubbleArt';
import { BRUSH_RADIUS, type Part, type Surface } from './painting';

/** Turns paintings into pictures. Everything works without a canvas, too: then there is no picture, and the bubble is white. */

/** Enough for a large bubble on the sharpest iPad. */
const PICTURE_SIZE = 160;

function canvasOf(size: number): CanvasRenderingContext2D | null {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  return canvas.getContext('2d');
}

/** Safari limits the memory of all canvases together and frees unused ones late: an empty one costs nothing. */
function discard(canvas: HTMLCanvasElement): void {
  canvas.width = canvas.height = 0;
}

function shapePath(points: { x: number; y: number }[], size: number): Path2D {
  const path = new Path2D();
  points.forEach(({ x, y }, i) => path[i ? 'lineTo' : 'moveTo'](((x + 1) / 2) * size, ((y + 1) / 2) * size));
  path.closePath();
  return path;
}
function ballPath(size: number): Path2D {
  const path = new Path2D();
  path.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
  return path;
}

const masks = new Map<string, HTMLCanvasElement>();

/** Opaque where the part can be seen, with the soft edges of its shapes. */
function maskOf(pattern: PatternId, part: number, size: number): HTMLCanvasElement | null {
  const key = `${pattern} ${part} ${size}`;
  const known = masks.get(key);
  if (known) return known;
  const g = canvasOf(size);
  if (!g) return null;
  g.save();
  g.clip(ballPath(size));
  if (part === 0) g.fill(ballPath(size));
  for (const shape of patternShapes[pattern]) {
    g.globalCompositeOperation = shape.part === part ? 'source-over' : 'destination-out';
    g.fill(shapePath(shape.points, size));
  }
  g.restore();
  masks.set(key, g.canvas);
  return g.canvas;
}

/** The studio's masks are big: freed when it closes. */
function forgetMasks(size: number): void {
  for (const [key, mask] of [...masks]) {
    if (!key.endsWith(` ${size}`)) continue;
    masks.delete(key);
    discard(mask);
  }
}

const rgb = ornamentPalette.map(({ hex }) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16)));

/** How sharp the edge between two colours is, per pixel of the stored layer. */
const EDGE = 5;

const N = PAINT_SIZE;
/** For each place in a row or column, its neighbours two before to two after, kept inside the layer. */
const NEAR = [-2, -1, 0, 1, 2].map((d) => Uint8Array.from({ length: N }, (_, i) => Math.max(0, Math.min(N - 1, i + d))));

/** Softens the places of one colour (1 there, 0 elsewhere) over two pixels each way. */
function soften(layer: Uint8Array, color: number): Float32Array {
  const [a, b, , c, d] = NEAR as [Uint8Array, Uint8Array, Uint8Array, Uint8Array, Uint8Array];
  const is = new Uint8Array(N * N);
  for (let i = 0; i < is.length; i++) is[i] = layer[i] === color ? 1 : 0;
  const across = new Float32Array(N * N);
  const out = new Float32Array(N * N);
  for (let y = 0; y < N * N; y += N) {
    for (let x = 0; x < N; x++) {
      across[y + x] = is[y + a[x]!]! + 4 * is[y + b[x]!]! + 6 * is[y + x]! + 4 * is[y + c[x]!]! + is[y + d[x]!]!;
    }
  }
  for (let y = 0; y < N; y++) {
    const [ya, yb, y0, yc, yd] = [a[y]! * N, b[y]! * N, y * N, c[y]! * N, d[y]! * N];
    for (let x = 0; x < N; x++) {
      out[y0 + x] = (across[ya + x]! + 4 * across[yb + x]! + 6 * across[y0 + x]! + 4 * across[yc + x]! + across[yd + x]!) / 256;
    }
  }
  return out;
}

/** 1 where everything that decides a pixel of the picture (two pixels back, three ahead) has the same colour. */
function flatPlaces(layer: Uint8Array): Uint8Array {
  const around = (from: Uint8Array, i: number, place: number, step: number) => {
    for (let at = Math.max(0, place - 2); at <= Math.min(N - 1, place + 3); at++) {
      const j = i + (at - place) * step;
      if (layer[j] !== layer[i] || !from[j]) return 0;
    }
    return 1;
  };
  const all = new Uint8Array(N * N).fill(1);
  const across = all.map((_, i) => around(all, i, i % N, 1));
  return all.map((_, i) => around(across, i, Math.floor(i / N), N));
}

/**
 * A stored layer (128 px) enlarged without stairs. Each colour is softened a little; every pixel of the picture then
 * takes the colour that is strongest there, and the edge between two colours is blended over about one pixel.
 * Runs for every painted bubble when the app starts, so places inside one colour take a short cut.
 */
export function enlarge(layer: Uint8Array, size: number, out: Uint8ClampedArray): void {
  const used = [...new Set(layer)];
  const soft = used.map((color) => soften(layer, color));
  const flat = flatPlaces(layer);

  const sharpness = (EDGE * size) / (N * 5);
  for (let y = 0; y < size; y++) {
    const v = Math.max(0, Math.min(N - 1.001, ((y + 0.5) * N) / size - 0.5));
    const row = Math.floor(v);
    const fy = v - row;
    for (let x = 0; x < size; x++) {
      const u = Math.max(0, Math.min(N - 1.001, ((x + 0.5) * N) / size - 0.5));
      const column = Math.floor(u);
      const i = row * N + column;
      const at = (y * size + x) * 4;
      if (flat[i]) {
        const color = layer[i]!;
        if (color === 0) continue;
        const own = rgb[color - 1]!;
        out[at] = own[0]!;
        out[at + 1] = own[1]!;
        out[at + 2] = own[2]!;
        out[at + 3] = 255;
        continue;
      }
      const fx = u - column;
      let first = 0;
      let second = 0;
      let most = -1;
      let next = -1;
      for (let c = 0; c < used.length; c++) {
        const f = soft[c]!;
        const value = (f[i]! * (1 - fx) + f[i + 1]! * fx) * (1 - fy) + (f[i + N]! * (1 - fx) + f[i + N + 1]! * fx) * fy;
        if (value > most) {
          second = first;
          next = most;
          first = c;
          most = value;
        } else if (value > next) {
          second = c;
          next = value;
        }
      }
      const share = next < 0 ? 1 : Math.min(1, 0.5 + (most - next) * sharpness);
      const a = used[first]!;
      const b = used[second]!;
      // White places stay transparent; at their edge the paint fades out instead of turning dark.
      const colorA = rgb[(a || b || 1) - 1]!;
      const colorB = rgb[(b || a || 1) - 1]!;
      for (let k = 0; k < 3; k++) out[at + k] = colorA[k]! * share + colorB[k]! * (1 - share);
      out[at + 3] = 255 * ((a ? share : 0) + (b ? 1 - share : 0));
    }
  }
}

/** Draws the painted places only; the white bubble under them stays visible. */
export function drawLayers(g: CanvasRenderingContext2D, pattern: PatternId, layers: Uint8Array[]): void {
  const size = g.canvas.width;
  layers.forEach((layer, part) => {
    if (layer.every((color) => color === 0)) return;
    const work = canvasOf(size);
    const mask = maskOf(pattern, part, size);
    if (!work || !mask) return;
    const pixels = work.createImageData(size, size);
    enlarge(layer, size, pixels.data);
    work.putImageData(pixels, 0, 0);
    work.globalCompositeOperation = 'destination-in';
    work.drawImage(mask, 0, 0);
    g.drawImage(work.canvas, 0, 0);
    discard(work.canvas);
  });
}

/** The studio's canvas: strokes are drawn at its full size as they are made. `close` frees its memory. */
export function createSurface(g: CanvasRenderingContext2D, pattern: PatternId): (Surface & { close(): void }) | null {
  const size = g.canvas.width;
  const work = canvasOf(size);
  if (!work) return null;
  // Pictures for Undo, used again and again: painting for an hour takes no more memory than 13 strokes.
  const all = new Set<HTMLCanvasElement>();
  const free: HTMLCanvasElement[] = [];
  const toPixel = (v: number) => ((v + 1) / 2) * size;
  /** Copies what `work` holds in this rectangle, as far as the part goes. */
  const stamp = (part: Part, x: number, y: number, w: number, h: number) => {
    const mask = maskOf(pattern, part, size);
    if (!mask) return;
    work.globalCompositeOperation = 'destination-in';
    work.drawImage(mask, x, y, w, h, x, y, w, h);
    work.globalCompositeOperation = 'source-over';
    g.drawImage(work.canvas, x, y, w, h, x, y, w, h);
  };
  return {
    dab(part, from, to, color) {
      const [ax, ay, bx, by] = [toPixel(from.x), toPixel(from.y), toPixel(to.x), toPixel(to.y)];
      const r = (BRUSH_RADIUS / 2) * size;
      const x = Math.max(0, Math.floor(Math.min(ax, bx) - r - 1));
      const y = Math.max(0, Math.floor(Math.min(ay, by) - r - 1));
      const w = Math.min(size, Math.ceil(Math.max(ax, bx) + r + 1)) - x;
      const h = Math.min(size, Math.ceil(Math.max(ay, by) + r + 1)) - y;
      if (w <= 0 || h <= 0) return;
      work.save();
      // Only this rectangle is touched: a stroke stays quick, however big the bubble.
      work.beginPath();
      work.rect(x, y, w, h);
      work.clip();
      work.clearRect(x, y, w, h);
      work.strokeStyle = ornamentPalette[color]!.hex;
      work.lineWidth = 2 * r;
      work.lineCap = 'round';
      work.beginPath();
      work.moveTo(ax, ay);
      // Safari draws nothing for a line without length.
      work.lineTo(bx + 0.01, by);
      work.stroke();
      stamp(part, x, y, w, h);
      work.restore();
    },
    fill(part, color) {
      work.clearRect(0, 0, size, size);
      work.fillStyle = ornamentPalette[color]!.hex;
      work.fillRect(0, 0, size, size);
      stamp(part, 0, 0, size, size);
    },
    clear: () => g.clearRect(0, 0, size, size),
    save() {
      const canvas = free.pop() ?? canvasOf(size)?.canvas;
      const copy = canvas?.getContext('2d');
      if (!canvas || !copy) return null;
      all.add(canvas);
      copy.clearRect(0, 0, size, size);
      copy.drawImage(g.canvas, 0, 0);
      return canvas;
    },
    restore(saved, layers) {
      g.clearRect(0, 0, size, size);
      if (saved) g.drawImage(saved as HTMLCanvasElement, 0, 0);
      else drawLayers(g, pattern, layers);
      this.release(saved);
    },
    release(saved) {
      if (saved) free.push(saved as HTMLCanvasElement);
    },
    close() {
      forgetMasks(size);
      discard(work.canvas);
      all.forEach(discard);
    },
  };
}

// A full tree needs 30; the rest are paintings taken off or painted over lately.
const KEPT = 120;
const pictures = new Map<string, string | null>();

/** The painted ball with its white places, as a round picture; null when there is nothing to draw. Made once per painting. */
export function pictureOf(pattern: PatternId, paint: string): string | null {
  const key = `${pattern} ${paint}`;
  const known = pictures.get(key);
  if (known !== undefined) return known;

  let picture: string | null = null;
  const layers = decodePaint(paint, patterns[pattern]);
  const g = layers && canvasOf(PICTURE_SIZE);
  if (g) {
    g.save();
    g.clip(ballPath(PICTURE_SIZE));
    g.fillStyle = bubbleColors.plain[0];
    g.fillRect(0, 0, PICTURE_SIZE, PICTURE_SIZE);
    for (const { part, points } of patternShapes[pattern]) {
      g.fillStyle = bubbleColors.plain[part];
      g.fill(shapePath(points, PICTURE_SIZE));
    }
    g.restore();
    drawLayers(g, pattern, layers);
    picture = g.canvas.toDataURL('image/png');
    discard(g.canvas);
  }
  if (pictures.size >= KEPT) pictures.delete(pictures.keys().next().value!);
  pictures.set(key, picture);
  return picture;
}
