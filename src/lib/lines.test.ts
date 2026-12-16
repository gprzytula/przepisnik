import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadData } from './data.ts';
import { ingredientLine, recipeFromIssue } from './issue.ts';
import { ingredientParts, ingredientText, stepParts, stepText, tidyQty } from './lines.ts';

const { catalog, labels } = loadData();

test('amounts are tidied', () => {
  assert.equal(tidyQty('1,5'), '1.5');
  assert.equal(tidyQty('½'), '1/2');
  assert.equal(tidyQty('¾'), '3/4');
  assert.equal(tidyQty('⅓'), '1/3');
  assert.equal(tidyQty('⅔'), '2/3');
  assert.equal(tidyQty('1⅓'), '1.33');
  assert.equal(tidyQty('1½'), '1.5');
  assert.equal(tidyQty('1 1/2'), '1.5');
  assert.equal(tidyQty('2 - 3'), '2-3');
  assert.equal(tidyQty(''), '');
  assert.equal(tidyQty('trochę'), undefined);
});

test('every unit of the form is understood', () => {
  const made = { flour: { name: { pl: 'coś' }, kcal: 1, aisle: 'dry', grams: {} as Record<string, number> } };
  for (const [id, unit] of Object.entries(labels.units)) {
    if (id === 'large') continue;
    made.flour.grams = { [id]: 1 };
    for (const word of [unit.pl!, unit.en!]) {
      const line = ingredientText('coś', '2', word);
      assert.deepEqual(ingredientLine(line, made), { id: 'flour', qty: 2, unit: id }, line);
      assert.deepEqual(ingredientParts(line, [word]), { name: 'coś', qty: '2', unit: word });
    }
  }
});

test('a unit word that is part of the name still matches', () => {
  assert.deepEqual(ingredientLine('1 kostka rosołowa', catalog), { id: 'stock-cube', qty: 1, unit: 'pcs' });
});

test('a chosen phase is used instead of a guess', () => {
  assert.deepEqual(stepParts(stepText('pieczenie', 'Smażyć.')), { phase: 'pieczenie', text: 'Smażyć.' });
  const body = [
    '### Nazwa / Name', 'X', '### Kategoria / Category', 'main', '### Składniki / Ingredients', 'sól',
    '### Przygotowanie / Steps', '[pieczenie] Smażyć.', '[resting] Czekać.', '[??] Pokroić.',
  ].join('\n');
  const recipe = recipeFromIssue(body, 1, catalog, labels.categories, new Set(), labels.phases);
  assert.deepEqual(recipe.steps, [
    { phase: 'bake', text: { pl: 'Smażyć.' } },
    { phase: 'rest', text: { pl: 'Czekać.' } },
    { phase: 'prep', text: { pl: '[??] Pokroić.' } },
  ]);
});
