import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readCooking, stepToOpen, withCooking } from './cooking.ts';

const HOUR = 60 * 60 * 1000;

test('ticks and servings of several recipes are kept apart', () => {
  let saved = withCooking({}, 'placek', 4, ['step.0'], 1);
  saved = withCooking(saved, 'sos', 2, ['0.0.vinegar'], 2);
  assert.deepEqual(readCooking(JSON.stringify(saved), 3), {
    placek: { amount: 4, ticks: ['step.0'], at: 1 },
    sos: { amount: 2, ticks: ['0.0.vinegar'], at: 2 },
  });
});

test('a recipe without ticks is forgotten', () => {
  const saved = withCooking({}, 'placek', 4, ['step.0'], 1);
  assert.deepEqual(withCooking(saved, 'placek', 4, [], 2), {});
});

test('a recipe opened in cooking mode is being cooked, also before the first tick', () => {
  const saved = withCooking({}, 'placek', 4, [], 1, 0);
  assert.deepEqual(readCooking(JSON.stringify(saved), 2), { placek: { amount: 4, ticks: [], step: 0, at: 1 } });
});

test('cooking opens at the step where it was left', () => {
  assert.equal(stepToOpen(undefined, [false, false]), 0);
  assert.equal(stepToOpen(undefined, [true, false, false]), 1);
  assert.equal(stepToOpen(2, [true, false, false]), 2);
  // Ticked off in the list since then, or the recipe has fewer steps now.
  assert.equal(stepToOpen(0, [true, false]), 1);
  assert.equal(stepToOpen(7, [true, false]), 1);
  assert.equal(stepToOpen(1, [true, true]), 1);
});

test('ticks last through a long recipe, but not until the next time', () => {
  const text = JSON.stringify(withCooking({}, 'ogorki', 1, ['step.0'], 0));
  assert.deepEqual(Object.keys(readCooking(text, 30 * HOUR)), ['ogorki']);
  assert.deepEqual(readCooking(text, 100 * HOUR), {});
});

test('nothing saved, or something broken, is an empty start', () => {
  for (const text of [null, '', 'x', '3', 'null', '{"a":null}', '{"a":{"ticks":["x"]}}']) {
    assert.deepEqual(readCooking(text, 0), {});
  }
});
