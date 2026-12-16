import { decodePaint, encodePaint, MAX_PAINT_CHARS, PAINT_PIXELS } from './paint';

const blank = () => new Uint8Array(PAINT_PIXELS);
const filled = (color: number) => blank().fill(color);
/** Short runs of every colour, from a fixed sequence. */
function noisy(shortest: number, spread: number): Uint8Array {
  const layer = blank();
  let seed = 7;
  const next = (n: number) => (seed = (seed * 16807) % 2147483647) % n;
  for (let i = 0; i < PAINT_PIXELS; ) {
    const end = i + shortest + next(spread);
    layer.fill(next(13), i, end);
    i = end;
  }
  return layer;
}
const b64 = (...bytes: number[]) => btoa(String.fromCharCode(...bytes));

it.each([
  ['an empty painting', [blank()]],
  ['one colour', [filled(3)]],
  ['the highest colour', [filled(12), blank()]],
  ['a noisy one', [noisy(4, 30), noisy(4, 30), noisy(1, 60)]],
])('gives back %s', (_name, layers) => {
  expect(decodePaint(encodePaint(layers), layers.length)).toEqual(layers);
});

it('keeps an ordinary painting small', () => {
  expect(encodePaint([filled(1)]).length).toBeLessThan(200);
});

it('never makes a painting the server would refuse, however wild', () => {
  const layers = [noisy(1, 1), noisy(1, 2), noisy(1, 2)];
  const text = encodePaint(layers);
  expect(text.length).toBeLessThanOrEqual(MAX_PAINT_CHARS);
  expect(decodePaint(text, 3)).toHaveLength(3);
});

it('refuses anything broken', () => {
  const good = encodePaint([filled(1), filled(2)]);
  expect(decodePaint(good, 1)).toBeNull();
  expect(decodePaint(good, 3)).toBeNull();
  expect(decodePaint(good.slice(0, -8), 2)).toBeNull();
  expect(decodePaint('', 1)).toBeNull();
  expect(decodePaint('not base64!', 1)).toBeNull();
  expect(decodePaint('A'.repeat(MAX_PAINT_CHARS + 4), 1)).toBeNull();
  // Colour 13 does not exist.
  expect(decodePaint(b64(...Array(PAINT_PIXELS / 16).fill([0xdf, 0]).flat()), 1)).toBeNull();
  // A long run that ends in the middle of its length.
  expect(decodePaint(b64(0x1f), 1)).toBeNull();
});
