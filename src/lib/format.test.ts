import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatMinutes, mealWord, recipeTime } from './format.ts';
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
