import { PAINT_PIXELS, PAINT_SIZE } from '../../../shared/paint';
import { enlarge } from './paintPicture';
import { stroke } from './painting';

const SIZE = 640;
function picture(layer: Uint8Array) {
  const data = new Uint8ClampedArray(SIZE * SIZE * 4);
  enlarge(layer, SIZE, data);
  return (x: number, y: number) => [...data.subarray((y * SIZE + x) * 4, (y * SIZE + x) * 4 + 4)];
}
const RED = [215, 38, 61, 255];
const BLUE = [45, 91, 211, 255];

it('keeps the colours, and leaves white places transparent', () => {
  const at = picture(new Uint8Array(PAINT_PIXELS).map((_, i) => (i % PAINT_SIZE < 40 ? 1 : i % PAINT_SIZE < 80 ? 8 : 0)));
  expect(at(20, 300)).toEqual(RED);
  expect(at(300, 300)).toEqual(BLUE);
  expect(at(600, 300)[3]).toBe(0);
  expect(at(639, 639)[3]).toBe(0);
});

it('puts no gap between two colours', () => {
  const at = picture(new Uint8Array(PAINT_PIXELS).map((_, i) => (i % PAINT_SIZE < 64 ? 1 : 8)));
  for (let x = 300; x < 340; x++) expect(at(x, 100)[3]).toBe(255);
});

it('makes a slanted edge smooth: no steps of the 5 px that one stored pixel takes', () => {
  const layer = new Uint8Array(PAINT_PIXELS);
  stroke(layer, { x: -1, y: -0.2 }, { x: 1, y: 0.2 }, 0.4, 1);
  const at = picture(layer);
  const top = (x: number) => {
    for (let y = 0; y < SIZE; y++) if (at(x, y)[3]! > 127) return y;
    return SIZE;
  };
  for (let x = 150; x < 480; x++) expect(Math.abs(top(x + 1) - top(x))).toBeLessThanOrEqual(2);
});

it('is quick enough for a full tree: 30 bubbles must not hold up the home screen', () => {
  const layer = new Uint8Array(PAINT_PIXELS);
  for (let i = 0; i < 12; i++) stroke(layer, { x: Math.sin(i * 5), y: Math.cos(i * 3) }, { x: Math.cos(i * 7), y: Math.sin(i * 2) }, 0.15, i + 1);
  const out = new Uint8ClampedArray(160 * 160 * 4);
  for (let i = 0; i < 10; i++) enlarge(layer, 160, out);
  const start = performance.now();
  for (let i = 0; i < 10; i++) enlarge(layer, 160, out);
  // About 1 ms each on a Mac; the first version took 14. The limit is wide, so that a busy machine doesn't fail it.
  expect((performance.now() - start) / 10).toBeLessThan(10);
});
