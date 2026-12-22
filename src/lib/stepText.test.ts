import assert from 'node:assert/strict';
import { test } from 'node:test';
import { textPieces } from './stepText.ts';

const units = { tbsp: { pl: 'łyżka', en: 'tbsp' }, ml: { pl: 'ml', en: 'ml' } };

test('amounts are cut out of the text', () => {
  assert.deepEqual(textPieces('Heat {1/2 tbsp} oil.', units), ['Heat ', { qty: '1/2', unit: 'tbsp' }, ' oil.']);
  assert.deepEqual(textPieces('{5-10 ml}{1.5 tbsp}', units), [
    { qty: '5-10', unit: 'ml' },
    { qty: '1.5', unit: 'tbsp' },
  ]);
  assert.deepEqual(textPieces('Fry 2 minutes.', units), ['Fry 2 minutes.']);
});

test('braces that hold no amount are kept as typed', () => {
  for (const text of ['{a}', '{2 shovel}', '{tbsp}', '{1 toString}']) assert.deepEqual(textPieces(text, units), [text]);
});
