/**
 * Draws the app icon: the doll's face in the Santa hat on a snowy blue background.
 *
 *   npx tsx scripts/draw-icons.ts    → public/icons/*.png, and tmp/icons.png to check it by eye
 *
 * Square and without transparency: iOS rounds the corners itself and would fill holes with black.
 */
import { Resvg } from '@resvg/resvg-js';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const SIZE = 512;

const base64 = (png: Uint8Array) => Buffer.from(png).toString('base64');
const render = (svg: string, width: number) => new Resvg(svg, { fitTo: { mode: 'width', value: width } }).render().asPng();

// Each on its own: inside one file their gradients would get mixed up.
const layers = await Promise.all(
  ['doll/base', 'clothes/dress/winter-coat', 'clothes/hat/santa-hat'].map(async (file) =>
    base64(render(await readFile(path.join(root, `public/art/${file}.svg`), 'utf8'), 1200)),
  ),
);

const FLAKES = [[62, 92, 9], [118, 34, 6], [34, 214, 6], [80, 318, 8], [446, 60, 8], [478, 150, 6], [400, 24, 5], [482, 296, 9], [24, 400, 6]] as const;

/** `scale`: size of the doll's canvas (400 × 800); `top`: where it begins. */
function icon(scale: number, top: number): string {
  // The hat's pompom hangs to the right, so the middle of the head is not the middle of the picture.
  const x = SIZE / 2 - 206 * scale;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SIZE} ${SIZE}" width="${SIZE}" height="${SIZE}">
    <defs><radialGradient id="sky" cx="0.5" cy="0.42" r="0.75"><stop offset="0" stop-color="#A9D8F7"/><stop offset="0.55" stop-color="#5AA5E0"/><stop offset="1" stop-color="#2F6FB5"/></radialGradient>
    <linearGradient id="snow" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#D3E6F6"/></linearGradient></defs>
    <rect width="${SIZE}" height="${SIZE}" fill="url(#sky)"/>
    ${FLAKES.map(([cx, cy, r]) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#FFFFFF" opacity="0.9"/>`).join('')}
    <path d="M0 ${SIZE - 96} Q130 ${SIZE - 150} 256 ${SIZE - 104} T${SIZE} ${SIZE - 112} V${SIZE} H0 Z" fill="url(#snow)"/>
    ${layers.map((png) => `<image x="${x}" y="${top}" width="${400 * scale}" height="${800 * scale}" href="data:image/png;base64,${png}"/>`).join('')}
  </svg>`;
}

const plain = icon(1.36, -8);
/** Android cuts this one into a circle or another shape: the face stays in the middle 80 %. */
const maskable = icon(1.02, 62);

await mkdir(path.join(root, 'public/icons'), { recursive: true });
await mkdir(path.join(root, 'tmp'), { recursive: true });
for (const [name, svg, size] of [['icon-180', plain, 180], ['icon-192', plain, 192], ['icon-512', plain, 512], ['maskable-512', maskable, 512]] as const) {
  await writeFile(path.join(root, `public/icons/${name}.png`), render(svg, size));
}

/** As on a Home Screen, between two other apps; and the one for Android as a circle. */
const href = (svg: string, size: number) => `data:image/png;base64,${base64(render(svg, size * 2))}`;
let left = 30;
const row = [180, 76, 40].map((size) => {
  const gap = size * 0.35;
  const y = 120 - size / 2;
  const r = size * 0.225;
  const square = (x: number, fill: string) => `<rect x="${x}" y="${y}" width="${size}" height="${size}" rx="${r}" fill="${fill}"/>`;
  const at = left + size + gap;
  const out = `${square(left, '#F3F3F5')}<clipPath id="c${size}"><rect x="${at}" y="${y}" width="${size}" height="${size}" rx="${r}"/></clipPath><image x="${at}" y="${y}" width="${size}" height="${size}" href="${href(plain, size)}" clip-path="url(#c${size})"/>${square(at + size + gap, '#34C759')}`;
  left = at + 2 * size + gap + 50;
  return out;
});
const circle = `<clipPath id="m"><circle cx="${left + 80}" cy="120" r="80"/></clipPath><image x="${left}" y="40" width="160" height="160" href="${href(maskable, 160)}" clip-path="url(#m)"/>`;
const width = left + 190;
await writeFile(
  path.join(root, 'tmp/icons.png'),
  render(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} 240" width="${width}" height="240"><rect width="100%" height="100%" fill="#6C7FA3"/>${row.join('')}${circle}</svg>`, width * 2),
);
console.log('public/icons/*.png, tmp/icons.png');
