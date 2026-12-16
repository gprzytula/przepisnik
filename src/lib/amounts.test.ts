import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  formatAmount,
  parseQty,
  recipeIngredients,
  scaleQty,
  servingsFactor,
  toGrams,
} from './amounts.ts';
import type { CatalogEntry, Recipe } from './types.ts';

const flour: CatalogEntry = {
  name: { en: 'flour' },
  kcal: 350,
  grams: { cup: 125, tbsp: 8 },
  aisle: 'dry',
};

const recipe = (extra: Partial<Recipe> = {}) => ({
  id: 'x',
  title: { en: 'x' },
  category: 'main',
  servings: 2,
  parts: [],
  ...extra,
});

test('reads numbers, fractions and ranges', () => {
  assert.deepEqual(parseQty(2), { min: 2, max: 2 });
  assert.deepEqual(parseQty('3/4'), { min: 0.75, max: 0.75 });
  assert.deepEqual(parseQty('3-4'), { min: 3, max: 4 });
  assert.deepEqual(parseQty('1/2-3/4'), { min: 0.5, max: 0.75 });
});

test('converts to grams, using the middle of a range', () => {
  assert.equal(toGrams('3/4', 'cup', flour), 93.75);
  assert.equal(toGrams('3-4', 'tbsp', flour), 28);
  assert.equal(toGrams(170, 'g', flour), 170);
  assert.equal(toGrams(3.5, 'kg', flour), 3500);
  assert.throws(() => toGrams(1, 'pcs', flour), /no weight/);
});

test('scales by servings, both ends of a range', () => {
  const two = recipe();
  assert.equal(servingsFactor(two, 6), 3);
  assert.deepEqual(scaleQty('3-4', servingsFactor(two, 4)), { min: 6, max: 8 });
  assert.deepEqual(scaleQty('3/4', servingsFactor(two, 4)), { min: 1.5, max: 1.5 });
  assert.deepEqual(scaleQty('3/4', servingsFactor(two, 1)), { min: 0.375, max: 0.375 });
});

test('shows spoons, cups and pieces as quarters', () => {
  const show = (qty: string | number, factor = 1) =>
    formatAmount(scaleQty(qty, factor), 'cup', 'pl');
  assert.equal(show('3/4'), '¾');
  assert.equal(show('3/4', 2), '1½');
  assert.equal(show('3-4'), '3–4');
  assert.equal(show('3-4', 0.5), '1½–2');
  assert.equal(show(2, 2), '4');
  assert.equal(show(1, 1 / 12), '¼');
});

test('shows thirds', () => {
  const show = (qty: string | number, factor = 1) => formatAmount(scaleQty(qty, factor), 'tsp', 'pl');
  assert.equal(show('1/3'), '⅓');
  assert.equal(show('1/3', 2), '⅔');
  assert.equal(show(1.33), '1⅓');
  assert.equal(show('1/3', 3), '1');
});

test('shows weights as decimals, with a comma in Polish', () => {
  assert.equal(formatAmount(parseQty(3.5), 'kg', 'pl'), '3,5');
  assert.equal(formatAmount(parseQty(3.5), 'kg', 'en'), '3.5');
  assert.equal(formatAmount(scaleQty(200, 1 / 12), 'g', 'en'), '17');
});

test('a frying part without ingredients means 1 tbsp of oil', () => {
  assert.deepEqual(recipeIngredients(recipe({ parts: [{ type: 'frying' }] })), [
    { id: 'oil', qty: 1, unit: 'tbsp' },
  ]);
  const own = [{ id: 'oil', qty: 4, unit: 'tbsp' }];
  assert.deepEqual(
    recipeIngredients(recipe({ parts: [{ type: 'frying', ingredients: own }] })),
    own,
  );
});
