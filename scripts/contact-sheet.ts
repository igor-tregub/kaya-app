/**
 * Renders the quiz pictures into a labelled grid per theme, for checking them by eye.
 *
 *   npx tsx scripts/contact-sheet.ts [--custom-only] [--theme <theme>]   → tmp/contact-sheet-<theme>.png
 */
import { Resvg } from '@resvg/resvg-js';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { WordEntry } from '../shared/quiz';

const PICTURE = 128;
const CELL = { width: 160, height: 178 };
const COLUMNS = 8;

const root = path.resolve(import.meta.dirname, '..');
const customOnly = process.argv.includes('--custom-only');
const themeArg = process.argv.indexOf('--theme');
const onlyTheme = themeArg === -1 ? null : process.argv[themeArg + 1];

const words = (JSON.parse(await readFile(path.join(root, 'shared/words.json'), 'utf8')) as WordEntry[]).filter(
  (w) => w.image !== null && (!customOnly || w.source === 'custom') && (onlyTheme === null || w.theme === onlyTheme),
);

async function cell(word: WordEntry, index: number): Promise<string> {
  const svg = await readFile(path.join(root, 'public', word.image!), 'utf8');
  const png = new Resvg(svg, { fitTo: { mode: 'width', value: PICTURE } }).render().asPng().toString('base64');
  const x = (index % COLUMNS) * CELL.width;
  const y = Math.floor(index / COLUMNS) * CELL.height;
  const left = x + (CELL.width - PICTURE) / 2;
  return (
    `<image x="${left}" y="${y + 10}" width="${PICTURE}" height="${PICTURE}" href="data:image/png;base64,${png}"/>` +
    `<text x="${x + CELL.width / 2}" y="${y + 160}" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="16">${word.word}</text>`
  );
}

await mkdir(path.join(root, 'tmp'), { recursive: true });
for (const theme of new Set(words.map((w) => w.theme))) {
  const cells = await Promise.all(words.filter((w) => w.theme === theme).map(cell));
  const width = COLUMNS * CELL.width;
  const height = Math.ceil(cells.length / COLUMNS) * CELL.height;
  const sheet = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="white"/>${cells.join('')}</svg>`;
  const file = path.join(root, `tmp/contact-sheet-${theme}.png`);
  await writeFile(file, new Resvg(sheet).render().asPng());
  console.log(path.relative(root, file));
}
