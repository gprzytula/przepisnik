import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkRecipes } from './checks.ts';
import type { Labels, Recipe } from './types.ts';

test('numbers of a recipe must be numbers above 0', () => {
  const labels = { categories: { side: {} }, phases: { prep: {} } } as unknown as Labels;
  const errorsOf = (fields: object) => {
    const recipe = { id: 'x', title: { en: 'X' }, category: 'side', parts: [{ ingredients: [] }], ...fields } as Recipe;
    const { errors } = checkRecipes({ recipes: [{ file: 'x', recipe }], catalog: {}, labels, icons: new Set() });
    return errors.map((error) => error.split(': ')[1]);
  };
  assert.deepEqual(errorsOf({ servings: 2, time: { total: 10 }, makes: { qty: '3-4', en: 'jars' } }), []);
  assert.deepEqual(
    errorsOf({
      servings: 0,
      time: { total: '10' },
      makes: { qty: 'about 4', en: 'jars' },
      kcal_per_serving: -1,
      steps: [{ phase: 'prep', text: { en: 'x' }, minutes: '10' }],
    }),
    ['servings', 'kcal_per_serving', 'time.total', 'makes.qty', 'steps[0].minutes'],
  );
});
