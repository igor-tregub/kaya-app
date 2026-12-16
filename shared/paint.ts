import { colors } from './catalog';

/** A painting has one square layer per part of the bubble, each pixel 0 (white) or 1–12 (`colors`, position + 1). */
export const PAINT_SIZE = 128;
export const PAINT_PIXELS = PAINT_SIZE * PAINT_SIZE;
/** Per bubble, as stored. An ordinary painting takes 1–3 KB. */
export const MAX_PAINT_CHARS = 16 * 1024;

// One run is a byte: colour in the high half, length − 1 in the low half. Low half 15 means 16 or more:
// the next byte holds the rest, up to 255. A run never goes on into the next layer.
const LONG = 15;
const LONGEST = LONG + 1 + 255;

function runsOf(layer: Uint8Array, shortest: number, out: number[]): void {
  for (let start = 0; start < layer.length; ) {
    const color = layer[start]!;
    let end = start + 1;
    while (end < layer.length && (layer[end] === color || end - start < shortest)) end++;
    for (let rest = end - start; rest > 0; ) {
      const length = Math.min(rest, LONGEST);
      if (length <= LONG) out.push((color << 4) | (length - 1));
      else out.push((color << 4) | LONG, length - LONG - 1);
      rest -= length;
    }
    start = end;
  }
}

/** Exact, unless the painting is so wild that it would not fit: then its finest specks are painted over. */
export function encodePaint(layers: Uint8Array[]): string {
  for (let shortest = 1; ; shortest *= 2) {
    const bytes: number[] = [];
    for (const layer of layers) runsOf(layer, shortest, bytes);
    const text = btoa(bytes.map((b) => String.fromCharCode(b)).join(''));
    if (text.length <= MAX_PAINT_CHARS) return text;
  }
}

/** The layers of a stored painting, or null for anything that is not a painting with this many parts. */
export function decodePaint(text: string, parts: number): Uint8Array[] | null {
  if (text.length > MAX_PAINT_CHARS) return null;
  let bytes: string;
  try {
    bytes = atob(text);
  } catch {
    return null;
  }
  const layers: Uint8Array[] = [];
  let at = 0;
  while (layers.length < parts) {
    const layer = new Uint8Array(PAINT_PIXELS);
    for (let filled = 0; filled < PAINT_PIXELS; ) {
      if (at >= bytes.length) return null;
      const byte = bytes.charCodeAt(at++);
      const color = byte >> 4;
      let length = (byte & 15) + 1;
      if (length > LONG) {
        if (at >= bytes.length) return null;
        length += bytes.charCodeAt(at++);
      }
      if (color > colors.length || filled + length > PAINT_PIXELS) return null;
      layer.fill(color, filled, filled + length);
      filled += length;
    }
    layers.push(layer);
  }
  return at === bytes.length ? layers : null;
}
