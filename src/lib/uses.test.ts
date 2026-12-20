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
