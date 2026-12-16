/**
 * Renders the pictures of one art group into a labelled grid, big and at the size they have on the home screen, for
 * checking them by eye: tree decorations on the tree's green, clothes on the doll.
 *
 *   npx tsx scripts/art-contact-sheet.ts tree/<ornaments|stars|tinsel|garland>    → tmp/art-tree-<group>.png
 *   npx tsx scripts/art-contact-sheet.ts clothes/<hat|glasses|dress|shoes>        → tmp/art-clothes-<slot>.png
 *   npx tsx scripts/art-contact-sheet.ts clothes/dress shoes/boots hat/top-hat    the same, with more things on her
 */
import { Resvg } from '@resvg/resvg-js';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const COLUMNS = 6;
const root = path.resolve(import.meta.dirname, '..');
const art = (file: string) => readFile(path.join(root, 'public/art', file), 'utf8');

const [group, ...alsoWorn] = process.argv.slice(2);
if (!group) throw new Error('Which group? For example: tree/ornaments');
const onDoll = group.startsWith('clothes/');
const CELL = onDoll ? { width: 330, height: 330 } : { width: 250, height: 210 };

/** Parts of a canvas: rows are drawn on the whole tree, clothes on the whole doll. */
const CROP: Record<string, string> = {
  'tree/tinsel': '350 340 300 130',
  'tree/garland': '350 440 300 130',
  'clothes/hat': '20 0 360 370',
  'clothes/glasses': '40 110 320 250',
  'clothes/dress': '40 330 320 380',
  'clothes/shoes': '90 640 220 160',
};
const crop = CROP[group];

// Rows differ only in length, so the first one stands for all three.
const files = (await readdir(path.join(root, 'public/art', group))).filter((f) => f.endsWith('.svg') && !/-row[23]\.svg$/.test(f)).sort();

/** One drawing as a picture of its own: inside one file their gradients would get mixed up. */
const image = (svg: string, width: number, left: number, top: number, part?: string) => {
  const [, , w, h] = /viewBox="(\S+) (\S+) (\S+) (\S+)"/.exec(svg)!.slice(1).map(Number) as [number, number, number, number];
  const box = part?.split(' ').map(Number) ?? [0, 0, w, h];
  const height = (width * box[3]!) / box[2]!;
  const drawn = new Resvg(svg, { fitTo: { mode: 'width', value: Math.round((width * w) / box[2]!) } }).render().asPng().toString('base64');
  return `<svg x="${left}" y="${top}" width="${width}" height="${height}" viewBox="${box.join(' ')}"><image width="${w}" height="${h}" href="data:image/png;base64,${drawn}"/></svg>`;
};

const body = onDoll ? await art('doll/base.svg') : null;
const layers = ['dress', 'shoes', 'glasses', 'hat'];
const cells = await Promise.all(
  files.map(async (file, index) => {
    const svg = await art(`${group}/${file}`);
    const x = (index % COLUMNS) * CELL.width;
    const y = Math.floor(index / COLUMNS) * CELL.height;
    const name = path.basename(file, '.svg').replace('-row1', '');
    let pictures: string;
    if (body) {
      const worn = new Map([[group.split('/')[1]!, svg]]);
      for (const item of alsoWorn) worn.set(item.split('/')[0]!, await art(`clothes/${item}.svg`));
      const doll = [body, ...layers.flatMap((slot) => worn.get(slot) ?? [])];
      // With more on her than one thing, all of her is shown.
      const [big, part] = alsoWorn.length > 0 ? [150, undefined] : [230, crop];
      pictures =
        doll.map((layer) => image(layer, big, x + 6, y + 2, part)).join('') + doll.map((layer) => image(layer, 90, x + 238, y + 70)).join('');
    } else {
      pictures = image(svg, crop ? 170 : 140, x + 10, y + 10, crop) + image(svg, crop ? 60 : 40, x + 186, y + 10, crop);
    }
    return `${pictures}<text x="${x + CELL.width / 2}" y="${y + CELL.height - 8}" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="17" fill="${onDoll ? '#14284B' : 'white'}">${name}</text>`;
  }),
);

const width = COLUMNS * CELL.width;
const height = Math.ceil(files.length / COLUMNS) * CELL.height;
const sheet = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="${onDoll ? '#E4EEF7' : '#34775A'}"/>${cells.join('')}</svg>`;
await mkdir(path.join(root, 'tmp'), { recursive: true });
const out = path.join(root, `tmp/art-${[group, ...alsoWorn].join('+').replaceAll('/', '-')}.png`);
await writeFile(out, new Resvg(sheet).render().asPng());
console.log(path.relative(root, out));
