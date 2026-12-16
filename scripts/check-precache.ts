/**
 * The last step of `npm run build`: does the service worker keep everything the app needs without internet?
 * A forgotten file type would show only on an iPad in airplane mode.
 */
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

const client = path.resolve(import.meta.dirname, '../dist/client');

const sw = await readFile(path.join(client, 'sw.js'), 'utf8');
const kept = new Set([...sw.matchAll(/url:\s*"([^"]+)"/g)].map((match) => match[1]!));

// Not needed by the app itself.
const LEFT_OUT = /^(sw\.js|workbox-.*\.js|_headers|_redirects|\.assetsignore)$/;
const files = (await readdir(client, { recursive: true, withFileTypes: true }))
  .filter((entry) => entry.isFile())
  .map((entry) => path.relative(client, path.join(entry.parentPath, entry.name)).split(path.sep).join('/'))
  .filter((file) => !LEFT_OUT.test(file));

const problems = [
  ...files.filter((file) => !kept.has(file)).map((file) => `not kept: ${file}`),
  ...['index.html', 'manifest.webmanifest'].filter((file) => !kept.has(file)).map((file) => `missing: ${file}`),
  ...['TreeEditor', 'DressUpEditor', 'QuizScreen']
    .filter((chunk) => ![...kept].some((url) => url.startsWith(`assets/${chunk}-`) && url.endsWith('.js')))
    .map((chunk) => `missing: ${chunk}`),
  ...[...kept].filter((url) => url.startsWith('api/')).map((url) => `must not be kept: ${url}`),
];
if (problems.length > 0) {
  console.error(`The app would not work without internet:\n${problems.join('\n')}`);
  process.exit(1);
}
console.log(`Works without internet: ${files.length} files are kept on the device.`);
