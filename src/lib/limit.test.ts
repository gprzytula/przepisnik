import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readLimit } from './limit.ts';

test('the daily limit is a whole number, or there is none', () => {
  for (const text of ['2500', ' 2 500', '2,500 kcal', '2.500', '2500.5']) assert.equal(readLimit(text), 2500, text);
  for (const text of ['', null, undefined, '0', '-5', 'dużo', '999999']) assert.equal(readLimit(text), undefined);
});
