import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calories } from './calories.ts';
import { loadData } from './data.ts';
import { ingredientMacros, macros } from './macros.ts';

const { recipes, catalog } = loadData();

test('macros of one ingredient line', () => {
  const made = {
    flour: { name: { en: 'flour' }, kcal: 300, protein: 10, carbs: 70, fat: 2, grams: { cup: 100 }, aisle: 'dry' },
    bare: { name: { en: 'bare' }, kcal: 100, grams: { cup: 100 }, aisle: 'dry' },
  };
  assert.deepEqual(ingredientMacros({ id: 'flour', qty: '1-2', unit: 'cup' }, made), {
    protein: 15,
    carbs: 105,
    fat: 3,
  });
  assert.equal(ingredientMacros({ id: 'flour' }, made), undefined);
  assert.equal(ingredientMacros({ id: 'flour', qty: 1, unit: 'tbsp' }, made), undefined);
  assert.equal(ingredientMacros({ id: 'bare', qty: 50, unit: 'g' }, made), undefined);
});

test('every catalog entry has macros, except those added through the form', () => {
  for (const [id, entry] of Object.entries(catalog)) {
    if (entry.custom || entry.added !== undefined) continue;
    for (const key of ['protein', 'carbs', 'fat'] as const) {
      assert.ok(entry[key] !== undefined && entry[key] >= 0, `${id}: ${key}`);
    }
  }
});

test('macros roughly agree with kcal for every counted recipe', () => {
  for (const recipe of recipes) {
    const { total } = macros(recipe, catalog);
    const kcal = calories({ ...recipe, kcal_per_serving: undefined }, catalog).total;
    if (!total || !kcal || kcal < 200) continue;
    const fromMacros = 4 * total.protein + 4 * total.carbs + 9 * total.fat;
    // Fibre and alcohol make the two differ a little; a typo in a value would be far off.
    assert.ok(Math.abs(fromMacros - kcal) / kcal < 0.25, `${recipe.id}: ${Math.round(fromMacros)} vs ${Math.round(kcal)}`);
  }
});

test('macros are per serving and for the whole recipe', () => {
  const recipe = recipes.find((r) => r.id === 'bibimguksu')!;
  const { total, perServing } = macros(recipe, catalog);
  assert.ok(total && perServing && recipe.servings);
  assert.equal(Math.round(perServing.protein * recipe.servings), Math.round(total.protein));
});
