import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadData } from './data.ts';
import {
  addOwn,
  addRecipe,
  changeAmount,
  companionAmount,
  mergeShared,
  readShared,
  shareHash,
  shoppingList,
  sourceOf,
  stepAmount,
  type Source,
} from './shopping.ts';

const { recipes, catalog, labels } = loadData();
const aisles = Object.keys(labels.aisles);

const chosen = (id: string, amount: number) => ({
  source: sourceOf(recipes.find((recipe) => recipe.id === id)!),
  amount,
});

const list = (items: { source: Source; amount: number }[]) => shoppingList(items, catalog, aisles, labels.units);

const lines = (result: ReturnType<typeof list>) => [
  ...result.aisles.flatMap((group) => group.lines),
  ...result.home,
];

const line = (result: ReturnType<typeof list>, id: string) => {
  const found = lines(result).filter((l) => l.id === id);
  assert.equal(found.length, 1, `one line for ${id}`);
  return found[0];
};

const noodles = () => list([chosen('bibimguksu', 2), chosen('peanut-butter-noodles', 2)]);

test('bibimguksu and peanut butter noodles give one soy sauce line with 30 ml', () => {
  const result = noodles();
  assert.deepEqual(line(result, 'soy-sauce').amount, { range: { min: 30, max: 30 }, unit: 'ml' });
  assert.ok(result.home.some((l) => l.id === 'soy-sauce'), 'a staple is checked at home');
});

test('liquids are listed in ml, other things keep their spoons', () => {
  const amount = (id: string, ...parts: [number | string, string][]) => {
    const sources = parts.map(([qty, unit]) => ({ source: { ingredients: [{ id, qty, unit }] }, amount: 1 }));
    return line(list(sources), id).amount;
  };
  const ml = (min: number, max = min) => ({ range: { min, max }, unit: 'ml' });
  assert.deepEqual(amount('worcestershire', [5.5, 'tbsp']), ml(83));
  assert.deepEqual(amount('vinegar', [1, 'cup'], ['1-2', 'tbsp'], [1, 'tsp']), ml(260, 275));
  // A tablespoon of soy sauce weighs 18 g.
  assert.deepEqual(amount('soy-sauce', [36, 'g'], [1, 'tbsp']), ml(45));
  assert.deepEqual(amount('coconut-milk', [2, 'can']), { range: { min: 2, max: 2 }, unit: 'can' });
  assert.deepEqual(amount('cumin', [2, 'tsp']), { range: { min: 2, max: 2 }, unit: 'tsp' });
});

test('different units are added in grams', () => {
  // 1 tbsp (21 g) and 1 tsp (7 g) of honey.
  const spoons = ['tbsp', 'tsp'].map((unit) => ({
    source: { ingredients: [{ id: 'honey', qty: 1, unit }] },
    amount: 1,
  }));
  assert.deepEqual(line(list(spoons), 'honey').amount, { range: { min: 28, max: 28 }, unit: 'g' });
});

test('amounts follow the chosen servings and keep ranges', () => {
  const result = list([chosen('placek-z-kimchi', 4)]);
  assert.deepEqual(line(result, 'wheat-flour').amount?.range, { min: 1.5, max: 1.5 });
  const source = { ingredients: [{ id: 'egg', qty: '3-4', unit: 'pcs' }] };
  assert.deepEqual(line(list([{ source, amount: 2 }]), 'egg').amount?.range, { min: 6, max: 8 });
});

test('leaves out what is not bought, and keeps items without an amount', () => {
  const unmeasured = { source: { ingredients: [{ id: 'kimchi' }] }, amount: 1 };
  const result = list([chosen('placek-z-kimchi', 2), chosen('bibimguksu', 2), unmeasured]);
  assert.ok(!lines(result).some((l) => ['water', 'kimchi-juice', 'salt', 'sugar', 'oil'].includes(l.id)));
  assert.equal(line(result, 'lettuce').amount, undefined);
  // Kimchi has an amount in the recipes and none in the extra source.
  assert.equal(line(result, 'kimchi').more, true);
});

test('optional only when every recipe can do without', () => {
  const optional = { ingredients: [{ id: 'egg', qty: 1, unit: 'pcs', optional: true }] };
  const needed = { ingredients: [{ id: 'egg', qty: 1, unit: 'pcs' }] };
  assert.equal(line(list([{ source: optional, amount: 1 }]), 'egg').optional, true);
  const both = list([optional, needed].map((source) => ({ source, amount: 1 })));
  assert.equal(line(both, 'egg').optional, false);
});

