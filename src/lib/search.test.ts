import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadData } from './data.ts';
import { filterEntries, normalize, pickSurprise, searchEntry, surprisePool } from './search.ts';
import type { Filters } from './search.ts';

const { recipes: all, catalog } = loadData();
// The expected lists are about these recipes; adding more must not fail the publish.
const KNOWN = [
  'bibimguksu',
  'japonskie-katsu-curry',
  'ogorki-z-chilli',
  'peanut-butter-noodles',
  'placek-z-kimchi',
  'sos-do-placka-z-kimchi',
];
const recipes = all.filter((recipe) => KNOWN.includes(recipe.id));
const entries = recipes.map((recipe) => searchEntry(recipe, catalog));

const none: Filters = { query: '', categories: [], tags: [], without: [], have: [] };
const find = (filters: Partial<Filters>) => {
  const { matches, unknownTime } = filterEntries(entries, { ...none, ...filters });
  return { matches: matches.map((e) => e.id), unknownTime: unknownTime.map((e) => e.id) };
};
const pool = (filters: Partial<Filters>) =>
  surprisePool(entries, { ...none, ...filters }).map((e) => e.id);

test('accents are ignored, including ł', () => {
  assert.equal(normalize('Żółty ŁOSOŚ, ogórki'), 'zolty losos, ogorki');
});

test('search covers titles and ingredients in both languages', () => {
  assert.deepEqual(find({ query: 'ogorki' }).matches, ['ogorki-z-chilli']);
  assert.deepEqual(find({ query: 'OGÓRKI ' }).matches, ['ogorki-z-chilli']);
  assert.deepEqual(find({ query: 'maslo orzechowe' }).matches, ['peanut-butter-noodles']);
  assert.deepEqual(find({ query: 'peanut' }).matches, ['peanut-butter-noodles']);
  assert.deepEqual(find({ query: 'no such dish' }).matches, []);
});

test('category, equipment and ingredient filters narrow the list', () => {
  assert.deepEqual(find({ categories: ['preserve', 'sauce'] }).matches, [
    'ogorki-z-chilli',
    'sos-do-placka-z-kimchi',
  ]);
  assert.ok(!find({ without: ['frying-pan'] }).matches.includes('placek-z-kimchi'));
  assert.deepEqual(find({ have: ['kimchi', 'egg'] }).matches, ['bibimguksu', 'placek-z-kimchi']);
});

test('a time filter lists recipes without a time separately', () => {
  const dip = recipes.find((r) => r.id === 'sos-do-placka-z-kimchi')!;
  const untimed = searchEntry({ ...dip, id: 'untimed', time: undefined, steps: undefined }, catalog);
  const { matches, unknownTime } = filterEntries([...entries, untimed], { ...none, maxMinutes: 120 });
  assert.deepEqual(matches.map((e) => e.id), KNOWN.filter((id) => id !== 'ogorki-z-chilli'));
  assert.deepEqual(unknownTime.map((e) => e.id), ['untimed']);
});

test('surprise me picks only main dishes unless a category is chosen', () => {
  const mains = recipes.filter((r) => [r.category].flat().includes('main')).map((r) => r.id);
  assert.deepEqual(pool({}), mains);
  assert.deepEqual(pool({ query: 'ogorki' }), []);
  assert.deepEqual(pool({ categories: ['sauce'] }), ['sos-do-placka-z-kimchi']);
  assert.deepEqual(pool({ maxMinutes: 20 }), ['bibimguksu', 'peanut-butter-noodles']);
});

test('surprise me does not repeat the last recipe unless it is the only one', () => {
  const two = entries.slice(0, 2);
  for (const random of [() => 0, () => 0.99]) {
    assert.equal(pickSurprise(two, two[0].id, random)?.id, two[1].id);
    assert.equal(pickSurprise(two.slice(0, 1), two[0].id, random)?.id, two[0].id);
  }
  assert.equal(pickSurprise([], null), undefined);
});
