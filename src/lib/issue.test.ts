import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadData } from './data.ts';
import { ingredientLine, photoLink, recipeFromIssue, slug } from './issue.ts';

const { catalog, labels } = loadData();
const line = (text: string) => ingredientLine(text, catalog);

test('lines with a catalog name become catalog ingredients', () => {
  assert.deepEqual(line('mąka pszenna 3/4 szklanki'), { id: 'wheat-flour', qty: '3/4', unit: 'cup' });
  assert.deepEqual(line('- 2 łyżki sos sojowy'), { id: 'soy-sauce', qty: 2, unit: 'tbsp' });
  assert.deepEqual(line('jajko 1 szt.'), { id: 'egg', qty: 1, unit: 'pcs' });
  assert.deepEqual(line('sól'), { id: 'salt' });
});

test('everything else is kept as typed', () => {
  assert.deepEqual(line('boczek wędzony 200 g'), { text: { pl: 'boczek wędzony 200 g' } });
  // The catalog has no weight for this unit.
  assert.deepEqual(line('1 szklanka jajko'), { text: { pl: '1 szklanka jajko' } });
});

const body = [
  '### Nazwa / Name', '', 'Żółta zupa!', '',
  '### Kategoria / Category', '', 'side (dodatek)', '',
  '### Składniki / Ingredients', '', 'marchew 2', 'coś tajnego', '',
  '### Przygotowanie / Steps', '', '1. Pokroić.', '2. Podsmażyć na patelni.', '',
  '### Liczba porcji / Servings', '', '4 porcje', '',
  '### Czas / Time', '', '1 godz 20 min', '',
  '### Od kogo lub skąd / From whom or where', '', '_No response_',
].join('\n');

test('an issue becomes a recipe', () => {
  const recipe = recipeFromIssue(body, 7, catalog, labels.categories);
  assert.equal(recipe.title.pl, 'Żółta zupa!');
  assert.equal(slug(recipe.title.pl!), 'zolta-zupa');
  assert.equal(recipe.category, 'side');
  assert.equal(recipe.servings, 4);
  assert.deepEqual(recipe.time, { total: 80 });
  assert.equal(recipe.source, undefined);
  assert.deepEqual(recipe.steps!.map((step) => step.phase), ['prep', 'fry']);
  assert.deepEqual(recipe.parts[1], { type: 'frying' });
});

test('an issue without ingredients is refused', () => {
  assert.throws(() => recipeFromIssue('### Nazwa / Name\n\nX', 1, catalog, labels.categories), /ingredients/);
});

test('the category may be typed in Polish', () => {
  const polish = body.replace('side (dodatek)', 'Przekąska');
  assert.equal(recipeFromIssue(polish, 7, catalog, labels.categories).category, 'snack');
});

test('only an existing icon is taken', () => {
  const icons = new Set(['cake']);
  const pick = (name: string) =>
    recipeFromIssue(`${body}\n\n### Ikonka / Icon\n\n${name}`, 7, catalog, labels.categories, icons).icon;
  assert.equal(pick('Cake'), 'cake');
  assert.equal(pick('../secret'), undefined);
  assert.equal(pick('_No response_'), undefined);
});

test('only pictures attached on GitHub are fetched', () => {
  assert.equal(photoLink('![a](https://example.com/a.jpg)'), undefined);
  assert.match(photoLink('<img src="https://github.com/user-attachments/assets/ab-12">')!, /ab-12$/);
});
