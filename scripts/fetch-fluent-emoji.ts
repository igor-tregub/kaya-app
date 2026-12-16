/**
 * Puts one picture per quiz word into public/quiz and fills in `image` and `source` in shared/words.json.
 * Hand-drawn pictures (art/quiz-custom) win over Fluent Emoji ones. Pictures already there are kept.
 *
 *   npx tsx scripts/fetch-fluent-emoji.ts [--force]   --force downloads everything again
 */
import { copyFile, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { WordEntry } from '../shared/quiz';

const COMMIT = '1ffb34c752ecf5d402f04cfb4b392c77f57c54bc';
const ASSETS = `https://raw.githubusercontent.com/microsoft/fluentui-emoji/${COMMIT}/assets`;

const root = path.resolve(import.meta.dirname, '..');
const wordsFile = path.join(root, 'shared/words.json');
const customDir = path.join(root, 'art/quiz-custom');
const outDir = path.join(root, 'public/quiz');
const missingFile = path.join(root, 'docs/missing-quiz-images.md');
const force = process.argv.includes('--force');

const svgNames = async (dir: string) => new Set((await readdir(dir)).filter((name) => name.endsWith('.svg')));

/** People have skin tones and keep their flat picture one folder deeper; we take the neutral yellow one. */
async function download(fluent: string): Promise<string | null> {
  const snake = fluent.toLowerCase().replaceAll(' ', '_');
  for (const file of [`Flat/${snake}_flat.svg`, `Default/Flat/${snake}_flat_default.svg`]) {
    const response = await fetch(`${ASSETS}/${encodeURIComponent(fluent)}/${file}`);
    if (response.ok) return response.text();
    if (response.status !== 404) throw new Error(`${fluent}: HTTP ${response.status}`);
  }
  return null;
}

await mkdir(outDir, { recursive: true });
const words = JSON.parse(await readFile(wordsFile, 'utf8')) as WordEntry[];
const custom = await svgNames(customDir);
const present = await svgNames(outDir);

async function fill(entry: WordEntry) {
  const name = `${entry.id}.svg`;
  const target = path.join(outDir, name);
  entry.source = null;
  entry.image = null;
  if (custom.has(name)) {
    await copyFile(path.join(customDir, name), target);
    entry.source = 'custom';
  } else if (entry.fluent !== null) {
    if (force || !present.has(name)) {
      const svg = await download(entry.fluent);
      if (svg === null) return;
      await writeFile(target, svg);
    }
    entry.source = 'fluent';
  } else return;
  entry.image = `/quiz/${name}`;
}

for (let i = 0; i < words.length; i += 12) await Promise.all(words.slice(i, i + 12).map(fill));

const used = new Set(words.flatMap((w) => (w.image === null ? [] : [`${w.id}.svg`])));
for (const name of await svgNames(outDir)) if (!used.has(name)) await rm(path.join(outDir, name));

await writeFile(wordsFile, `[\n${words.map((w) => `  ${JSON.stringify(w)}`).join(',\n')}\n]\n`);

const missing = words.filter((w) => w.image === null);
const list = missing.map((w) => `- ${w.theme}: ${w.word} (\`${w.id}\`)`).join('\n');
await writeFile(
  missingFile,
  `# Quiz words without a picture\n\nWritten by \`scripts/fetch-fluent-emoji.ts\`. These words are left out of the quiz.\n\n${list || 'None.'}\n`,
);

const count = (source: WordEntry['source']) => words.filter((w) => w.source === source).length;
console.log(`${words.length} words: ${count('fluent')} Fluent, ${count('custom')} custom, ${missing.length} missing`);
