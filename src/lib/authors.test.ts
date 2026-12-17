import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

test('the workflow starts a runner for exactly the listed recipe authors', () => {
  const lines = readFileSync('.github/recipe-authors.txt', 'utf8').split(/\r?\n/);
  const listed = lines.filter((line) => line && !line.startsWith('#'));
  for (const id of listed) assert.match(id, /^\d+$/);

  const workflow = readFileSync('.github/workflows/add-recipe.yml', 'utf8');
  const lists = [...workflow.matchAll(/fromJSON\('(\[.*?\])'\)/g)].map((match) => JSON.parse(match[1]));

  // One list for who wrote the issue, one for who changed it last.
  assert.deepEqual(lists, [listed.map(Number), listed.map(Number)]);
});
