import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatMinutes, mealWord, recipeTime, unitWord } from './format.ts';
import type { Recipe } from './types.ts';

const recipe = (extra: Partial<Recipe>): Recipe => ({
  id: 'x',
  title: { pl: 'x' },
  category: 'main',
  parts: [],
  ...extra,
});

const step = (minutes?: number) => ({ text: { pl: 'x' }, phase: 'cook', minutes });

test('time comes from `time`, else from the steps, else is unknown', () => {
  const steps = [step(10), step(), step(71)];
  assert.deepEqual(recipeTime(recipe({ time: { total: 30 }, steps })), { minutes: 30, atLeast: false });
  assert.deepEqual(recipeTime(recipe({ steps })), { minutes: 81, atLeast: true });
  assert.equal(recipeTime(recipe({ steps: [step()] })), undefined);
});

test('minutes are shown as hours and minutes', () => {
  assert.equal(formatMinutes(45), '45 min');
  assert.equal(formatMinutes(81), '1 h 21 min');
  assert.equal(formatMinutes(1080), '18 h');
});

test('the word for meals follows the number', () => {
  assert.deepEqual(
    [0.5, 1, 1.5, 2, 5, 12, 22].map((count) => mealWord(count, 'pl')),
    ['posiłku', 'posiłek', 'posiłku', 'posiłki', 'posiłków', 'posiłków', 'posiłki'],
  );
  assert.equal(mealWord(0.5, 'en'), 'meal');
  assert.equal(mealWord(1.5, 'en'), 'meals');
});

test('unit words follow the number', () => {
  const clove = { pl: 'ząbek', en: 'clove', few: 'ząbki', many: 'ząbków', part: 'ząbka', en_many: 'cloves' };
  const pl = ['1', '2', '3–4', '5', '12', '22', '½', '1½', '1–2'].map((n) => unitWord(clove, n, 'pl'));
  assert.deepEqual(pl, ['ząbek', 'ząbki', 'ząbki', 'ząbków', 'ząbków', 'ząbki', 'ząbka', 'ząbka', 'ząbki']);
  const en = ['½', '1', '1½', '2'].map((n) => unitWord(clove, n, 'en'));
  assert.deepEqual(en, ['clove', 'clove', 'cloves', 'cloves']);
  assert.equal(unitWord({ pl: 'g', en: 'g' }, '200', 'pl'), 'g');
});

test('one spoon inside a Polish sentence', () => {
  const spoon = { pl: 'łyżka', en: 'tbsp', few: 'łyżki', many: 'łyżek', part: 'łyżki', acc: 'łyżkę' };
  assert.deepEqual(['1', '2', '½'].map((n) => unitWord(spoon, n, 'pl', true)), ['łyżkę', 'łyżki', 'łyżki']);
  assert.equal(unitWord(spoon, '1', 'pl'), 'łyżka');
});
