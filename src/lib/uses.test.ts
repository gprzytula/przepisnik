import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkRecipes } from './checks.ts';
import { loadData } from './data.ts';
import type { Recipe, Step } from './types.ts';
import { stepLines } from './uses.ts';

const { catalog, labels } = loadData();

// Made up, so that filling in a real recipe does not change what is tested.
const recipe: Recipe = {
  id: 'x',
  title: { en: 'X' },
  category: 'main',
  parts: [
    {
      ingredients: [
        { id: 'onion', qty: 1, unit: 'pcs' },
        { id: 'garlic', qty: 2, unit: 'clove' },
        { id: 'soy-sauce', qty: 1, unit: 'tbsp' },
        { id: 'sesame-oil', qty: 1, unit: 'tsp' },
        { id: 'oil', qty: 1, unit: 'tbsp' },
      ],
    },
    { name: { pl: 'Sos', en: 'Sauce' }, ingredients: [{ id: 'soy-sauce', qty: 2, unit: 'tbsp' }, { id: 'sugar', qty: 1, unit: 'tsp' }] },
    { type: 'frying' },
  ],
};

const used = (step: Partial<Step>) =>
  stepLines({ phase: 'prep', text: { en: '' }, ...step }, recipe, catalog).map(
    ({ part, ingredient }) => `${ingredient.id}@${part}`,
  );

test('ingredient names are found in the text, in both languages and with endings', () => {
  assert.deepEqual(used({ text: { en: 'Slice the onion.' } }), ['onion@0']);
  assert.deepEqual(used({ text: { pl: 'Pokroić cebulę i czosnek.' } }), ['onion@0', 'garlic@0']);
});

test('"oil" is not found in "sesame oil"', () => {
  assert.deepEqual(used({ text: { en: 'Add the sesame oil.' } }), ['sesame-oil@0']);
});

test('a group is found by its name, an ingredient in two groups gives both lines', () => {
  assert.deepEqual(used({ text: { en: 'Mix the sauce.' } }), ['soy-sauce@1', 'sugar@1']);
  assert.deepEqual(used({ text: { en: 'Add the soy sauce.' } }), ['soy-sauce@0', 'soy-sauce@1']);
});

test('a short name is not found in a longer word', () => {
  assert.deepEqual(used({ text: { pl: 'Dodać makaron.' } }), []);
});

test('the step\'s own list wins: ids, groups, id@group and an empty list', () => {
  const text = { en: 'Slice the onion.' };
  assert.deepEqual(used({ text, uses: ['garlic', 'sauce'] }), ['garlic@0', 'soy-sauce@1', 'sugar@1']);
  assert.deepEqual(used({ text, uses: ['soy-sauce@sauce'] }), ['soy-sauce@1']);
  assert.deepEqual(used({ text, uses: ['frying'] }), ['oil@2']);
  assert.deepEqual(used({ text, uses: [] }), []);
});

test('the build refuses a step that uses something the recipe does not have', () => {
  const check = (uses: string[]) =>
    checkRecipes({
      recipes: [{ file: 'x.yaml', recipe: { ...recipe, steps: [{ phase: 'prep', text: { en: 'Go.' }, uses }] } }],
      catalog,
      labels,
      icons: new Set(),
    }).errors;
  assert.deepEqual(check(['onion', 'sauce', 'sugar@sauce', 'frying']), []);
  assert.equal(check(['carrot']).length, 1);
  assert.equal(check(['sugar@frying']).length, 1);
});

test('a step can use a part of an ingredient', () => {
  const step: Step = { phase: 'fry', text: { en: '' }, uses: ['onion', { id: 'oil@frying', qty: '1/2', unit: 'tbsp' }] };
  assert.deepEqual(
    stepLines(step, recipe, catalog).map(({ part, ingredient }) => [part, ingredient.id, ingredient.qty]),
    [[0, 'onion', 1], [2, 'oil', '1/2']],
  );
});

test('the build refuses a wrong part of an ingredient, and braces that are no amount', () => {
  const check = (step: Partial<Step>, extra: Partial<Recipe> = {}) =>
    checkRecipes({
      recipes: [{ file: 'x.yaml', recipe: { ...recipe, ...extra, steps: [{ phase: 'prep', text: { en: 'Go.' }, ...step }] } }],
      catalog,
      labels,
      icons: new Set(),
    }).errors.length;
  assert.equal(check({ uses: [{ id: 'oil@frying', qty: 1, unit: 'tsp' }] }), 0);
  // In two groups, more than there is, an unknown unit, and not in the recipe.
  assert.equal(check({ uses: [{ id: 'oil', qty: 1, unit: 'tsp' }] }), 1);
  assert.equal(check({ uses: [{ id: 'oil@frying', qty: 2, unit: 'tbsp' }] }), 1);
  assert.equal(check({ uses: [{ id: 'garlic', qty: 1, unit: 'shovel' }] }), 1);
  assert.equal(check({ uses: [{ id: 'carrot', qty: 1, unit: 'g' }] }), 1);

  assert.equal(check({ text: { en: 'Heat {1 tbsp} oil.' } }), 0);
  assert.equal(check({ text: { en: 'Heat {1 spoon} oil.' } }), 1);
  // Someone typing braces into the form must not stop their recipe.
  assert.equal(check({ text: { en: 'Heat {1 spoon} oil.' } }, { issue: 1 }), 0);
});
