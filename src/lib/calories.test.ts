import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calories, ingredientKcal } from './calories.ts';
import { loadData } from './data.ts';

const { recipes, catalog } = loadData();

const find = (id: string) => {
  const recipe = recipes.find((r) => r.id === id);
  assert.ok(recipe, `no recipe "${id}"`);
  return recipe;
};

const round = (value?: number) => (value === undefined ? undefined : Math.round(value));

// The table in the Rules section of DESIGN.md.
const expected: [string, number, number | undefined, number | undefined, string[]][] = [
  // id, total kcal, servings, per serving, named as missing
  ['bibimguksu', 1168, 2, 584, []],
  ['japonskie-katsu-curry', 10566, 12, 880, []],
  ['ogorki-z-chilli', 3897, undefined, undefined, []],
  ['peanut-butter-noodles', 1162, 2, 581, []],
  ['placek-z-kimchi', 833, 2, 417, []],
  ['sos-do-placka-z-kimchi', 92, 4, 23, []],
];

for (const [id, total, servings, perServing, missing] of expected) {
  test(`calories: ${id}`, () => {
    const recipe = find(id);
    const result = calories(recipe, catalog);
    assert.equal(round(result.total), total);
    assert.equal(recipe.servings, servings);
    assert.equal(round(result.perServing), perServing);
    assert.deepEqual(result.missing, missing);
  });
}

test('a typed number overrides the calculation', () => {
  const recipe = { ...find('bibimguksu'), kcal_per_serving: 500 };
  assert.deepEqual(calories(recipe, catalog), { total: 1000, perServing: 500, missing: [] });
  assert.deepEqual(calories({ ...recipe, servings: undefined }, catalog), {
    total: undefined,
    perServing: 500,
    missing: [],
  });
});

test('calories of one ingredient line', () => {
  const made = { flour: { name: { en: 'flour' }, kcal: 300, grams: { cup: 100 }, aisle: 'dry' } };
  assert.equal(ingredientKcal({ id: 'flour', qty: '1-2', unit: 'cup' }, made), 450);
  assert.equal(ingredientKcal({ id: 'flour', qty: 50, unit: 'g' }, made), 150);
  assert.equal(ingredientKcal({ id: 'flour' }, made), undefined);
  assert.equal(ingredientKcal({ id: 'flour', qty: 1, unit: 'tbsp' }, made), undefined);
});
