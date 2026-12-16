import { ornamentPalette } from '../../../design-system/tokens/tokens';
import { type PatternId, patterns } from '../../../shared/catalog';
import { decodePaint, PAINT_SIZE } from '../../../shared/paint';
import { bubbleColors, patternShapes } from '../../art/bubbleArt';

/** Turns paintings into pictures. Everything works without a canvas, too: then there is no picture, and the bubble is white. */

/** Enough for a large bubble on the sharpest iPad. */
const PICTURE_SIZE = 160;

function canvasOf(size: number): CanvasRenderingContext2D | null {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  return canvas.getContext('2d');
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

const paints = ornamentPalette.map(({ hex }) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16)));

/** Draws the painted places only; the white bubble under them stays visible. */
export function drawLayers(g: CanvasRenderingContext2D, pattern: PatternId, layers: Uint8Array[]): void {
  const size = g.canvas.width;
  const small = canvasOf(PAINT_SIZE);
  const work = canvasOf(size);
  if (!small || !work) return;
  layers.forEach((layer, part) => {
    const mask = maskOf(pattern, part, size);
    if (!mask || layer.every((color) => color === 0)) return;
    const pixels = small.createImageData(PAINT_SIZE, PAINT_SIZE);
    layer.forEach((color, i) => {
      if (color === 0) return;
      const [r, gr, b] = paints[color - 1]!;
      pixels.data.set([r!, gr!, b!, 255], i * 4);
    });
    small.putImageData(pixels, 0, 0);
    work.globalCompositeOperation = 'copy';
    work.imageSmoothingQuality = 'high';
    work.drawImage(small.canvas, 0, 0, size, size);
    work.globalCompositeOperation = 'destination-in';
    work.drawImage(mask, 0, 0);
    g.drawImage(work.canvas, 0, 0);
  });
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
  }
  if (pictures.size >= KEPT) pictures.delete(pictures.keys().next().value!);
  pictures.set(key, picture);
  return picture;
}
