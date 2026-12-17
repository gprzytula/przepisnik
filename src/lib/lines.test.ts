import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadData } from './data.ts';
import { ingredientLine, recipeFromIssue } from './issue.ts';
import { groupParts, groupText, ingredientParts, ingredientText, stepParts, stepText, tidyQty } from './lines.ts';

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

test('notes, "optional" and groups survive a round trip', () => {
  const line = ingredientText('skyr', '300', 'g', { note: 'gęsty', noteEn: 'thick', optional: true });
  assert.equal(line, 'skyr 300 g (gęsty | thick) (opcjonalnie)');
  assert.deepEqual(ingredientParts(line, ['g']), { name: 'skyr', qty: '300', unit: 'g', note: 'gęsty', noteEn: 'thick', optional: true });
  assert.deepEqual(ingredientLine(line, catalog), {
    id: 'skyr', qty: 300, unit: 'g', note: { pl: 'gęsty', en: 'thick' }, optional: true,
  });
  // Brackets that belong to a catalog name are not a note.
  assert.deepEqual(ingredientLine('curd cheese (twaróg) 200 g', catalog), { id: 'cottage-cheese', qty: 200, unit: 'g' });
  assert.deepEqual(groupParts(groupText('Sos', 'Sauce')), { pl: 'Sos', en: 'Sauce' });
  assert.equal(groupParts('sól'), undefined);
});

test('English texts, groups and notes reach the recipe', () => {
  const body = [
    '### Nazwa / Name', 'Zupa', '### Nazwa po angielsku / Name in English', 'Soup', '### Kategoria / Category', 'main',
    '### Składniki / Ingredients', 'sól', 'Sos | Sauce:', 'skyr 300 g', 'Pusta:',
    '### Przygotowanie / Steps', stepText('gotowanie', 'Gotować.', 'Boil.'), 'Podać. || Serve.',
    '### Uwagi / Notes', 'Dobre na zimno.', '### Uwagi po angielsku / Notes in English', 'Good cold.',
  ].join('\n');
  const recipe = recipeFromIssue(body, 1, catalog, labels.categories, new Set(), labels.phases);
  assert.deepEqual(recipe.title, { pl: 'Zupa', en: 'Soup' });
  assert.deepEqual(recipe.parts, [
    { ingredients: [{ id: 'salt' }] },
    { name: { pl: 'Sos', en: 'Sauce' }, ingredients: [{ id: 'skyr', qty: 300, unit: 'g' }] },
  ]);
  assert.deepEqual(recipe.steps, [
    { phase: 'cook', text: { pl: 'Gotować.', en: 'Boil.' } },
    { phase: 'serve', text: { pl: 'Podać.', en: 'Serve.' } },
  ]);
  assert.deepEqual(recipe.notes, { pl: 'Dobre na zimno.', en: 'Good cold.' });
});
