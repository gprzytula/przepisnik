import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { precacheList } from './precache.ts';

test('lists pages by folder, leaves out sw.js, and hashes the content', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'precache-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  mkdirSync(join(dir, 'recipe', 'a'), { recursive: true });
  writeFileSync(join(dir, 'index.html'), 'list');
  writeFileSync(join(dir, 'recipe', 'a', 'index.html'), 'one');
  writeFileSync(join(dir, 'font.woff2'), 'font');
  writeFileSync(join(dir, 'sw.js'), 'old');

  const before = precacheList(dir);
  assert.deepEqual(Object.keys(before), ['font.woff2', '', 'recipe/a/']);

  writeFileSync(join(dir, 'recipe', 'a', 'index.html'), 'changed');
  const after = precacheList(dir);
  assert.notEqual(after['recipe/a/'], before['recipe/a/']);
  assert.equal(after[''], before['']);
});
