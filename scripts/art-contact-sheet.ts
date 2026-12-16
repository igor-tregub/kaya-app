/**
 * Renders the pictures of one art group into a labelled grid on the tree's green, big and at the size they have
 * on the home screen, for checking them by eye.
 *
 *   npx tsx scripts/art-contact-sheet.ts tree/<ornaments|stars|tinsel|garland>   → tmp/art-tree-<group>.png
 */
import { Resvg } from '@resvg/resvg-js';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const CELL = { width: 250, height: 210 };
const COLUMNS = 6;
const BIG = 150;
const SMALL = 40;

const root = path.resolve(import.meta.dirname, '..');
const group = process.argv[2];
if (!group) throw new Error('Which group? For example: tree/ornaments');

const dir = path.join(root, 'public/art', group);
// Rows differ only in length, so the first one stands for all three.
const files = (await readdir(dir)).filter((f) => f.endsWith('.svg') && !/-row[23]\.svg$/.test(f)).sort();
/** Rows are drawn on the whole tree canvas: show only where the strand is. */
const CROP: Record<string, string> = { 'tree/tinsel': '350 340 300 130', 'tree/garland': '350 440 300 130' };

const png = (svg: string, width: number) =>
  new Resvg(svg, { fitTo: { mode: 'width', value: width } }).render();

const cells = await Promise.all(
  files.map(async (file, index) => {
    let svg = await readFile(path.join(dir, file), 'utf8');
    const crop = CROP[group];
    if (crop) {
      const [, , w, h] = crop.split(' ');
      svg = svg.replace(/viewBox="[^"]*" width="\d+" height="\d+"/, `viewBox="${crop}" width="${w}" height="${h}"`);
    }
    const x = (index % COLUMNS) * CELL.width;
    const y = Math.floor(index / COLUMNS) * CELL.height;
    const image = (width: number, left: number) => {
      const drawn = png(svg, width);
      return `<image x="${left}" y="${y + 10}" width="${drawn.width}" height="${drawn.height}" href="data:image/png;base64,${drawn.asPng().toString('base64')}"/>`;
    };
    const name = path.basename(file, '.svg').replace('-row1', '');
    return (
      image(crop ? 170 : BIG * 0.93, x + 10) +
      image(crop ? 60 : SMALL, x + 186) +
      `<text x="${x + CELL.width / 2}" y="${y + 202}" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="17" fill="white">${name}</text>`
    );
  }),
);

const width = COLUMNS * CELL.width;
const height = Math.ceil(files.length / COLUMNS) * CELL.height;
const sheet = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="#34775A"/>${cells.join('')}</svg>`;
await mkdir(path.join(root, 'tmp'), { recursive: true });
const out = path.join(root, `tmp/art-${group.replaceAll('/', '-')}.png`);
await writeFile(out, new Resvg(sheet).render().asPng());
console.log(path.relative(root, out));
