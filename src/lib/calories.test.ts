import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calories } from './calories.ts';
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
  ['bibimguksu', 1153, 2, 577, ['kimchi']],
  ['japonskie-katsu-curry', 2916, 12, 243, ['rice', 'chicken-cutlet']],
  ['ogorki-z-chilli', 3897, undefined, undefined, []],
  ['peanut-butter-noodles', 1162, 2, 581, []],
  ['placek-z-kimchi', 709, 2, 355, []],
  ['sos-do-placka-z-kimchi', 84, 1, 84, []],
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
