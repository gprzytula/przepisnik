import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadData } from './data.ts';
import { filterEntries, missingFor, normalize, pickSurprise, searchEntry, surprisePool } from './search.ts';
import type { Filters } from './search.ts';

const { recipes: all, catalog, labels } = loadData();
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
const entries = recipes.map((recipe) => searchEntry(recipe, catalog, labels));

const none: Filters = { query: '', categories: [], tags: [], kinds: [], sources: [], have: [] };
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

test('category, source and ingredient filters narrow the list', () => {
  assert.deepEqual(find({ categories: ['preserve', 'sauce'] }).matches, [
    'ogorki-z-chilli',
    'sos-do-placka-z-kimchi',
  ]);
  assert.deepEqual(find({ sources: ['nobody'] }).matches, []);
  assert.deepEqual(find({ only: ['bibimguksu', 'gone'] }).matches, ['bibimguksu']);
});

test('more ingredients at home find more recipes, the ones missing the least first', () => {
  const one = find({ have: ['kimchi'] }).matches;
  assert.deepEqual(one, ['placek-z-kimchi', 'bibimguksu']);
  const two = find({ have: ['kimchi', 'potato'] }).matches;
  assert.deepEqual([...two].sort(), ['bibimguksu', 'japonskie-katsu-curry', 'placek-z-kimchi']);

  const pancake = entries.find((e) => e.id === 'placek-z-kimchi')!;
  assert.ok(!pancake.needs.includes('water') && !pancake.needs.includes('wheat-flour'));
  assert.deepEqual(missingFor(pancake, pancake.needs), []);
});

test('search finds the author, the category and the kind of dish', () => {
  assert.ok(find({ query: 'aaron' }).matches.includes('bibimguksu'));
  assert.deepEqual(find({ query: 'mom' }).matches, ['ogorki-z-chilli']);
  assert.deepEqual(find({ query: 'przetwory' }).matches, ['ogorki-z-chilli']);
  assert.deepEqual(find({ query: 'quick noodles' }).matches, ['bibimguksu', 'peanut-butter-noodles']);
  assert.ok(find({ query: 'ostry' }).matches.includes('bibimguksu'));
});

test('kinds follow from the time and the ingredients, and all chosen ones must fit', () => {
  assert.deepEqual(find({ kinds: ['quick', 'spicy'] }).matches, [
    'bibimguksu',
    'peanut-butter-noodles',
    'sos-do-placka-z-kimchi',
  ]);
  assert.deepEqual(find({ kinds: ['vegetarian'] }).matches, ['ogorki-z-chilli', 'sos-do-placka-z-kimchi']);

  const jar = recipes.find((r) => r.id === 'ogorki-z-chilli')!;
  const extra = (item: object) =>
    searchEntry({ ...jar, parts: [...jar.parts, { ingredients: [item as never] }] }, { ...catalog, x: { ...catalog.egg, added: 9 } }).tags;
  assert.ok(extra({ id: 'egg' }).includes('vegetarian'));
  assert.ok(!extra({ id: 'x' }).includes('vegetarian'), 'an ingredient from the form proves nothing');
  assert.ok(!extra({ id: 'udon', optional: true }).includes('noodles'));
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

test('surprise me shows every recipe before it repeats one, and skips recent meals', () => {
  const three = entries.slice(0, 3);
  const [a, b, c] = three.map((e) => e.id);
  for (const random of [() => 0, () => 0.99]) {
    assert.equal(pickSurprise(three, [a, b], [], random)?.id, c);
    assert.equal(pickSurprise(three, [a], [b], random)?.id, c);
    assert.notEqual(pickSurprise(three, [a, b, c], [], random)?.id, c, 'not the last one twice');
    assert.equal(pickSurprise(three.slice(0, 2), [a], [a, b], random)?.id, b, 'recent is better than nothing');
    assert.equal(pickSurprise(three.slice(0, 1), [a], [], random)?.id, a);
  }
  assert.equal(pickSurprise([], []), undefined);
});