test('a companion recipe gets the same servings', () => {
  assert.equal(companionAmount({ servings: 1 }, { servings: 2 }, 4), 4);
  assert.equal(companionAmount({}, { servings: 2 }, 4), 2);
  assert.equal(companionAmount({ servings: 3 }, {}, 2), 6);
  assert.equal(companionAmount({}, {}, 0.5), 0.5);
});

test('adding a recipe again replaces it and unticks its ingredients', () => {
  const saved = { recipes: { a: 2 }, ticks: ['egg', 'oil'] };
  assert.deepEqual(addRecipe(saved, 'a', 4, ['egg']), { recipes: { a: 4 }, ticks: ['oil'] });
});

test('hand-written items join their ingredient, or are listed apart', () => {
  const own = [catalog.egg.name.pl!, 'papier toaletowy', catalog['soy-sauce'].name.en!];
  const egg = { source: { ingredients: [{ id: 'egg', qty: 2, unit: 'pcs' }] }, amount: 1 };
  const result = shoppingList([egg], catalog, aisles, labels.units, own);
  assert.deepEqual(line(result, 'egg').amount?.range, { min: 2, max: 2 });
  assert.equal(line(result, 'egg').more, true);
  assert.equal(result.home.length, 0, 'a staple written by hand is bought');
  assert.deepEqual(result.other.map((item) => item.own), ['papier toaletowy']);
});

test('writing an item again keeps one and unticks it', () => {
  const saved = { recipes: {}, ticks: ['own:mydlo'], own: ['mydło'] };
  assert.deepEqual(addOwn(saved, ' Mydło ', catalog), { recipes: {}, ticks: [], own: ['Mydło'] });
});

test('a list survives the trip through a link, and bad links are ignored', () => {
  const saved = { recipes: { a: 2 }, ticks: ['egg'], own: ['żel #1 & 100%'] };
  assert.deepEqual(readShared(shareHash(saved)), saved);
  for (const hash of ['', '#list=', '#list=%', '#list=null', '#list={"recipes":{"a":-1}}']) {
    assert.equal(readShared(hash), undefined, hash);
  }
});

test('a received list adds to ours and unticks what is needed again', () => {
  const mine = { recipes: { a: 2 }, ticks: ['egg', 'oil'], own: [] };
  const sent = { recipes: { a: 2, b: 2 }, ticks: ['salt'], own: ['mydło'] };
  const merged = mergeShared(mine, sent, () => ['egg'], catalog);
  assert.deepEqual(merged, { recipes: { a: 2, b: 2 }, ticks: ['oil', 'salt'], own: ['mydło'] });
});

test('sugar is assumed to be at home, unless a lot is needed', () => {
  const sugar = (qty: number) => ({
    source: { ingredients: [{ id: 'sugar', qty, unit: 'g' }] },
    amount: 1,
  });
  assert.equal(lines(list([sugar(150)])).length, 0);
  assert.deepEqual(line(list([sugar(150), sugar(50)]), 'sugar').amount?.range, { min: 200, max: 200 });
});

test('ticks of long items survive the trip through a link', () => {
  const own = 'a'.repeat(80);
  const saved = { recipes: {}, ticks: [`own:${own}`, `typed:${'b'.repeat(200)}`], own: [own] };
  assert.deepEqual(readShared(shareHash(saved)), saved);
});

test('servings on the list go up and down by one, within limits', () => {
  assert.equal(stepAmount(2, 2, 1), 3);
  assert.equal(stepAmount(2, 1, -1), 1);
  assert.equal(stepAmount(2, 0.5, -1), 0.5); // never more after "less"
  assert.equal(stepAmount(2, 100, 1), 100);
  assert.equal(stepAmount(2, 150, 1), 150);
});

test('a recipe without servings goes through ×½, ×1, ×2', () => {
  assert.deepEqual([0.25, 0.5, 1, 1.5, 4].map((n) => stepAmount(undefined, n, 1)), [0.5, 1, 2, 2, 5]);
  assert.deepEqual([0.25, 0.5, 1, 1.5, 4].map((n) => stepAmount(undefined, n, -1)), [0.25, 0.5, 0.5, 1, 3]);
});

test('only a larger amount unticks the ingredients', () => {
  const saved = { recipes: { a: 2 }, ticks: ['egg', 'milk'], own: ['tea'] };
  assert.deepEqual(changeAmount(saved, 'a', 1, ['egg']), { ...saved, recipes: { a: 1 } });
  assert.deepEqual(changeAmount(saved, 'a', 3, ['egg']), { ...saved, recipes: { a: 3 }, ticks: ['milk'] });
});
