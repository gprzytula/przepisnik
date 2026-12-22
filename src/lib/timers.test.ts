import assert from 'node:assert/strict';
import { test } from 'node:test';
import { clock, isDone, isRinging, readTimers, timerId, timerStep, withMinute, withTimer } from './timers.ts';

const MINUTE = 60 * 1000;
const title = { pl: 'Placek', en: 'Pancake' };

test('several timers run at once, the next to ring first', () => {
  let timers = withTimer([], timerId('pierogi', 0), title, 90, 0);
  timers = withTimer(timers, timerId('placek', 2), title, 3, 0);
  assert.deepEqual(timers.map(({ id }) => id), ['placek/2', 'pierogi/0']);
  assert.deepEqual(readTimers(JSON.stringify(timers), 0), timers);
  assert.deepEqual(timerStep(timers[0]), { recipe: 'placek', number: 3 });
});

test('starting a running timer again does not reset it', () => {
  const timers = withTimer([], 'placek/2', title, 3, 0);
  assert.equal(withTimer(timers, 'placek/2', title, 3, MINUTE), timers);
});

test('one more minute counts from now once the timer has finished', () => {
  const timers = withTimer([], 'placek/2', title, 3, 0);
  assert.equal(withMinute(timers, 'placek/2', MINUTE)[0].end, 4 * MINUTE);
  assert.equal(withMinute(timers, 'placek/2', 10 * MINUTE)[0].end, 11 * MINUTE);
});

test('a finished timer rings for a while and stays until much later', () => {
  const timers = withTimer([], 'placek/2', title, 3, 0);
  const [timer] = timers;
  assert.equal(isDone(timer, 3 * MINUTE - 1), false);
  assert.equal(isRinging(timer, 3 * MINUTE), true);
  assert.equal(isRinging(timer, 6 * MINUTE), false);
  assert.equal(isDone(timer, 6 * MINUTE), true);
  const text = JSON.stringify(timers);
  assert.equal(readTimers(text, 60 * MINUTE).length, 1);
  assert.equal(readTimers(text, 600 * MINUTE).length, 0);
});

test('the clock', () => {
  const timer = { id: 'a/0', title, end: 100 * MINUTE };
  assert.equal(clock(timer, 0), '1:40:00');
  assert.equal(clock(timer, 90 * MINUTE + 19_500), '9:41');
  assert.equal(clock(timer, 100 * MINUTE - 1), '0:01');
  assert.equal(clock(timer, 100 * MINUTE), '+0:00');
  assert.equal(clock(timer, 101 * MINUTE + 5000), '+1:05');
});

test('nothing saved, or something broken, is no timers', () => {
  for (const text of [null, '', 'x', '{}', '[null]', '[{"id":"a/0"}]', '[{"id":"a/0","title":{}}]']) {
    assert.deepEqual(readTimers(text, 0), []);
  }
});
