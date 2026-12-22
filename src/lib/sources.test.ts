import assert from 'node:assert/strict';
import { test } from 'node:test';
import { searchEntry } from './search.ts';
import { sourceOf } from './sources.ts';
import type { Recipe } from './types.ts';

const known = { 'mama-ag': { pl: 'Mama Ag', en: 'Mom Ag', tag: 'od-mamy' } };
const from = (source?: Recipe['source']): Recipe => ({ id: 'x', title: { pl: 'X' }, category: 'main', parts: [], source });

test('a listed source is found by either name, however it is typed', () => {
  for (const source of ['mama ag', 'Mom Ag', { pl: 'Mama Ag', en: 'Mom Ag' }]) {
    assert.equal(sourceOf(from(source), known)?.id, 'mama-ag');
  }
});

test('any other source is kept as written', () => {
  assert.deepEqual(sourceOf(from('Ciocia Zośka'), known), { id: 'ciocia-zoska', pl: 'Ciocia Zośka', en: 'Ciocia Zośka' });
  assert.equal(sourceOf(from(), known), undefined);
});

test('the source adds its tag once', () => {
  assert.deepEqual(searchEntry(from('Mama Ag'), {}, { sources: known }).tags, ['od-mamy']);
  assert.deepEqual(searchEntry({ ...from('Mama Ag'), tags: ['od-mamy'] }, {}, { sources: known }).tags, ['od-mamy']);
});
