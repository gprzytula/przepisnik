import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadData } from './data.ts';
import { gaps } from './gaps.ts';
import type { Recipe } from './types.ts';

const { catalog } = loadData();

// Made up, so that filling in a real recipe does not change what is tested.
const gapsOf = (fields: Partial<Recipe>) => {
  const recipe: Recipe = { id: 'x', title: { en: 'X' }, category: 'side', time: { total: 10 }, parts: [], ...fields };
  return gaps(recipe, catalog).map((gap) => gap.en);
};

test('a missing time and a missing amount are named', () => {
  assert.deepEqual(gapsOf({ time: undefined, parts: [{ ingredients: [{ id: 'kimchi' }] }] }), [
    'cooking time',
    'amount: kimchi',
  ]);
});

test('open questions of a recipe are listed', () => {
  assert.deepEqual(gapsOf({ review: [{ en: 'How many jars?' }] }), ['How many jars?']);
});
