import assert from 'node:assert/strict';
import { test } from 'node:test';
import { shopkaLine } from './shopka.ts';

const plain = { more: false, optional: false };
const of = (min: number, max: number, unit: string) => ({ ...plain, amount: { range: { min, max }, unit } });

test('amounts Shopka can count stand after the name, rounded up', () => {
  assert.equal(shopkaLine('mleko', of(250, 250, 'ml'), '', false, 'pl'), 'mleko 250 ml');
  assert.equal(shopkaLine('jajko', of(3, 3.5, 'pcs'), '', false, 'pl'), 'jajko 4 szt.');
  assert.equal(shopkaLine('flour', of(1.5, 1.5, 'kg'), '', false, 'en'), 'flour 1500 g');
  assert.equal(shopkaLine('onion', of(3, 3, 'pcs'), '', false, 'en'), 'onion 3 pcs');
});

test('the rest goes in brackets', () => {
  assert.equal(shopkaLine('kumin', of(2, 2, 'tsp'), '2 łyżeczki', true, 'pl'), 'kumin (2 łyżeczki, sprawdź w domu)');
  assert.equal(shopkaLine('dymka', plain, '', false, 'pl'), 'dymka');
  assert.equal(
    shopkaLine('nori', { ...of(2, 2, 'pcs'), more: true, optional: true }, '', false, 'en'),
    'nori 2 pcs (and more, optional)',
  );
});
