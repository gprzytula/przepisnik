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

test('an added ingredient with calories and no amount asks for the amount', () => {
  const own = { x: { name: { en: 'x' }, kcal: 25, grams: {}, aisle: 'other', added: 1 } };
  const ask = (line: object) => {
    const parts = [{ ingredients: [{ id: 'x', ...line }] }];
    return gaps({ id: 'x', title: { en: 'X' }, category: 'side', time: { total: 10 }, parts }, own).map((gap) => gap.en);
  };
  assert.deepEqual(ask({}), ['amount: x']);
  assert.deepEqual(ask({ qty: 2, unit: 'pcs' }), ['calories: no data for "x"']);
});
