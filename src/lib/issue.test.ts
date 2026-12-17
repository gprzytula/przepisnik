import { parse } from 'yaml';
import { calories } from './calories.ts';
import { catalogWith, newEntries } from './newIngredients.ts';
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
  assert.deepEqual(line('coś tajnego 200 g'), { text: { pl: 'coś tajnego 200 g' } });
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

test('an icon colour is taken only if it is in the list', () => {
  const pick = (name: string) =>
    recipeFromIssue(`${body}\n\n### Kolor ikonki / Icon colour\n\n${name}`, 7, catalog, labels.categories, new Set(), {}, labels.colors)
      .color;
  assert.equal(pick('mint'), 'mint');
  assert.equal(pick('Różowy'), 'pink');
  assert.equal(pick('#000000'), undefined);
});

test('only pictures attached on GitHub are fetched', () => {
  assert.equal(photoLink('![a](https://example.com/a.jpg)'), undefined);
  assert.match(photoLink('<img src="https://github.com/user-attachments/assets/ab-12">')!, /ab-12$/);
});

test('an ingredient described in the form joins the catalog', () => {
  // Its own small catalog: the real one grows through the app.
  const small = { salt: { name: { pl: 'sól', en: 'salt' }, kcal: 0, grams: {}, aisle: 'spices' } };
  const made = newEntries(
    ['kalafior | cauliflower | warzywa | 25', 'sól | sea salt | spices | 0', 'bez nazwy |  | dry | 1'],
    small, labels.aisles, 9,
  );
  assert.deepEqual(made, {
    cauliflower: { name: { pl: 'kalafior', en: 'cauliflower' }, kcal: 25, grams: {}, aisle: 'vegetables', added: 9 },
  });
  const all = { ...small, ...made };
  assert.deepEqual(ingredientLine('kalafior 2 szt.', all), { id: 'cauliflower', qty: 2, unit: 'pcs' });
  // No weight for a piece, so there is no calorie number rather than a wrong one.
  const recipe = { id: 'x', title: { pl: 'x' }, category: 'main', parts: [{ ingredients: [{ id: 'cauliflower', qty: 2, unit: 'pcs' }] }] };
  assert.deepEqual(calories(recipe, all), { missing: ['cauliflower'] });
  // Editing the issue writes the same entry again instead of a second one.
  assert.deepEqual(Object.keys(newEntries(['kalafior | cauliflower | warzywa | 30'], all, labels.aisles, 9)), ['cauliflower']);
  assert.deepEqual(newEntries(['kalafior | cauliflower | warzywa | 30'], all, labels.aisles, 10), {});

  const file = catalogWith('# note\nsalt: { kcal: 0 }\n', made);
  assert.equal(parse(file).cauliflower.name.en, 'cauliflower');
  assert.ok(file.startsWith('# note\nsalt: { kcal: 0 }\n'));
  assert.equal(catalogWith(file, made), file);
});

test('a typed line of another recipe is not taken for a catalog ingredient', () => {
  const typed = { 'typed:coś': { name: { pl: 'coś' }, grams: {}, aisle: 'other', custom: true } };
  assert.deepEqual(ingredientLine('coś', typed), { text: { pl: 'coś' } });
});

test('a step phase is not guessed from a similar word', () => {
  const steps = 'Przygotuj sos\nPokrój pieczarki\nGotowe ciasto rozwałkować\nUgotować ryż\nPiec 20 minut';
  const recipe = recipeFromIssue(body.replace('1. Pokroić.', steps), 7, catalog, labels.categories);
  assert.deepEqual(recipe.steps!.map((step) => step.phase), ['prep', 'prep', 'prep', 'cook', 'bake', 'fry']);
});

test('a time may have a part of an hour', () => {
  const time = (typed: string) => recipeFromIssue(body.replace('1 godz 20 min', typed), 7, catalog, labels.categories).time;
  assert.deepEqual(time('1,5 h'), { total: 90 });
  assert.deepEqual(time('1/2 godz'), { total: 30 });
});

test('a number at the start of a step is kept unless it numbers the list', () => {
  const recipe = recipeFromIssue(body.replace('1. Pokroić.', '1.5 godziny dusić\n2)Pokroić'), 7, catalog, labels.categories);
  assert.deepEqual(recipe.steps!.slice(0, 2).map((step) => step.text.pl), ['1.5 godziny dusić', 'Pokroić']);
});
