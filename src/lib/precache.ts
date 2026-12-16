import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

/**
 * Every file of the built site as { address inside the site: content hash }.
 * A page is listed by its folder, which is the address the browser asks for.
 */
export function precacheList(dir: string): Record<string, string> {
  const files = readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name))
    .map((file) => ({ file, path: relative(dir, file).split(sep).join('/') }))
    .filter(({ path }) => path !== 'sw.js')
    .sort((a, b) => (a.path < b.path ? -1 : 1));

  return Object.fromEntries(
    files.map(({ file, path }) => [
      path.replace(/(^|\/)index\.html$/, '$1'),
      createHash('sha256').update(readFileSync(file)).digest('hex').slice(0, 16),
    ]),
  );
}

/** Writes dist/sw.js: the file list followed by the worker code. */
export function writeServiceWorker(dir: string, template: string): number {
  const list = precacheList(dir);
  const code = readFileSync(template, 'utf8');
  writeFileSync(join(dir, 'sw.js'), `const FILES = ${JSON.stringify(list)};\n${code}`);
  return Object.keys(list).length;
}
